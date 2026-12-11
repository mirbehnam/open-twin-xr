import { type ReactNode } from 'react'
import { useTwin } from '../store'
import { OrganOverlayRow } from './AttributionBar'
import { FramingControls } from './FocusSlider'
import { MaterialTuner } from './MaterialTuner'

/**
 * Every control that floats over the 3D view, in one place.
 *
 * WHY THIS EXISTS
 * ---------------
 * There used to be three independently positioned clusters — the atlas switcher at
 * `left-3 top-3`, the framing column at `right-3`, and the appearance buttons at
 * `right-[84px]` — and that last offset is the whole argument for this component. It
 * was a magic number chosen to clear the framing column, which meant one control
 * group's layout was encoded as a constant inside an unrelated file. Nothing
 * recomputed it when either group changed size, and the two clusters had already
 * collided once: at a 1024 px viewport four pairs of controls overlapped with their
 * labels unreadable, because each was anchored to an edge with no idea the other
 * existed.
 *
 * Here they are siblings in one layout, so the gap between them is a `gap` and the
 * space they may occupy is a `max-w`. There is no offset to keep in step.
 *
 * ⚠️ `pointer-events-none` ON THE WRAPPER IS LOAD-BEARING.
 * This element spans the whole card in order to place things against both edges. Left
 * interactive it would swallow every drag before OrbitControls saw it, and the body
 * would simply stop rotating — the same trap the `.scene-vignette` overlay documents.
 * Each card turns pointer events back on for itself, so the gaps stay draggable.
 *
 * GROUPING
 * --------
 * Four groups, in the order a viewer meets them: which BODY, whose body, what to ADD
 * to it, and how it should LOOK. The captions are what let the pills lose their
 * individual containers — three floating lozenges said "three unrelated things" by
 * position alone, and a caption says it in one word while costing no space.
 */
export function SceneDock() {
  return (
    <div className="scene-dock pointer-events-none absolute inset-2.5 z-20 flex items-start justify-end">
      <FramingControls />
    </div>
  )
}

/**
 * The overlay, inspect and look groups, moved into the right-hand panel so the
 * canvas has a single place for controls instead of a second floating card.
 */
export function SceneDockBody() {
  const parametric = useTwin((s) => s.anatomyMode) === 'parametric'
  const viewerMode = useTwin((s) => s.viewerMode)

  return (
    <div className="flex flex-col">
      {viewerMode === 'viewer' && !parametric && (
        <DockGroup label="افزودنی‌ها">
          <OrganOverlayRow />
        </DockGroup>
      )}
      {viewerMode === 'viewer' && (
        <>
          <DockGroup label="بررسی">
            <InspectControls />
          </DockGroup>
          <DockGroup label="نمایش">
            <LookControls />
          </DockGroup>
        </>
      )}
    </div>
  )
}

/**
 * One captioned row of the dock.
 *
 * The hairline is a `border-t` on every group but the first, rather than a `divide-y`
 * on the parent: groups render conditionally (the donor row hides itself on a
 * single-donor atlas) and `divide-y` would leave the separator of a group that is not
 * there. `first:border-t-0` is wrong for the same reason — it is positional, and the
 * first *rendered* child is not always the first *written* one.
 */
export function DockGroup({
  label,
  children,
  divided = true,
}: {
  label: string
  children: ReactNode
  divided?: boolean
}) {
  return (
    <div className={'flex flex-col gap-1.5 px-2.5 py-2 ' + (divided ? 'border-t border-line' : '')}>
      <div className="text-[9px] font-semibold uppercase tracking-[0.11em] text-muted/70">
        {label}
      </div>
      {children}
    </div>
  )
}

/**
 * A dock pill. Extracted because there are now eleven of them across four groups and
 * they had drifted into three slightly different paddings and two different
 * disabled treatments.
 */
export function DockPill({
  on,
  disabled,
  onClick,
  title,
  children,
}: {
  on: boolean
  disabled?: boolean
  onClick: () => void
  title: string
  children: ReactNode
}) {
  return (
    <button
      onClick={() => !disabled && onClick()}
      disabled={disabled}
      aria-pressed={on}
      title={title}
      className={
        'flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] leading-tight transition ' +
        (disabled
          ? 'cursor-not-allowed text-muted/40'
          : on
            ? 'bg-raised text-ink shadow-sm'
            : 'text-muted hover:bg-raised/60 hover:text-ink')
      }
    >
      {children}
    </button>
  )
}

