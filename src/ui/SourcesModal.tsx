/**
 * "Models and sources" — the full provenance of everything on screen.
 *
 * The credits panel answers the LICENCE question: who must be credited for what
 * is rendering right now. This answers a different one — what is this thing built
 * from — for every model in the registry whether or not it is currently showing,
 * plus the resources that are not models at all.
 *
 * ⚠️ IT IS DERIVED, NOT WRITTEN. Every model row comes from `ANATOMY_SOURCES` and
 * `ORGAN_OVERLAYS`, and every shipped size is measured by a HEAD request when the
 * dialog opens. That is deliberate: two hand-maintained tables in this repo went
 * stale without anyone noticing (see `scripts/gen-component-table.mjs`), and a
 * provenance list that has quietly stopped being true is worse than none, because
 * it gets quoted with confidence. Adding a model to the registry adds it here.
 *
 * The one hand-written part is `OTHER_RESOURCES` below, and it is scoped to things
 * with no registry entry to derive from. `licences.json` remains the authority.
 */
import { useEffect, useRef, useState } from 'react'
import {
  ANATOMY_SOURCES,
  type AnatomySource,
  type SourceData,
} from '../scene/anatomySources'
import { ORGAN_OVERLAYS, type OrganOverlay } from '../scene/organOverlays'

/**
 * Resources that are used but are not models, so nothing derives them.
 *
 * Short on purpose. Anything with a registry entry must come from the registry;
 * this is for the remainder, and `licences.json` is the authority for all of it.
 */
const OTHER_RESOURCES = [
  {
    name: 'Inter',
    what: 'قلم رابط کاربری، به‌صورت یک فایل WOFF2 متغیر و میزبانی‌شده در همین پروژه.',
    licence: 'SIL Open Font License 1.1',
    licenceUrl: 'https://openfontlicense.org/',
    note:
      'به‌جای دریافت از Google Fonts، محلی میزبانی می‌شود؛ همان درخواست بیرونیِ زمان اجرا ' +
      'و ریسک حریم خصوصی که کنار گذاشته شد.',
  },
  {
    name: 'glTF-Transform, meshoptimizer, xatlas',
    what: 'خط تولید دارایی‌ها: جوش‌دادن، ساده‌سازی، فشرده‌سازی و بازکردن UV.',
    licence: 'MIT',
    licenceUrl: 'https://opensource.org/license/mit',
    note:
      'فقط هنگام ساخت — هیچ‌کدام به مرورگر ارسال نمی‌شود. مدل‌ها به‌صورت GLB فشرده‌شده با ' +
      'meshopt می‌رسند که three.js خودش باز می‌کند.',
  },
  {
    name: 'three.js, React, React Three Fiber',
    what: 'رندر و رابط کاربری.',
    licence: 'MIT',
    licenceUrl: 'https://opensource.org/license/mit',
    note: 'WebXR از طریق @react-three/xr می‌آید و به همین دلیل نمایشگر در هدست هم اجرا می‌شود.',
  },
  {
    name: 'This viewer',
    what: 'کد همین مخزن.',
    licence: 'MIT',
    licenceUrl: 'https://opensource.org/license/mit',
    note:
      'کد MIT است، اما دارایی‌های آناتومی نه — هر کدام مجوز خودش را دارد و به همین دلیل ' +
      'فایل‌ها جدا می‌مانند و هرگز در یک GLB ادغام نمی‌شوند.',
  },
] as const

/** Donor sex, as the registry stores it, in Persian. */
const SEX_FA: Record<string, string> = { male: 'مرد', female: 'زن' }

/** Systems named on the organ-overlay rows, where the registry uses an id. */
const SYSTEM_FA: Record<string, string> = {
  cardiovascular: 'دستگاه گردش خون',
  nervous: 'دستگاه عصبی',
  sensory: 'دستگاه حسی',
}

