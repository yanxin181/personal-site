// The wind clock includes 18 seconds of quiet prewarming. Schedule stronger
// gusts relative to opening the page, so the initial composition stays calm.
const PREWARM_SECONDS = 18
const FIRST_GUST = 6
const REST_SECONDS = 15
const fraction = (value: number) => value - Math.floor(value)
const noise = (index: number) => fraction(Math.sin((index + 1) * 12.9898) * 43758.5453)
const lastsFor = (index: number) => 9 + noise(index + 9) * 3
const smooth = (value: number) => { const t = Math.max(0, Math.min(1, value)); return t * t * (3 - 2 * t) }
const windows = [{ start: FIRST_GUST, duration: lastsFor(0) }]

// Previous timing description, retained as history:
/** Smooth, deterministic gusts: 18–24 seconds apart, lasting 3.4–4.8 seconds. */
/** First at 6 seconds, 9–12 seconds of wind, then 15 seconds rest. */
export function sampleStationGust(windTime: number) {
  const elapsed = windTime - PREWARM_SECONDS
  // Cache only event boundaries, never frame state. Binary search also permits
  // earlier-time queries from emitter attachment and validation after prewarm.
  while (true) {
    const previous = windows[windows.length - 1]!
    const nextStart = previous.start + previous.duration + REST_SECONDS
    if (elapsed < nextStart) break
    windows.push({ start: nextStart, duration: lastsFor(windows.length) })
  }
  let lower = 0, upper = windows.length - 1
  while (lower < upper) {
    const middle = Math.ceil((lower + upper) / 2)
    if (windows[middle]!.start <= elapsed) lower = middle
    else upper = middle - 1
  }
  const { start, duration } = windows[lower]!, age = elapsed - start
  if (age >= 0 && age <= duration) {
      // Ease into the gust, hold briefly, then release over a longer tail.
    const amount = smooth(age / 1.1) * (1 - smooth((age - duration + 2.0) / 2.0))
    return { amount, active: true, event: lower, age, duration, nextIn: duration + REST_SECONDS - age }
  }
  const nextIn = age < 0 ? -age : duration + REST_SECONDS - age
  return { amount: 0, active: false, event: -1, age: 0, duration: 0, nextIn }
}
