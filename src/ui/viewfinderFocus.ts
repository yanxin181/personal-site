export const FOCUS_SECONDS = 1.3
export const CONFIRM_SECONDS = 1
export const TOTAL_FOCUS_SECONDS = FOCUS_SECONDS + CONFIRM_SECONDS

export type FocusPhase = 'idle' | 'focus' | 'confirm' | 'rest'

function interpolate(points: readonly (readonly [number, number])[], time: number) {
  if (time <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1], next = points[i]
    if (time > next[0]) continue
    const progress = Math.max(0, Math.min(1, (time - previous[0]) / (next[0] - previous[0])))
    const eased = progress * progress * (3 - 2 * progress)
    return previous[1] + (next[1] - previous[1]) * eased
  }
  return points[points.length - 1][1]
}

/** One click-driven focus pass. Idle never pulses; confirmation holds solid green. */
export function sampleViewfinderFocus(elapsed: number | null, reducedMotion: boolean) {
  const time = elapsed ?? TOTAL_FOCUS_SECONDS
  const focusing = elapsed !== null && !reducedMotion && time < FOCUS_SECONDS
  const confirming = elapsed !== null && !reducedMotion && time >= FOCUS_SECONDS && time < TOTAL_FOCUS_SECONDS
  const phase: FocusPhase = focusing ? 'focus' : confirming ? 'confirm' : elapsed === null ? 'idle' : 'rest'
  return {
    phase,
    offset: focusing ? interpolate([[0, 4], [.28, 4], [.76, -2.4], [1.06, 0], [1.3, 0]], time) : 0,
    opacity: focusing ? interpolate([[0, .55], [.14, .9], [.34, .43], [.54, .94], [.76, .55], [.95, .9], [1.3, .66]], time) : .66,
    lock: focusing && time > .72 ? Math.sin(Math.PI * Math.min(1, (time - .72) / .58)) * .82 : 0,
    // The one-second confirmation is constant, rather than another blink cycle.
    lampStrength: confirming ? 1 : focusing ? Math.sin(Math.PI * 3 * time / FOCUS_SECONDS) ** 2 : 0,
    lampHue: confirming ? 'green' : 'pink',
  }
}
