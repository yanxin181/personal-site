/** External destinations keep the station open while the new tab shows the veil. */
export function isExternalDestination(url: string): boolean {
  const target = new URL(url, window.location.href)
  return (target.protocol === 'http:' || target.protocol === 'https:') && target.origin !== window.location.origin
}

export function openExternalDestination(url: string, message: string): boolean {
  // Opening synchronously preserves the user's activation; the animation runs
  // in the new tab because background tabs can pause requestAnimationFrame.
  const tab = window.open('', '_blank')
  if (!tab) return false
  tab.opener = null
  const doc = tab.document
  doc.title = message
  doc.documentElement.lang = 'zh-CN'
  const viewport = doc.createElement('meta')
  viewport.name = 'viewport'; viewport.content = 'width=device-width, initial-scale=1'
  doc.head.append(viewport)
  const style = doc.createElement('style')
  style.textContent = `html,body{height:100%;margin:0}body{font-family:system-ui,sans-serif}.veil{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(ellipse at 45% 48%,#3b2c4d 0%,#29223f 62%);color:#f0dce9;text-align:center}.spark{font-size:25px;color:#eac2d7;text-shadow:0 0 20px #f1b3d333}p{margin:18px 0 12px;font-size:17px;letter-spacing:.12em}button{display:flex;align-items:center;gap:10px;min-height:44px;padding:8px 18px;border:1px solid #c5a8c533;border-radius:24px;background:transparent;color:#cbb6d0;font-size:12px;cursor:pointer}small{font-size:11px;color:#b4a0bc;letter-spacing:.06em}`
  doc.head.append(style)
  const veil = doc.createElement('div'); veil.className = 'veil'; veil.setAttribute('role', 'status')
  const spark = doc.createElement('span'); spark.className = 'spark'; spark.textContent = '✦'; spark.setAttribute('aria-hidden', 'true')
  const label = doc.createElement('p'); label.textContent = message
  const cancel = doc.createElement('button'); cancel.type = 'button'; cancel.append('取消')
  const hint = doc.createElement('small'); hint.textContent = 'Esc'; cancel.append(hint)
  veil.append(spark, label, cancel); doc.body.append(veil)
  let cancelled = false
  const close = () => { cancelled = true; tab.close() }
  cancel.addEventListener('click', close)
  tab.addEventListener('keydown', event => { if (event.key === 'Escape') close() })
  // The delay makes the same transition message readable even on fast links.
  tab.setTimeout(() => { if (!cancelled && !tab.closed) tab.location.replace(url) }, tab.matchMedia('(prefers-reduced-motion: reduce)').matches ? 450 : 800)
  return true
}