/**
 * Colour individual structures by a fact the ASSET carries.
 *
 * WHY THIS IS A SEPARATE GROUP FROM "LOOK"
 * ----------------------------------------
 * `Look` is explicitly the group where nothing on screen changes meaning — its
 * own comment says so. These two do change meaning: they repaint the body to
 * answer a question about the DATA, and that is a different kind of control.
 * Grouping them with the theme toggle would blur a line this project keeps
 * deliberately sharp.
 *
 * ⚠️ AND NEITHER OF THEM INTERPRETS ANYTHING. `Ontology` colours by whether a
 * structure carries an ontology term; `Licence` by whether it came from a
 * component under stricter terms. Both are properties of the GLB, checkable by
 * parsing it. Nothing here is a score, and the palette is deliberately not
 * red-amber-green so it cannot be read as one — see `scene/structureMask.ts`.
 *
 * Disabled where the atlas cannot honour it, rather than offered as a control
 * that does nothing: only assets carrying `_STRUCTURE` and a structure table can
 * address a structure at all. Same rule the glass hull applies to a skinless
 * atlas, and the pill says why.
 */
function InspectControls() {
  const inspect = useTwin((s) => s.structureInspect)
  const setInspect = useTwin((s) => s.setStructureInspect)
  const label = useTwin((s) => s.structureLabel)
  const setLabel = useTwin((s) => s.setStructureLabel)
  const hasStructures = useHasStructures()

  const MODES = [
    {
      id: 'ontology' as const,
      label: 'هستی‌شناسی',
      title:
        'رنگ‌آمیزی هر ساختار بر اساس اینکه شناسهٔ آناتومیکی دارد یا نه — آبی دارای شناسه، ' +
        'شنی بدون شناسه. این نشان می‌دهد کدام ساختارها نام‌گذاری شده‌اند.',
    },
    {
      id: 'licence' as const,
      label: 'مجوز',
      title:
        'رنگ‌آمیزی هر ساختار بر اساس اینکه از بخشی با مجوز سخت‌گیرانه‌تر آمده است یا نه. ' +
        'ساختارهای بنفش غیرتجاری هستند.',
    },
  ]

  return (
    <div className="flex flex-wrap gap-0.5">
      {MODES.map((m) => (
        <DockPill
          key={m.id}
          on={inspect === m.id}
          disabled={!hasStructures}
          onClick={() => setInspect(inspect === m.id ? 'none' : m.id)}
          title={
            hasStructures
              ? m.title
              : 'این مدل برای ساختارهای جداگانه شناسه ندارد، بنابراین چیزی برای رنگ‌آمیزی ' +
                'وجود ندارد.'
          }
        >
          {m.label}
          {!hasStructures && <span className="text-[9px] text-muted/60">ناموجود</span>}
        </DockPill>
      ))}

      {/*
        The in-scene label. Grouped with the inspect modes rather than with
        `Look`, because it answers a question about the data — what is this — and
        `Look` is explicitly the group where nothing changes meaning.
      */}
      <DockPill
        on={label}
        disabled={!hasStructures}
        onClick={() => setLabel(!label)}
        title={
          hasStructures
            ? 'نام ساختار انتخاب‌شده را روی خودش نمایش بده. در نمای بازشده پنهان می‌شود، ' +
              'چون جداشدن در سایه‌زن رأس انجام می‌شود و برچسب نمی‌تواند دنبالش کند.'
            : 'این مدل برای ساختارهای جداگانه شناسه ندارد، بنابراین چیزی برای برچسب‌گذاری نیست.'
        }
      >
        برچسب
        {!hasStructures && <span className="text-[9px] text-muted/60">ناموجود</span>}
      </DockPill>
    </div>
  )
}

/**
 * Whether the mounted atlas can address individual structures.
 *
 * Published by `AtlasBody` from the asset it actually loaded, for the same
 * reason `useHasHull` is: a hand-kept list of which atlas has a structure table
 * goes stale the first time an asset is rebuilt — and that is not hypothetical
 * here, because `build-bodyparts3d.mjs` already writes one and the shipped
 * BodyParts3D asset simply predates it.
 */
function useHasStructures(): boolean {
  const counts = useTwin((s) => s.structureCounts)
  return Object.values(counts).some((n) => (n ?? 0) > 0)
}

