const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const base = process.env.RESUME_URL || 'http://127.0.0.1:5173/resume'
const output = process.env.RESUME_OUTPUT || path.resolve(__dirname, '../../output/resume')
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const anchors = ['intro', 'education', 'projects', 'experience']

async function checkProjects(page, mobile = false) {
  const names = ['智能掌柜', '问数', 'AI 恋爱大师']
  const cards = page.locator('#projects .project-card')
  const modal = page.getByRole('dialog')
  const reader = modal.locator('.letter-reader')
  const forward = modal.getByRole('button', { name: /下一项/ })
  const screenshot = name => page.screenshot({ path: path.join(output, name + '.png') })
  const settled = locator => locator.evaluate(el =>
    Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {}))))
  const verify = async i => {
    await modal.waitFor()
    await settled(modal)
    assert.ok((await modal.locator('h3').innerText()).startsWith(names[i]))
    assert.match(await modal.innerText(), [/同一组 30 道商品咨询问题/, /116 个自动化用例/, /生成 PDF/][i])
    assert.equal(await modal.locator('.shop-case').count(), i === 0 ? 1 : 0)
    assert.equal(await modal.locator('.project-steps li').count(), 4)
    if (i === 0) {
      assert.match(await modal.locator('.reply[aria-hidden=false]').innerText(), /选配件[\s\S]*1 节 AA/)
      assert.equal(await modal.locator('.samples [aria-pressed=true]').innerText(), 'B3 420')
    }
    assert.ok(await modal.evaluate(el => el.matches(':modal') && el.contains(document.activeElement)))
    assert.equal(await reader.evaluate(el => el.scrollTop), 0)
    assert.ok(await reader.evaluate(el => el.scrollWidth === el.clientWidth))
    const art = el => getComputedStyle(el).backgroundPosition
    assert.equal(await modal.locator('.stamp-art').evaluate(art), await cards.nth(i).locator('.stamp-art').evaluate(art))
    const button = await forward.boundingBox()
    assert.ok(button.y + button.height <= page.viewportSize().height && button.y >= 0)
  }

  assert.deepEqual(await cards.locator('.stamp-name').allTextContents(), names)
  assert.match(await cards.first().innerText(), /明明说了商品型号，\s*为什么还要再选一次？/)
  assert.doesNotMatch(await cards.first().innerText(), /离线/)
  const bounds = await cards.evaluateAll(items => items.map(el => el.getBoundingClientRect().toJSON()))
  assert.ok(bounds.every((r, i) => Math.abs(r.width - bounds[0].width) < 1 && (!i ||
    (mobile ? r.top > bounds[i-1].bottom : r.left > bounds[i-1].right && r.top === bounds[0].top))))
  assert.equal(new Set(await cards.locator('.stamp-art').evaluateAll(items =>
    items.map(el => getComputedStyle(el).backgroundPosition))).size, 3)
  await screenshot(mobile ? 'mobile-projects' : 'project-cards')
  for (const [i, card] of (await cards.all()).entries()) {
    await card.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
    if (!mobile) {
      await card.hover()
      await settled(card)
      assert.notEqual(await card.evaluate(el => getComputedStyle(el).transform), 'none')
    }
    const original = await page.evaluate(() => window.scrollY)
    if (mobile) await card.tap()
    else if (i === 1) await card.press('Enter')
    else await card.click()
    await verify(i)
    await screenshot((mobile ? 'mobile-letter-' : 'project-letter-') + i)
    if (i === 0) {
      assert.doesNotMatch(await modal.innerText(), /离线|88 道题|95%/)
      assert.match(await modal.locator('.ask-bubble').innerText(), /买这款电脑会送蓝牙鼠标吗？需要准备什么电池？/)
      assert.deepEqual(await modal.locator('.scene-preview img').evaluateAll(images =>
        Promise.all(images.map(async img => { await img.decode(); return img.naturalWidth }))), [1205, 843])
      const compare = modal.locator('.compare-control')
      const start = await compare.boundingBox()
      await compare.click()
      await settled(modal)
      assert.match(await modal.locator('.reply[aria-hidden=false]').innerText(), /B3-420[\s\S]*B7-410/)
      if (!mobile) {
        assert.deepEqual(await compare.boundingBox(), start)
        await screenshot('shop-before')
      }
      await compare.click()
      await settled(modal)
      assert.ok(await modal.locator('.diagram').isVisible())
      if (!mobile) {
        const steps = modal.locator('.project-steps button')
        const tip = modal.getByRole('tooltip')
        for (const [i, term] of [/两个问题/, /B3-420/, /HyDE/, /安装示意图/].entries()) {
          await steps.nth(i).hover()
          assert.match(await tip.innerText(), term)
        }
        await page.mouse.move(0, 0)
        assert.equal(await tip.count(), 0)
        await steps.first().focus()
        assert.equal(await tip.count(), 1)
        await page.keyboard.press('Escape')
        assert.equal(await tip.count(), 0)
        assert.ok(await modal.isVisible())
      }
      assert.match(await modal.locator('.reflection').innerText(), /决策成本/)
      await modal.getByRole('button', { name: /继续阅读/ }).click()
      await page.waitForFunction(() => document.querySelector('.letter-reader').scrollTop > 20)
      await page.waitForFunction(() => document.querySelector('.project-results b').textContent === '100%')
      if (!mobile) assert.match(await modal.locator('.read-more').innerText(), /回到开头/)
      assert.deepEqual(await modal.locator('.project-results strong').evaluateAll(nodes =>
        nodes.map(el => el.textContent.replace(/\s/g, ''))), ['46.7%→100%', '16→0', '23.3%→60%'])
      for (const [input, model, guide] of [
        ['海豚 CS407', 'CS407', '联想海豚用户手册'],
        ['CM-408', 'CM408', '联想鲸鱼系列用户手册'],
        ['407', '信息不足', '407 前面的字母是什么？'],
        ['B3 420', 'B3-420', '华为 MateBook B3-420 用户指南'],
      ]) {
        await modal.getByRole('button', { name: input, exact: true }).click()
        assert.deepEqual(await modal.locator('.route b').allTextContents(), [input, model, guide])
      }
      await settled(modal)
      // 滚动正文再切换，既要回到新信开头，也要让底层长页面和触发卡片留在原处。
      const viewport = page.viewportSize()
      if (mobile) await page.setViewportSize({ ...viewport, height: 568 })
      await reader.evaluate(el => { el.scrollTop = el.scrollHeight })
      if (mobile) assert.ok(await reader.evaluate(el => el.scrollTop > 0))
      const backToStart = modal.getByRole('button', { name: /回到开头/ })
      await backToStart.waitFor()
      await screenshot(mobile ? 'mobile-shop-result' : 'shop-result')
      await backToStart.click()
      await page.waitForFunction(() => document.querySelector('.letter-reader').scrollTop === 0)
      await reader.evaluate(el => { el.scrollTop = el.scrollHeight })
      await forward.click()
      await verify(1)
      if (mobile) await page.setViewportSize(viewport)
      await page.keyboard.press('ArrowLeft')
      await verify(0)
      await page.keyboard.press('ArrowLeft')
      await verify(2)
      await forward.click()
      await verify(0)
      await page.keyboard.press('ArrowRight')
      await verify(1)
      await modal.getByRole('button', { name: /返回项目作品/ }).click()
    } else if (i === 1) await page.keyboard.press('Escape')
    else await modal.getByRole('button', { name: '关闭项目信件' }).click()
    await modal.waitFor({ state: 'hidden' })
    assert.equal(await page.evaluate(() => scrollY), original)
    assert.ok(await card.evaluate(el => document.activeElement === el))
  }
  await cards.first().click()
  await verify(0)
  await page.mouse.click(2, 2)
  await modal.waitFor({ state: 'hidden' })
  console.log('Passed project cards, letters, switching, dismissal and scroll restoration', page.viewportSize())
}

