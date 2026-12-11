import type { ReactNode } from 'react'
import { useTwin } from '../store'
import {
  cameraCommands,
  DOLLY_STEP,
  ORBIT_STEP,
  RESET_FRAMING,
} from '../scene/cameraCommands'

/**
 * Vertical body-height control for the camera.
 *
 * The orbit target was fixed at chest height with panning off, so the head and
 * feet could not be reached however far you zoomed. This drives the target
 * directly: drag the slider or hit a preset to travel up and down the body, then
 * zoom in as close as you like.
 *
 * Laid out vertically and aligned to the body because that is what it maps to —
 * the top of the track is the crown, the bottom is the floor.
 */
const PRESETS: { label: string; y: number; d: number; title: string }[] = [
  { label: 'سر', y: 1.58, d: 0.55, title: 'جمجمه و مغز' },
  { label: 'سینه', y: 1.25, d: 0.8, title: 'قلب، ریه و قفسه سینه' },
  { label: 'شکم', y: 0.98, d: 0.8, title: 'کبد، روده و کلیه' },
  { label: 'لگن', y: 0.78, d: 0.7, title: 'لگن و مفصل ران' },
  { label: 'پاها', y: 0.4, d: 1.1, title: 'استخوان ران، زانو و اندام تحتانی' },
  { label: 'کل بدن', y: 0.88, d: 2.5, title: 'تمام بدن' },
]

/** Matches the canonical standing height every atlas is normalised to. */
const MAX_Y = 1.75

export function FramingControls({ compact = false }: { compact?: boolean } = {}) {
  const focusY = useTwin((s) => s.focusY)
  const setFocusY = useTwin((s) => s.setFocusY)

  return (
    // No edge anchoring and no width constant: `SceneDock` places this against the
    // right edge and owns the gap to the dock. The `right-[84px]` magic number that
    // used to sit in MaterialTuner existed only to clear this column.
    <div
      className={
        'framing-panel pointer-events-auto flex max-h-full flex-col items-stretch gap-2.5 overflow-y-auto overscroll-contain rounded-3xl border border-line bg-surface px-2.5 py-3 shadow-sm backdrop-blur ' +
        (compact ? 'w-full min-w-0' : 'min-w-[150px]')
      }
    >
      <div className="text-center text-xs font-bold text-muted/80">
        نما
      </div>
      <div className="flex items-stretch gap-1.5" dir="ltr">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {PRESETS.map((p) => {
            // Nearest preset wins the highlight, so the label reflects where the
            // camera actually is after a free pan.
            const nearest = PRESETS.reduce((a, b) =>
              Math.abs(b.y - focusY) < Math.abs(a.y - focusY) ? b : a,
            )
            const active = nearest.label === p.label && Math.abs(p.y - focusY) < 0.12
            return (
              <button
                key={p.label}
                onClick={() => setFocusY(p.y, p.d)}
                title={p.title}
                aria-pressed={active}
                className={
                  'rounded-lg px-3 py-1.5 text-sm font-bold leading-tight transition ' +
                  (active ? 'bg-raised text-ink shadow-sm' : 'text-muted hover:bg-raised/60 hover:text-ink')
                }
              >
                {p.label}
              </button>
            )
          })}
        </div>

        {/*
          The height slider sits BESIDE the presets, on the panel's right edge,
          rather than under them. Stacked, it made the card tall enough to cover
          most of a phone screen; side by side the six presets set the height.
        */}
        <div className="flex w-6 shrink-0 items-center justify-center">
          {/* A range input rotated to run bottom-to-top, so dragging up moves the
              view up the body rather than inverting the mental model. */}
          <input
            aria-label="تمرکز ارتفاع بدن"
            type="range"
            min={0}
            max={Math.round(MAX_Y * 100)}
            value={Math.round(focusY * 100)}
            onChange={(e) => setFocusY(Number(e.target.value) / 100, null)}
            className="h-1.5 w-36 origin-center -rotate-90 accent-[#4f9c84]"
          />
        </div>
      </div>

      <CameraButtons />
    </div>
  )
}

/**
 * Discrete rotate, zoom and reset.
 *
 * ⚠️ THIS IS A CONFORMANCE REQUIREMENT, NOT A CONVENIENCE. Orbiting and zooming
 * were reachable only by dragging on the canvas, and WCAG 2.2 2.5.7 (Dragging
 * Movements) requires that anything achievable by dragging also be achievable
 * with a single pointer — a tap or a click. A viewer using a head pointer, a
 * switch, or simply a trackpad they cannot hold a drag on had no way to turn the
 * body round at all.
 *
 * It doubles as the discoverable half of the keyboard scheme in
 * `CanvasKeyboardShell`: the titles name the key, so finding one control teaches
 * the other. The two share `cameraCommands` so they cannot drift apart.
 *
 * The glyphs are geometric characters rather than an icon font, matching the
 * overlay pills — and each button carries a real `aria-label`, because a screen
 * reader reading "↺" aloud is not a control name.
 */
function CameraButtons() {
  const setFocusY = useTwin((s) => s.setFocusY)

  const Btn = ({
    onClick,
    label,
    title,
    children,
  }: {
    onClick: () => void
    label: string
    title: string
    children: ReactNode
  }) => (
    <button
      onClick={onClick}
      aria-label={label}
      title={title}
      className="flex-1 rounded-lg px-1 py-1 text-[11px] leading-none text-muted transition hover:bg-raised/60 hover:text-ink"
    >
      <span aria-hidden="true">{children}</span>
    </button>
  )

  return (
    <div className="flex flex-col gap-0.5 border-t border-line pt-1.5">
      <div className="flex gap-0.5">
        <Btn
          label="چرخش به چپ"
          title="چرخاندن نما به چپ (کلید جهت چپ)"
          onClick={() => cameraCommands()?.orbit(-ORBIT_STEP * 3, 0)}
        >
          ↺
        </Btn>
        <Btn
          label="چرخش به راست"
          title="چرخاندن نما به راست (کلید جهت راست)"
          onClick={() => cameraCommands()?.orbit(ORBIT_STEP * 3, 0)}
        >
          ↻
        </Btn>
      </div>
      <div className="flex gap-0.5">
        <Btn
          label="نزدیک‌تر"
          title="نزدیک‌تر شدن (+)"
          onClick={() => cameraCommands()?.dolly(1 / (DOLLY_STEP * 1.6))}
        >
          ＋
        </Btn>
        <Btn
          label="دورتر"
          title="دورتر شدن (−)"
          onClick={() => cameraCommands()?.dolly(DOLLY_STEP * 1.6)}
        >
          －
        </Btn>
      </div>
      <button
        onClick={() => {
          const cam = cameraCommands()
          // The commands own the azimuth; the store owns height and distance.
          // With no scene mounted yet, still put the framing back, so the button
          // is never a no-op.
          if (cam) cam.reset()
          else setFocusY(RESET_FRAMING.y, RESET_FRAMING.distance)
        }}
        title="بازنشانی نما به کل بدن (0)"
        className="rounded-lg px-1 py-1 text-[10px] leading-none text-muted transition hover:bg-raised/60 hover:text-ink"
      >
        بازنشانی
      </button>
    </div>
  )
}