/** Bytes as MB or GB, decimal, matching what the build tools print. */
function size(bytes: number): string {
  return bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${(bytes / 1e6).toFixed(1)} MB`
}

/**
 * Shipped size of each asset, straight from the server.
 *
 * Probed on open rather than at load, so a dialog nobody opens costs nothing.
 * A HEAD gives `content-length` without transferring the body, which for a 27 MB
 * atlas matters.
 *
 * The `text/html` guard is the same one `useAtlasAvailability` carries and for the
 * same reason: a dev server that rewrites unknown paths to `index.html` answers
 * 200 for a GLB that does not exist, so a bare `res.ok` would report a missing
 * atlas as present and hand back the size of the HTML page.
 */
function useShippedSizes(urls: readonly string[], enabled: boolean) {
  const [sizes, setSizes] = useState<Record<string, number | null>>({})
  const key = urls.join('|')
  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    void (async () => {
      const found: Record<string, number | null> = {}
      await Promise.all(
        urls.map(async (u) => {
          try {
            const res = await fetch(u, { method: 'HEAD', cache: 'no-store' })
            const type = res.headers.get('content-type') ?? ''
            const len = res.headers.get('content-length')
            found[u] = res.ok && !type.includes('text/html') && len ? Number(len) : null
          } catch {
            found[u] = null
          }
        }),
      )
      if (!cancelled) setSizes(found)
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key])
  return sizes
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <span className="w-[92px] shrink-0 text-ink/40">{label}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  )
}

function SourceDataLine({ data }: { data?: SourceData }) {
  if (!data) return null
  return (
    <Field label="ساخته‌شده از">
      {/* The number is shown only when it exists. See `SourceData` for why an
          absent figure is left absent rather than filled with the output size. */}
      {data.bytes !== undefined && <strong className="text-ink/70">{size(data.bytes)}</strong>}
      {data.bytes !== undefined && ' — '}
      {data.note}
    </Field>
  )
}

function Shipped({ bytes }: { bytes: number | null | undefined }) {
  if (bytes === undefined) return <span className="text-ink/40">در حال اندازه‌گیری…</span>
  if (bytes === null) return <span className="text-ink/50">روی این سرور نصب نیست</span>
  return <strong className="text-ink/70">{size(bytes)}</strong>
}

function ModelCard({
  title,
  subtitle,
  licence,
  licenceUrl,
  attribution,
  donor,
  sourceData,
  shipped,
  extra,
}: {
  title: string
  subtitle: string
  licence: string
  licenceUrl: string
  attribution: string
  donor: string
  sourceData?: SourceData
  shipped: number | null | undefined
  extra?: React.ReactNode
}) {
  return (
    <li className="rounded-2xl border border-line bg-surface p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h4 className="text-[13px] font-semibold text-ink">{title}</h4>
        <a
          href={licenceUrl}
          target="_blank"
          rel="noreferrer noopener"
          className="text-[10px] underline underline-offset-2 hover:text-ink"
        >
          {licence}
        </a>
      </div>
      <p className="mt-0.5 text-ink/45">{subtitle}</p>
      <div className="mt-2 space-y-1">
        <Field label="اهداکننده">{donor}</Field>
        <SourceDataLine data={sourceData} />
        <Field label="حجم ارسالی">
          <Shipped bytes={shipped} />
        </Field>
        <Field label="اعتبار">
          <span className="text-ink/55">{attribution}</span>
        </Field>
      </div>
      {extra}
    </li>
  )
}

export function SourcesDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  const atlases = Object.values(ANATOMY_SOURCES) as AnatomySource[]
  const overlays = Object.values(ORGAN_OVERLAYS) as OrganOverlay[]
  const urls = [...atlases.map((a) => a.url), ...overlays.map((o) => o.url)]
  const shipped = useShippedSizes(urls, open)

  /**
   * Disambiguate labels shared by more than one entry.
   *
   * `hra` and `hra-m` are both "HuBMAP HRA" — correct in the switcher, where the
   * sex row picks between them, and wrong here, where they are two separate assets
   * of two separate donors listed one after the other. Two identical headings read
   * as a duplicated row rather than as a distinction.
   */
  const labelCounts = new Map<string, number>()
  for (const a of atlases) labelCounts.set(a.label, (labelCounts.get(a.label) ?? 0) + 1)
  const titleOf = (a: AnatomySource) =>
    (labelCounts.get(a.label) ?? 0) > 1
      ? `${a.label} (${SEX_FA[a.donor.sex] ?? a.donor.sex})`
      : a.label

  /**
   * A native `<dialog>`, for what it brings rather than for novelty: Esc to
   * close, focus trapped inside while open, and the top layer so it cannot be
   * clipped by the `overflow-hidden` ancestors this layout is full of.
   */
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) {
      el.showModal()
      /**
       * Move focus onto the close control, AFTER `showModal`.
       *
       * `autoFocus` on the button does not work here: React applies it by calling
       * `.focus()` during mount, when the dialog is still `display: none`, so it is
       * silently a no-op. `showModal` then focuses the first focusable thing it
       * finds, which is the scroll container — Chrome makes scrollable overflow
       * containers focusable — and that drew the themed focus ring around the entire
       * card, reading as a highlight rather than as focus.
       */
      closeRef.current?.focus()
    }
    if (!open && el.open) el.close()
  }, [open])

  const shippedTotal = urls.reduce((a, u) => a + (shipped[u] ?? 0), 0)
  const sourceTotal = [...atlases, ...overlays].reduce((a, m) => a + (m.sourceData?.bytes ?? 0), 0)
  const installed = urls.filter((u) => shipped[u]).length

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      /**
       * Escape, handled explicitly rather than left to the element.
       *
       * A modal `<dialog>` is supposed to close on Escape by itself, and `onCancel`
       * is where that would surface. It did not fire under test here and the cause
       * could not be pinned down — nothing in this app listens for keys and nothing
       * called `preventDefault`, so it may well be the automated browser rather than
       * the page. Either way, closing is a promise the UI makes to anyone who has
       * ever pressed Escape on a dialog, and three lines of our own code keep it
       * regardless of which layer was at fault.
       */
      onCancel={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          onClose()
        }
      }}
      /**
       * Click outside the card to dismiss.
       *
       * This needs the dialog to FILL the viewport — see `.sources-dialog` in
       * styles.css. A `<dialog>` is sized to its content by default, so clicks
       * beside it never reach the element at all and land on the page behind;
       * `e.target === ref.current` could not match and this did nothing. Stretching
       * the dialog and keeping the visible card as a child makes the empty area part
       * of the dialog, which is what the check needs.
       */
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="sources-dialog text-ink"
    >
      <div className="max-h-[86vh] w-[min(760px,92vw)] overflow-y-auto rounded-3xl border border-line bg-panel p-5 text-[11px] leading-relaxed shadow-[0_24px_64px_rgba(0,0,0,0.28)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-ink">مدل‌ها و منابع</h3>
            <p className="mt-0.5 text-ink/45">
              همهٔ چیزهایی که این نمایشگر از آن‌ها ساخته شده و منشأ هر بخش.
            </p>
          </div>
          <button
            ref={closeRef}
            onClick={onClose}
            className="shrink-0 rounded-full border border-line px-2.5 py-1 text-muted transition hover:text-ink"
          >
            بستن
          </button>
        </div>

        {/* THE APPROACH. Four things a viewer cannot infer from the geometry. */}
        <section className="mt-4 space-y-2 rounded-2xl border border-line bg-surface p-3">
          <h4 className="text-[13px] font-semibold text-ink">این نمایشگر چگونه ساخته شده است</h4>
          <p>
            <strong>هر بدنی اینجا یک انسان واقعی است و این بدن‌ها یک نفر نیستند.</strong>{' '}
            هیچ‌چیز مجسمه‌سازی یا نقاشی نشده است. هر مدل یک اهداکنندهٔ واقعی است — جسد برش‌خورده،
            فانتوم وکسل یا سوژهٔ سی‌تی — پس تغییر مدل یعنی تغییر کسی که آناتومی‌اش را می‌بینید،
            همراه با جنسیت، تناسب و دقت تصویربرداری او. جایی که بدن از چند منبع ساخته شده،
            اعتبارنامه می‌گوید هر دستگاه از چه کسی آمده است.
          </p>
          <p>
            <strong>دارایی‌ها اینجا بازسازی می‌شوند و هرگز به شکل اولیه بازتوزیع نمی‌شوند.</strong>{' '}
            مدل‌های منتشرشده دانلود، جوش‌داده و ساده‌سازی می‌شوند و برای هر رأس، انسداد محیطی و
            شناسهٔ ساختار می‌گیرند؛ همین است که به مرورگر اجازه می‌دهد بدنی با میلیون‌ها مثلث را
            رسم کند و هنوز نام ساختار زیر مکان‌نما را بگوید. اعداد پایین همین کاهش را نشان
            می‌دهند: صدها مگابایت هندسهٔ خام وارد و چند فایل کوچک خارج می‌شود. هیچ‌کدام در مخزن
            ذخیره نمی‌شود و همه از روی اسکریپت‌ها دوباره ساخته می‌شوند.
          </p>
          <p>
            <strong>کد MIT است، اما آناتومی نه.</strong> هر مدل مجوز خودش را دارد و به همین دلیل
            فایل‌ها جدا می‌مانند و هرگز در یک مدل ادغام نمی‌شوند — ادغام یک مدل share-alike در
            مدلی آزادتر، شرط share-alike را به هر دو تحمیل می‌کند. اعتبارنامه نمایش داده می‌شود
            چون مجوزها آن را الزامی می‌کنند، نه از سر لطف؛ و اگر بخشی از یک مدل متعلق به شخص
            دیگری باشد، جداگانه و با شرایط خودش ذکر می‌شود.
          </p>
          <p>
            <strong>جایی که چیزی معلوم نیست، همان‌جا گفته می‌شود.</strong> ساختاری که داده ندارد
            با «بدون داده» نمایش داده می‌شود، نه با صفر. سطحی که منبع رنگ ندارد خاکستری خنثی
            می‌ماند، نه با رنگی حدسی. افزودنی اندام، اندام انسان دومی داخل بدن انسان اول است و با
            اندازهٔ واقعی خودش نشان داده می‌شود، نه مقیاس‌شده تا جا بیفتد. این‌ها چیزهایی نیستند
            که بعداً مرتب شوند؛ گفتنشان خودِ هدف است.
          </p>
        </section>

        <p className="mt-3 text-ink/50">
          {atlases.length + overlays.length} مدل ثبت شده، {installed} مدل روی این سرور نصب است —
          {' '}{size(shippedTotal)} ارسال‌شده، ساخته‌شده از دست‌کم {size(sourceTotal)} دادهٔ خام.
        </p>

        <h4 className="mt-4 text-[13px] font-semibold text-ink">بدن‌ها</h4>
        <p className="mt-0.5 text-ink/45">
          مدل‌های کامل بدن. یکی از این‌ها بدنهٔ اصلی است و انتخابگر آن را تعیین می‌کند.
        </p>
        <ul className="mt-2 space-y-2">
          {atlases.map((a) => (
            <ModelCard
              key={a.id}
              title={titleOf(a)}
              subtitle={`${SEX_FA[a.donor.sex] ?? a.donor.sex} · ساختارها با ${a.termSystem} · ${
                a.registration?.realScale ? 'مقیاس واقعی، بدون تغییر اندازه' : 'مقیاس‌شده به ۱٫۷ متر'
              }`}
              licence={a.licence}
              licenceUrl={a.licenceUrl}
              attribution={a.attribution}
              donor={`${a.donor.label} — ${a.donor.derivedFrom}`}
              sourceData={a.sourceData}
              shipped={shipped[a.url]}
              extra={
                <>
                  {a.citation && <p className="mt-1 text-ink/40">{a.citation}</p>}
                  {a.shareAlike && (
                    <p className="mt-1 text-[#8a6d3b]">
                      share-alike: نسخهٔ تغییریافتهٔ این دارایی باید همین مجوز را داشته باشد.
                    </p>
                  )}
                  {a.components?.length ? (
                    <div className="mt-1 border-l-2 border-line pl-2 text-ink/45">
                      شامل مواردی با شرایط دیگر:
                      {a.components.map((c) => (
                        <span key={c.title} className="mt-0.5 block">
                          {c.title} — {c.holder} — {c.licence}
                          {c.needsPermission && (
                            <strong className="text-[#8a6d3b]"> (اجازه‌ای داده نشده)</strong>
                          )}
                          {c.derivedFrom && (
                            <span className="block pl-2 text-ink/35">↳ {c.derivedFrom}</span>
                          )}
                          {c.noAI && (
                            <span className="block pl-2 text-ink/35">
                              سازنده آن را NoAI علامت زده است — فقط نمایش داده می‌شود و هرگز
                              دادهٔ آموزش یا ورودی مدل مولد نبوده است
                            </span>
                          )}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </>
              }
            />
          ))}
        </ul>

        <h4 className="mt-4 text-[13px] font-semibold text-ink">افزودنی‌های اندام</h4>
        <p className="mt-0.5 text-ink/45">
          اندام‌های تک‌تکی که روی هر بدنی که نمایش داده می‌شود می‌نشینند — هر کدام دوباره انسانی
          دیگر، و هر کدام کاری که هیچ مدلی اینجا نمی‌کند.
        </p>
        <ul className="mt-2 space-y-2">
          {overlays.map((o) => (
            <ModelCard
              key={o.id}
              title={`${o.icon} ${o.label}`}
              subtitle={`${SYSTEM_FA[o.system] ?? o.system} · ${o.instances.length === 1 ? 'یک نمونه' : `${o.instances.length} نمونه`}${
                o.animation ? ` · متحرک (${o.animation.name})` : ''
              }`}
              licence={o.licence}
              licenceUrl={o.licenceUrl}
              attribution={o.attribution}
              donor={`${o.donor.label} — ${o.donor.derivedFrom}`}
              sourceData={o.sourceData}
              shipped={shipped[o.url]}
              extra={
                <>
                  <p className="mt-1 text-[#8a6d3b]">{o.note}</p>
                  {!o.publishable && (
                    <p className="mt-1 font-semibold text-[#8a6d3b]">
                      هنوز قابل انتشار نیست — بخشی از منشأ آن در منبع اصلی روشن نشده است.
                    </p>
                  )}
                </>
              }
            />
          ))}
        </ul>

        <h4 className="mt-4 text-[13px] font-semibold text-ink">سایر منابع</h4>
        <ul className="mt-2 space-y-2">
          {OTHER_RESOURCES.map((r) => (
            <li key={r.name} className="rounded-2xl border border-line bg-surface p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h4 className="text-[13px] font-semibold text-ink">{r.name}</h4>
                <a
                  href={r.licenceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-[10px] underline underline-offset-2 hover:text-ink"
                >
                  {r.licence}
                </a>
              </div>
              <p className="mt-0.5 text-ink/45">{r.what}</p>
              <p className="mt-1 text-ink/55">{r.note}</p>
            </li>
          ))}
        </ul>

        <p className="mt-4 border-t border-line pt-3 text-ink/40">
          سابقهٔ کامل پیش از انتشار — هر دارایی، هر بخش شخص ثالث داخل آن و هر چیزی که هنوز
          حل نشده — از روی خود فایل‌های ارسالی در <code>docs/LICENCE_LOG.md</code> ساخته می‌شود،
          بنابراین نمی‌تواند از آنچه واقعاً ارسال می‌شود جدا بیفتد.
        </p>
      </div>
    </dialog>
  )
}

/** The trigger. Lives under the credits, which is the question it follows on from. */
export function SourcesButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="text-[10px] text-muted/70 underline decoration-dotted underline-offset-2 transition hover:text-ink"
      >
        منابع مدل‌ها
      </button>
      <SourcesDialog open={open} onClose={() => setOpen(false)} />
    </>
  )
}