const sketchTopics = ['ocr', 'export', 'reminder', 'invoice', 'store', 'checkout']
async function checkExperience(page) {
  const section = page.locator('#experience')
  const notes = section.locator('.work-notes button.note-entry')
  const topics = [/OCR/i, /导出/, /审批/, /发票/, /门店/, /购物车/]
  assert.equal(await notes.count(), sketchTopics.length)
  for (const [i, note] of (await notes.all()).entries()) {
    assert.ok(await note.isVisible())
    assert.match(await note.innerText(), topics[i])
  }
  assert.match(await notes.last().innerText(), /优惠券/)
  const checkSketch = async i => {
    await section.locator('.note-sketch[data-case="' + sketchTopics[i] + '"]').waitFor({ timeout: 3000 })
    assert.equal(await section.locator('.note-sketch').count(), 1)
    assert.deepEqual(await notes.evaluateAll(items => items.map(item => item.getAttribute('aria-pressed'))),
      sketchTopics.map((_, index) => String(index === i)))
  }

  await checkSketch(0)
  await notes.first().focus()
  const top = await page.evaluate(() => scrollY)
  await page.keyboard.press('Tab')
  await checkSketch(1)
  assert.equal(await page.evaluate(() => scrollY), top)
  for (let i = 2; i < sketchTopics.length; i++) {
    await notes.nth(i).hover()
    await checkSketch(i)
  }
  await page.mouse.move(100, 240)
  await checkSketch(5)
  // 单独触发点击，避免悬停或聚焦提前选中目标，掩盖点击失效。
  await notes.first().evaluate(button => button.click())
  await checkSketch(0)
  console.log('Passed six internship notes, keyboard navigation, hover persistence and click')
}