/**
 * Appearance: the two presentation options, the turntable, the theme, and the door
 * to the per-tissue tuner.
 *
 * The glass hull and the stage sit beside spin and theme rather than in the anatomy
 * sidebar deliberately. Nothing in this group changes what is on screen — no
 * structure appears or disappears, no colour that carries meaning is altered, no
 * measurement is implied. That is the line the sidebar is on the other side of: it
 * owns which systems and layers are VISIBLE. Mixing "make it look nicer" in with
 * "hide the muscle" would blur a distinction this project keeps deliberately sharp.
 */
function LookControls() {
  const glassHull = useTwin((s) => s.glassHull)
  const setGlassHull = useTwin((s) => s.setGlassHull)
  const stage = useTwin((s) => s.stage)
  const setStage = useTwin((s) => s.setStage)
  const spin = useTwin((s) => s.spin)
  const setSpin = useTwin((s) => s.setSpin)
  const theme = useTwin((s) => s.theme)
  const setTheme = useTwin((s) => s.setTheme)
  const availability = useTwin((s) => s.atlasAvailability)
  const hasHull = useHasHull()

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap gap-0.5">
        <DockPill
          on={glassHull}
          disabled={!hasHull}
          onClick={() => setGlassHull(!glassHull)}
          title={
            hasHull
              ? 'پوست را شیشه‌ای کن: جایی که رو به توست شفاف و در لبه‌ها روشن، تا بدن ' +
                'خط بیرونی‌اش را نگه دارد و اندام‌ها دیده شوند'
              : 'این مدل پوست ندارد، بنابراین این افکت چیزی برای اثرگذاری ندارد'
          }
        >
          پوسته شیشه‌ای
          {/* Says why it is inert rather than looking broken. Two of the seven
              atlases genuinely ship no integumentary geometry. */}
          {!hasHull && availability !== null && (
            <span className="text-[9px] text-muted/60">بدون پوست</span>
          )}
        </DockPill>

        <DockPill
          on={stage}
          onClick={() => setStage(!stage)}
          title="حلقه‌های زمین و محو شدن پس‌زمینه، تا بدن جایی ایستاده باشد. فقط ظاهری است — بدون برچسب و با فاصله‌های نامساوی، تا با مقیاس اشتباه گرفته نشود"
        >
          صحنه
        </DockPill>

        <DockPill
          on={spin}
          onClick={() => setSpin(!spin)}
          title={spin ? 'توقف چرخش' : 'چرخاندن آرام دوربین دور بدن'}
        >
          {spin ? 'در حال چرخش' : 'چرخش'}
        </DockPill>

        <DockPill
          on={theme === 'dark'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          title={theme === 'dark' ? 'تغییر به زمینهٔ روشن' : 'تغییر به زمینهٔ تیره'}
        >
          {theme === 'dark' ? 'تیره' : 'روشن'}
        </DockPill>
      </div>

      <MaterialTuner />
    </div>
  )
}

/**
 * Whether the atlas on screen has a skin mesh for the glass hull to act on.
 *
 * ⚠️ Two of the seven sources ship NO integumentary geometry — Z-Anatomy (0 of 11
 * merged nodes) and both CT atlases — so on those the toggle would be a control that
 * does nothing, which this repository treats as worse than a control that says it
 * cannot. Same rule the atlas pills already apply to a missing GLB.
 *
 * Derived from `presentSystems`, which `AtlasBody` publishes from the asset it
 * actually loaded, rather than from a hand-kept list of which atlas has skin — a
 * table like that goes stale the first time an asset is rebuilt.
 *
 * ⚠️ NOT from `presentLayers`, which was the first attempt and is wrong. That map
 * deliberately records only systems with more than one layer, because its job is to
 * decide when a sidebar row splits into sub-rows; the skin is a single mesh, so it is
 * never in there and the toggle read "no skin" on every atlas including the ones that
 * have it.
 */
function useHasHull(): boolean {
  const bySource = useTwin((s) => s.presentSystemsBySource)
  const envelope = useTwin((s) => s.bodyEnvelope)
  // The UNION across mounted atlases: `composed` routes integumentary to one of
  // them, and asking only the last one to publish gets the wrong answer.
  const atlasHasSkin = Object.values(bySource).some((systems) =>
    systems?.includes('integumentary'),
  )
  // ⚠️ THIS IS THE D14 GAP CLOSED. The control used to be dead on three of the
  // seven sources — Z-Anatomy, the regions atlas and both CT atlases ship no
  // integumentary geometry — which meant the glass hull was unavailable on
  // exactly the atlases with the richest anatomy. A parametric envelope is a
  // skin, so where one is switched on there is now something for the effect to
  // act on, and the control comes back.
  return atlasHasSkin || envelope !== null
}