async function checkResume() {
  fs.mkdirSync(output, { recursive: true })
  const browser = await chromium.launch({ executablePath: fs.existsSync(chrome) ? chrome : undefined })
  const errors = []
  try {
    const page = await browser.newPage({ viewport: { width: 1660, height: 950 } })
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', res => { if (res.status() >= 400) errors.push(res.url()) })
    const links = page.locator('.resume-nav a')
    const current = page.locator('.resume-nav [aria-current="location"]')
    const capture = name => page.screenshot({ path: path.join(output, name + '.png') })
    const checkActive = async id => {
      await page.waitForFunction(anchor => {
        const selected = document.querySelector('.resume-nav [aria-current="location"]')
        const marker = document.querySelector('.nav-marker')
        return selected?.hash === '#' + anchor &&
          Math.abs(marker.getBoundingClientRect().top - selected.getBoundingClientRect().top) < 1
      }, id, { timeout: 3500 })
      assert.equal(await current.count(), 1)
      assert.equal((await page.locator('.topbar').boundingBox()).y, 0)
    }

    await page.goto(base, { waitUntil: 'networkidle' })
    assert.deepEqual(await links.evaluateAll(items => items.map(a => a.hash.slice(1))), anchors)
    assert.equal(await page.locator('.primary-nav [aria-current="page"]').innerText(), '简历')
    assert.equal((await page.locator('.topbar').boundingBox()).height, 72)
    assert.ok(await page.locator('.letter-postage img').evaluate(img => img.naturalWidth > 0))
    assert.equal(await page.locator('.resume-mail').getAttribute('href'), 'mailto:241607010011@hhu.edu.cn')
    const download = page.locator('.resume-download')
    // 缺文件时不能导航到不存在的资源；有文件时确认下载的确实是 PDF。
    if (fs.existsSync(path.resolve(__dirname, '../src/content/resume.pdf'))) {
      const received = page.waitForEvent('download')
      await download.click()
      const file = await received
      assert.equal(file.suggestedFilename(), '许佳彤-AI产品经理简历.pdf')
      assert.equal(fs.readFileSync(await file.path()).subarray(0, 5).toString(), '%PDF-')
    } else {
      assert.ok(await download.isDisabled())
      assert.equal(await download.getAttribute('href'), null)
      assert.match(await download.innerText(), /待上传/)
    }
    await checkActive('intro')
    await capture('desktop')
    // 即使 PDF 尚未上传，也应能悬停预览，笔触结束后恢复初始画面。
    const stroke = page.locator('.brush-mask g')
    const hasStroke = () => stroke.evaluate(el => el.getAnimations().length)
    await page.mouse.move(100, 240)
    const beforePaint = await download.screenshot()
    // 米色纸面与深蓝颜料的红通道差异最大，取小块均值，容忍纸纹和抗锯齿的舍入误差。
    const samplePaint = async (progress, column) => {
      await stroke.evaluate((el, ratio) => {
        const [animation] = el.getAnimations()
        animation.currentTime = animation.effect.getTiming().duration * ratio
      }, progress)
      const png = await download.screenshot()
      return page.evaluate(async ({ data, column }) => {
        const bitmap = await createImageBitmap(new Blob([data], { type: 'image/png' }))
        const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')
        ctx.drawImage(bitmap, 0, 0)
        const red = (x, y) => {
          const pixels = ctx.getImageData(Math.round(bitmap.width * x) - 3, Math.round(bitmap.height * y) - 3, 6, 6).data
          let sum = 0
          for (let i = 0; i < pixels.length; i += 4) sum += pixels[i]
          return sum / 36
        }
        return [red(column, .21), red(column, .76)]
      }, { data: new Uint8Array(png), column })
    }
    await download.hover()
    const duration = await stroke.evaluate(el => {
      const [animation] = el.getAnimations()
      animation.pause()
      animation.currentTime = 0
      return animation.effect.getTiming().duration
    })
    assert.equal(duration, 2500)
    for (const x of [.15, .8]) assert.ok((await samplePaint(0, x)).every(r => r > 200))
    const [top, bottom] = await samplePaint(.2, .19)
    assert.ok(top < 150 && bottom > 200, 'Crayon should reach the top before turning down')
    // 等笔尖越过采样块再比较颜色，避免将边缘的稀疏蜡粒当成重复上色。
    const [nextTop, nextBottom] = await samplePaint(.265, .25)
    assert.ok(nextTop > 200 && nextBottom < 150, 'Crayon should turn upward from the bottom')
    const painted = await samplePaint(.32, .19)
    assert.ok(painted.every(r => r < 150), 'Downstroke should reach the bottom')
    // 比较同一处刚落笔和收笔时的颜色，防止后续笔画再次加深已涂区域。
    const finalPaint = await samplePaint(.32, .25)
    assert.ok(Math.abs(painted[0] - top) < 3 && Math.abs(finalPaint[1] - nextBottom) < 3)
    assert.ok(finalPaint[0] < 150, 'Upstroke should reach the top')
    assert.ok((await samplePaint(.55, .15)).every(r => r < 150))
    assert.ok((await samplePaint(.55, .8)).every(r => r > 200), 'Paint should return left to right')
    await page.mouse.move(100, 240)
    await download.hover()
    assert.equal(await hasStroke(), 1)
    await stroke.evaluate(async el => {
      const [animation] = el.getAnimations()
      animation.play()
      await animation.finished
    })
    assert.equal(await hasStroke(), 0)
    assert.ok(beforePaint.equals(await download.screenshot()), 'Brush did not restore original background')
    console.log('Passed brush hover, re-entry and restoration')
    await links.nth(1).hover()
    await page.waitForFunction(() => {
      const item = document.querySelector('.resume-nav a:hover')
      return item && getComputedStyle(item, '::before').opacity === '1' &&
        getComputedStyle(item).color === getComputedStyle(document.querySelector('.resume-nav [aria-current]')).color
    })
    await checkActive('intro')
    await capture('hover')

    // 记录中间位置，避免瞬间跳转却只验证了最终落点。
    await page.evaluate(() => {
      window.positions = []
      window.stars = []
      window.addEventListener('scrollend', () => { window.scrollDone = true }, { once: true })
      window.addEventListener('scroll', () => {
        window.positions.push(scrollY)
        window.stars.push(document.querySelector('.nav-marker').getBoundingClientRect().top)
      })
    })
    await links.nth(1).click()
    await page.mouse.move(200, 400)
    await checkActive('education')
    // 金星进入目标章节时页面还可能在减速，等原生滚动结束再模拟用户滚轮。
    await page.waitForFunction(() => window.scrollDone, null, { timeout: 3500 })
    assert.ok(await page.evaluate(() => new Set(positions).size > 3 && new Set(stars).size > 2))
    const stops = page.locator('.growth-map li')
    assert.deepEqual(await stops.locator('h4 button').evaluateAll(items => items.map(item => item.firstChild.textContent.trim())),
      ['组织与实践', '学科竞赛', '项目实践', '学业与荣誉'])
    const competitions = stops.nth(1)
    assert.equal(await competitions.locator('p').count(), 2)
    assert.doesNotMatch(await competitions.innerText(), /嵌入式人工智能设计大赛/)
    assert.deepEqual(await competitions.locator('.certificate-link span').allTextContents(), ['二等奖', '全国三等奖'])
    // 赛名是普通正文，只有行末的奖级能触发证书预览。
    for (const row of await competitions.locator('p').all()) {
      await row.hover({ position: { x: 8, y: 8 } })
      assert.equal(await page.locator('.growth-map .proof').count(), 0)
    }
    assert.match(await stops.last().innerText(), /2 \/ 80/)
    const photos = new Set()
    for (const [i, stop] of (await stops.all()).entries()) {
      await stop.locator('h4').hover()
      await page.waitForFunction(() => {
        const active = document.querySelector('.growth-map .is-active .print')
        return active && getComputedStyle(active).opacity === '1' && !active.getAnimations({ subtree: true }).length
      })
      const photo = stop.locator('.print')
      const box = await stop.boundingBox()
      const frame = await photo.boundingBox()
      assert.ok(frame.y > 72 && frame.y + frame.height < 950)
      assert.ok(frame.x > box.x + box.width || frame.x + frame.width < box.x, 'Photo obscures hovered text')
      const stack = photo.locator('.instant')
      assert.equal(await stack.count(), [1, 3, 2, 4][i])
      const images = await stack.locator('img').evaluateAll(imgs =>
        Promise.all(imgs.map(async img => { await img.decode(); return img.src.split('/').pop() })))
      assert.deepEqual(images, [[], ['3s.png', 'robocom.png'], ['innovation.png'],
        ['scholarship.webp', 'merit.webp', 'leadership.webp']][i])
      // 相邻照片要露出可辨认的一部分，同时仍然交叠。
      const frames = await stack.evaluateAll(cards => cards.map(card => card.getBoundingClientRect().toJSON()))
      for (const [j, card] of frames.entries()) {
        assert.ok(card.top > 72 && card.bottom < 950)
        if (!j) continue
        const previous = frames[j - 1]
        const overlap = (previous.right - card.left) / Math.min(previous.width, card.width)
        assert.ok(overlap > .3 && overlap < .86, 'Expected a partially opened fan')
      }
      photos.add(await stop.locator('.painting').evaluate(el => getComputedStyle(el).backgroundPosition))
      await capture('memory-' + i)
    }
    assert.equal(photos.size, 4)
    const last = stops.last().locator('h4 button')
    const lastPhoto = stops.last().locator('.print')
    const origin = await lastPhoto.boundingBox()
    await last.hover({ position: { x: 20, y: 24 } })
    await stops.last().locator('.snapshot').evaluate(el => Promise.all(el.getAnimations().map(a => a.finished)))
    const moved = await lastPhoto.boundingBox()
    assert.ok(moved.x < origin.x && moved.y > origin.y)
    await page.mouse.move(100, 240)
    assert.equal(await page.locator('.growth-map .is-active').count(), 0)
    await stops.first().locator('h4 button').focus()
    assert.equal(await page.locator('.growth-map .is-active').count(), 1)
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('.growth-map .is-active').count(), 0)
    console.log('Passed four timeline photos, pointer tracking, keyboard preview and dismissal')
    const album = page.getByRole('dialog')
    const certificates = new Set()
    const initialScroll = await page.evaluate(() => scrollY)
    for (const [i, stop] of (await stops.all()).entries()) {
      const heading = stop.locator('h4 button')
      if (i === 0) await heading.press('Enter')
      else await heading.click()
      await album.waitFor()
      const cards = album.locator('.keepsake')
      assert.equal(await cards.count(), [1, 3, 2, 4][i])
      await page.mouse.move(40, 210)
      await album.evaluate(el => Promise.all(el.getAnimations({ subtree: true }).map(a => a.finished.catch(() => {}))))
      for (const src of await cards.locator('img').evaluateAll(imgs =>
        Promise.all(imgs.map(async img => { await img.decode(); return img.src })))) {
        assert.ok(src.startsWith(new URL('/textures/resume/certificates/', base).href))
        certificates.add(src)
      }
      await capture('album-' + i)
      if (i === 0) {
        await page.keyboard.press('Escape')
        await album.waitFor({ state: 'detached' })
        continue
      }
      await cards.nth(1).click()
      const sheet = album.locator('.sheet img')
      await sheet.evaluate(img => img.decode())
      const full = await sheet.boundingBox()
      assert.ok(full.y >= 0 && full.y + full.height <= 950)
      await sheet.click()
      assert.ok((await sheet.boundingBox()).width > full.width)
      await page.keyboard.press('ArrowLeft')
      await album.locator('.sheet .painting').waitFor()
      await album.getByRole('button', { name: '下一张' }).click()
      await sheet.waitFor()
      await page.keyboard.press('Escape')
      await cards.first().waitFor()
      await album.getByRole('button', { name: '关闭相册' }).click()
      await album.waitFor({ state: 'detached' })
      assert.ok(await heading.evaluate(el => document.activeElement === el))
      assert.equal(await page.evaluate(() => scrollY), initialScroll)
    }
    const files = ['3s.png', 'robocom.png', 'innovation.png', 'scholarship.webp', 'merit.webp', 'leadership.webp']
    assert.deepEqual([...certificates].map(src => src.split('/').pop()), files)
    const attachments = page.locator('.certificate-link')
    assert.equal(await attachments.count(), files.length)
    // 预览、首次打开的大图和实际奖项要一一对应，不能先显示相册封面。
    for (const [i, link] of (await attachments.all()).entries()) {
      await link.hover()
      assert.equal(await page.locator('.growth-map .is-active .instant').count(), 0)
      const preview = page.locator('.growth-map .proof img')
      await preview.evaluate(img => img.decode())
      assert.ok((await preview.getAttribute('src')).endsWith('/' + files[i]))
      if (!i) await capture('certificate-hover')
      if (i === 1) await link.press('Enter')
      else await link.click()
      const enlarged = album.locator('.sheet img')
      await enlarged.evaluate(img => img.decode())
      assert.ok((await enlarged.getAttribute('src')).endsWith('/' + files[i]))
      assert.equal(await album.locator('.keepsake').count(), 0)
      if (!i) await capture('certificate-open')
      await page.keyboard.press('Escape')
      await album.waitFor({ state: 'detached' })
      assert.ok(await link.evaluate(el => document.activeElement === el))
      assert.equal(await page.evaluate(() => scrollY), initialScroll)
    }
    console.log('Passed six direct certificate links, previews, album zoom, paging, focus and scroll restoration')
    await page.mouse.wheel(0, -1600)
    await page.waitForFunction(() => document.querySelector('.resume-nav [aria-current]').hash !== '#education', null, { timeout: 3500 })
    await page.mouse.wheel(0, -5000)
    await checkActive('intro')
    console.log('Passed hover, smooth scrolling, animated marker and manual wheel sync')

    await page.goto(base + '#projects', { waitUntil: 'networkidle' })
    await checkActive('projects')
    assert.equal(await links.nth(2).innerText(), '项目作品')
    await checkProjects(page)

    await page.emulateMedia({ reducedMotion: 'reduce' })
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior), 'auto')
    await links.last().click()
    await checkActive('experience')
    await checkExperience(page)
    await links.first().click()
    await download.hover()
    assert.equal(await hasStroke(), 0)
    for (const [width, height] of [[1024, 768], [1280, 720], [1280, 1024], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]]) {
      await page.setViewportSize({ width, height })
      assert.ok(await page.locator('.stamp-question').evaluateAll(items =>
        items.every(el => el.offsetTop === items[0].offsetTop)), 'Project questions misaligned at ' + width)
      assert.ok(await stops.locator('.instant span').evaluateAll(labels =>
        labels.every(label => label.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(label).lineHeight)))),
        'Timeline photo caption wraps at ' + width)
      const nav = await page.locator('.resume-nav').boundingBox()
      const postmark = await page.locator('.postmark').boundingBox()
      const copy = await page.locator('.hero-copy').boundingBox()
      const mail = await page.locator('.resume-mail').boundingBox()
      assert.ok(postmark.x > Math.max(copy.x + copy.width, mail.x + mail.width))
      assert.ok(postmark.y + postmark.height < (await page.locator('#education > .star-rule').boundingBox()).y)
      assert.ok(nav.x + nav.width <= width)
      assert.ok(nav.x > await page.locator('.letter').evaluate(e => e.getBoundingClientRect().right))
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth === innerWidth))
      for (const [i, id] of anchors.entries()) {
        await links.nth(i).click()
        await checkActive(id)
        assert.equal(new URL(page.url()).hash, '#' + id)
        const top = (await page.locator('#' + id).boundingBox()).y
        assert.ok(top >= (await page.locator('.topbar').boundingBox()).height, id + ' obscured by header')
        await page.mouse.move(100, 240)
        if (width === 1440) await capture(id)
      }
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await checkActive('experience')
      console.log(width, 'all four anchors and end of page passed')
    }

    await page.goto(base + '/#projects', { waitUntil: 'networkidle' })
    await checkActive('projects')
    await page.goto(base + '?legacy#other-projects', { waitUntil: 'networkidle' })
    await checkActive('projects')
    assert.equal(new URL(page.url()).hash, '#projects')

    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    phone.on('pageerror', error => errors.push(error.message))
    phone.on('response', res => { if (res.status() >= 400) errors.push(res.url()) })
    await phone.goto(base + '#projects', { waitUntil: 'networkidle' })
    await checkProjects(phone, true)
    // 单列切换会挪动整张草图，检查上一个问题收起后新标题依然可见。
    await phone.locator('.resume-nav a[href="#experience"]').tap()
    for (const [index, id] of sketchTopics.entries()) {
      const entry = phone.locator('.note-entry').nth(index)
      await entry.evaluate(el => el.scrollIntoView({ block: 'center' }))
      await entry.tap()
      const sketch = phone.locator('.note-sketch[data-case="' + id + '"]')
      await sketch.waitFor({ timeout: 3000 })
      const rect = await entry.boundingBox()
      assert.ok(rect.y >= (await phone.locator('.topbar').boundingBox()).height)
      assert.ok((await sketch.boundingBox()).y >= rect.y + rect.height)
    }
    for (const [width, height] of [[320, 568], [390, 844], [430, 932], [768, 1024], [844, 390]]) {
      await phone.setViewportSize({ width, height })
      for (const id of anchors) {
        await phone.locator('.resume-nav a[href="#' + id + '"]').tap()
        await phone.waitForFunction(anchor => document.querySelector('.resume-nav [aria-current]').hash === '#' + anchor, id, { timeout: 3000 })
        assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth === innerWidth && !scrollX))
        assert.ok((await phone.locator('#' + id).boundingBox()).y >= (await phone.locator('.topbar').boundingBox()).height - 1)
      }
    }
    await phone.close()
    assert.deepEqual(errors, [])
    console.log('Deep link and browser errors check passed')
  } finally {
    await browser.close()
  }
}
checkResume().catch(error => { console.error(error); process.exitCode = 1 })
