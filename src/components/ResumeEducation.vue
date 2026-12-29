<script setup lang="ts">
import { nextTick, ref } from 'vue'
import CertificateAlbum from './CertificateAlbum.vue'

const folder = '/textures/resume/certificates/'
function certificate(file: string, name: string, text = name) {
  return { src: folder + file, name, text }
}
type Certificate = ReturnType<typeof certificate>
const threeSCup = '第八届 3S 杯全国大学生物联网技术与应用“三创”大赛'

// 只有能对应到公开副本的文字才生成入口；相册也从这些入口取图，避免两份名单不一致。
const memories = [
  {
    title: '组织与实践', date: '2021—2022', caption: '木筷成桥', tilt: 5, position: '1% 1%',
    lines: [['院学生会科技部部长'], ['策划「一站到底」「木筷成桥」'], ['组织同学参与创新创业竞赛']],
  },
  {
    title: '学科竞赛', date: '2022', caption: '竞赛纪念', tilt: -5, position: '99% 1%',
    lines: [
      [threeSCup, certificate('3s.png', '3S 杯 · 二等奖', '二等奖')],
      ['RoboCom 机器人开发者大赛', certificate('robocom.png', 'RoboCom · 全国三等奖', '全国三等奖')],
    ],
  },
  {
    title: '项目实践', date: '2023.07', caption: '大创结项', tilt: 4, position: '1% 99%',
    lines: [['主持江苏省大学生创新创业训练计划项目，', certificate('innovation.png', '江苏省大创项目结项证书', '顺利结项')]],
  },
  {
    title: '学业与荣誉', date: '2024', caption: '毕业留念', tilt: -4, position: '99% 99%',
    lines: [
      ['专业排名 2 / 80，三次获得', certificate('scholarship.webp', '国家励志奖学金')],
      ['多次获评', certificate('merit.webp', '校级三好学生', '校级“三好学生”'), '、', certificate('leadership.webp', '优秀团干部')],
    ],
  },
].map(memory => {
  const certificates = memory.lines.flat().filter(part => typeof part !== 'string')
  // 油画放在扇面中央，向两侧露出证书。预览的排布不改变点击后相册的翻页顺序。
  const cover = Math.floor(certificates.length / 2)
  const fan = [...certificates.slice(0, cover), null, ...certificates.slice(cover)]
  return { ...memory, certificates, fan, cover }
})
const current = ref(-1)
const preview = ref<Certificate>()
const album = ref<{ memory: typeof memories[number]; initial?: Certificate }>()

function openAlbum(index: number, initial?: Certificate) {
  current.value = -1
  album.value = { memory: memories[index], initial }
}

async function showPhoto(event: PointerEvent | FocusEvent, index: number, cert?: Certificate) {
  // 关闭对话框时浏览器会把焦点还给触发项，不要同时弹出悬停预览。
  if (album.value) return
  const trigger = event.currentTarget as HTMLElement
  const item = trigger.closest('li')!
  const changed = current.value !== index || preview.value?.src !== cert?.src
  if (changed) {
    preview.value = cert
    current.value = index
    // 横版、竖版和油画的长宽各不相同，先更新版式再计算悬浮位置。
    await nextTick()
  }
  const photo = item.querySelector<HTMLElement>('.snapshot')!
  const box = item.getBoundingClientRect()
  const pointer = event instanceof PointerEvent
  const x = pointer ? event.clientX : box.left + box.width / 2
  const y = pointer ? event.clientY : trigger.getBoundingClientRect().top + trigger.offsetHeight / 2

  // 左右两侧的经历向纸面内侧展开放大图。限制水平跟随幅度，保留整段文字的阅读空间。
  const onLeft = index % 2 === 0
  const fan = !cert && memories[index].certificates.length > 0
  const anchor = fan ? trigger.getBoundingClientRect() : box
  const inset = 18 + (onLeft ? x - anchor.left : anchor.right - x) * .29
  const left = onLeft ? box.width + inset : -photo.offsetWidth - inset
  // 以当前条目为参照，让照片随页面滚动。上下额外留出相纸旋转、阴影和固定顶栏的位置。
  const bar = parseFloat(getComputedStyle(item).getPropertyValue('--bar'))
  const offset = photo.offsetHeight * (fan ? .61 : .74)
  const top = Math.max(bar + 18, Math.min(y - offset, innerHeight - photo.offsetHeight - 18))
  photo.style.transitionDuration = changed ? '0s' : ''
  const safeLeft = Math.max(18, Math.min(box.left + left, innerWidth - photo.offsetWidth - 18))
  photo.style.setProperty('--x', safeLeft - box.left + 'px')
  photo.style.setProperty('--y', top - box.top + 'px')
}

function hidePhoto(index: number) {
  if (current.value === index) current.value = -1
}
</script>

<template>
  <div class="schools">
    <div class="school">
      <h3>河海大学</h3><span>计算机技术 · 硕士</span>
      <time>2024.09 — 2027.07</time>
    </div>
    <div class="patent">
      <svg viewBox="0 0 24 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 2H14L21 9V26H3ZM14 2V9H21M7 14H17M7 19H15"/>
      </svg>
      <p>基于语义视觉融合与知识蒸馏的跨视角图像匹配方法<span>专利申请已受理</span></p>
    </div>
    <div class="school">
      <h3>金陵科技学院</h3><span>物联网工程 · 本科</span>
      <time>2020.09 — 2024.07</time>
    </div>
  </div>
  <div id="awards" class="growth-map">
    <!-- 星点与文字共用定位，手绘路线只做底纹，避免插画或路径抢走鼠标事件。 -->
    <svg class="route" viewBox="0 0 800 520" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true">
      <path vector-effect="non-scaling-stroke" stroke-dasharray="4 4" d="
        M-5 55 Q5 37 20 32
        M226 46 C350 57 408 38 463 17 C500 0 457 -4 458 14
        C459 36 550 10 667 36 C830 72 841 245 661 256
        C488 266 188 204 60 266 Q30 279 20 301
        C-43 411 119 453 246 400 C280 381 236 377 240 398
        C253 439 439 354 556 390 S703 422 759 386"/>
      <g transform="translate(744 361) rotate(-8)" stroke-width="1.55" stroke-linejoin="round">
        <path d="M4 13 46 4 18 32 15 20ZM46 4 15 20 14 32 20 28M8 25 1 29M6 35 -4 40"/>
      </g>
    </svg>
    <ol aria-label="本科经历">
      <li v-for="(memory, i) in memories" :key="memory.title" :class="{ 'is-active': current === i }"
          @focusout="hidePhoto(i)" @pointercancel="hidePhoto(i)" @keydown.esc="hidePhoto(i)">
        <h4>
          <button type="button" aria-haspopup="dialog" :aria-label="memory.title + '，查看相册'"
                  @pointerenter="showPhoto($event, i)" @pointermove="showPhoto($event, i)"
                  @pointerleave="hidePhoto(i)" @focus="showPhoto($event, i)" @click="openAlbum(i)">
            {{ memory.title }} <span>{{ memory.date }}</span>
          </button>
        </h4>
        <p v-for="(line, row) in memory.lines" :key="row">
          <template v-for="part in line" :key="typeof part === 'string' ? part : part.src">
            <span v-if="part === threeSCup" class="cup-name" :title="threeSCup">
              <span class="cup-full">{{ threeSCup }}</span>
              <span class="cup-short">3S 杯全国<span class="cup-students">大学生</span>物联网“三创”大赛</span>
            </span>
            <template v-else-if="typeof part === 'string'">{{ part }}</template>
            <button v-else type="button" class="certificate-link" aria-haspopup="dialog"
                    :aria-label="part.text + '，查看证书'"
                    @pointerenter="showPhoto($event, i, part)" @pointermove="showPhoto($event, i, part)"
                    @pointerleave="hidePhoto(i)" @focus="showPhoto($event, i, part)" @click="openAlbum(i, part)">
              <span>{{ part.text }}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                   stroke-width="1.9" stroke-linecap="round" aria-hidden="true">
                <path d="M20 11 11 20a6 6 0 0 1-8.5-8.5l9.7-9.2a4 4 0 0 1 5.7 5.7l-9.1 9.1A2 2 0 0 1 6 14.3l8.4-8.4"/>
              </svg>
            </button>
          </template>
        </p>
        <div class="snapshot" aria-hidden="true"
             :style="{ '--tilt': memory.tilt + 'deg', '--extra': memory.certificates.length }"
             :class="{ 'show-certificate': current === i && preview, 'has-fan': memory.certificates.length }">
          <div v-if="current === i && preview" class="print proof">
            <img :src="preview.src" alt="" :class="{ vertical: preview.src.endsWith('/3s.png') }">
            <span>{{ preview.name }} · 点击放大</span>
          </div>
          <div v-else class="print stack">
            <div v-for="(card, j) in memory.fan" :key="card?.src ?? memory.title" class="instant"
                 :style="{ '--slot': j - memory.certificates.length / 2, zIndex: memory.fan.length - Math.abs(j - memory.cover) }">
              <img v-if="card" :src="card.src" alt="" loading="lazy">
              <template v-else>
                <div class="painting" :style="{ backgroundPosition: memory.position }"></div>
                <span>{{ memory.date }} · {{ memory.caption }}</span>
              </template>
            </div>
          </div>
        </div>
      </li>
    </ol>
  </div>
  <CertificateAlbum v-if="album" :memory="album.memory" :initial="album.initial" @close="album = undefined">
    <div class="painting" :style="{ backgroundPosition: album.memory.position }"></div>
  </CertificateAlbum>
</template>

<style scoped>
.schools { margin-top: 1.6em }
.school { display: flex; align-items: baseline; gap: 1.6em }
.school h3 { font-size: 1.58em; margin: 0; letter-spacing: .06em }
.school span { font-size: 1.2em; letter-spacing: .05em }
.school time { margin: 0 0 0 auto; font-size: 1.06em }
.patent {
  display: flex;
  align-items: start;
  gap: .82em;
  border-bottom: 1px solid #b4772d63;
  margin: 1.14em 0 1.6em;
  padding: 0 0 1.52em .2em;
  font-size: 1.14em;
}
.patent svg { width: 1.28em; margin-top: .16em; color: #a26919 }
.patent span { display: block; font-size: .92em; color: #88530c }

/* 路线和四站在同一个坐标系内缩放，窄屏电脑上额外留出长奖项的换行高度。 */
.growth-map { position: relative; margin-top: 1.7em; height: 38em }
.route { position: absolute; inset: 0; width: 100%; height: 100%; color: #be801e; pointer-events: none }
.growth-map li {
  position: absolute;
  left: 1%;
  width: 41%;
  padding: .3em 0 .45em 2.3em;
  scroll-margin-top: calc(var(--bar) + 22px);
}
.growth-map li:first-child { top: 2% }
.growth-map li:nth-child(2) { top: 17%; left: 42%; width: 54% }
.growth-map li:nth-child(3) { top: 54%; width: max-content; max-width: 63% }
.growth-map li:last-child { top: 81%; left: 52%; width: 48% }
.growth-map h4 {
  position: relative;
  width: fit-content;
  font-size: 1.42em;
  letter-spacing: .045em;
  margin-bottom: .5em;
}
.growth-map h4 span {
  font: italic .77em Georgia, serif;
  letter-spacing: .03em;
  color: #935c18;
  margin-left: .66em;
}
.growth-map button {
  border: 0;
  padding: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  letter-spacing: inherit;
  text-align: left;
  -webkit-text-stroke: inherit;
}
.growth-map h4 span::after {
  content: '查看相册';
  position: absolute;
  left: calc(100% + .8em);
  top: 50%;
  transform: translateY(-50%);
  white-space: nowrap;
  font: normal .9em/1.4 var(--serif);
  opacity: 0;
  transition: opacity .2s;
}
.growth-map h4 button:is(:hover, :focus-visible) span::after { opacity: 1 }
.growth-map h4::before {
  content: '';
  position: absolute;
  left: -1.86em;
  top: .2em;
  width: 1.18em;
  height: 1.18em;
  background: linear-gradient(125deg, #ffd561, #b26409);
  clip-path: polygon(50% 0, 57% 30%, 68% 42%, 100% 50%, 68% 58%, 57% 70%, 50% 100%, 43% 70%, 32% 58%, 0 50%, 32% 42%, 43% 30%);
  transition: transform .25s;
}
.growth-map h4::after {
  content: '';
  position: absolute;
  inset: 95% -5% auto -4%;
  height: .2em;
  background: #cf902cc2;
  clip-path: polygon(0 60%, 34% 25%, 45% 0, 77% 18%, 94% 50%, 72% 40%, 100% 76%, 52% 70%, 27% 90%);
  transform-origin: left;
  transition: transform .23s, background-color .2s;
}
.growth-map p { font-size: 1.1em; line-height: 1.7; text-wrap: pretty }
/* 时间轴在不同宽度下会切换单双列，按本行可用宽度缩写，给奖级和回形针留足空间。 */
.growth-map li:nth-child(2) p { container-type: inline-size; text-wrap: balance }
.cup-name { margin-right: .35em }
.cup-short { display: none }
@container (width < 28.25em) {
  .cup-full { display: none }
  .cup-short { display: inline }
}
@container (width < 20.5em) {
  .cup-students { display: none }
}
.certificate-link { cursor: zoom-in; vertical-align: baseline }
/* 将笔迹画在行内文字上，长奖项换行时每一行都保留下划线。 */
.certificate-link span {
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 240 6' preserveAspectRatio='none'%3E%3Cpath fill='%23ca891dbc' d='M0 4Q66 -1 155 2L216 1 198 2 240 4 150 4 84 5 96 4 4 6 17 4Z'/%3E%3C/svg%3E") left bottom / 100% .26em no-repeat;
  padding-bottom: .12em;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  transition: background-size .2s, color .2s;
}
.certificate-link svg { width: 1em; height: 1em; margin-left: .25em; vertical-align: -.16em; color: #9f6410 }
.certificate-link:is(:hover, :focus-visible) span { color: #784309; background-size: 100% .48em }
.growth-map li:nth-child(2) .certificate-link,
.growth-map li:last-child .certificate-link { white-space: nowrap }
.growth-map button:focus-visible { outline: 1px dashed var(--gold); outline-offset: .35em }
.is-active h4::before { transform: scale(1.24); background: radial-gradient(#fff7bb, #ffbf22 55%, #c48018) }
.is-active h4::after { transform: scale(1.04, 2.5); background-color: #efb337b8 }

/* 外层只负责跟随，内层负责显隐和倾斜。这样照片首次出现时不会从上一站飞过正文。 */
.snapshot {
  pointer-events: none;
  position: absolute;
  left: 0;
  top: 0;
  z-index: 2;
  --card: clamp(170px, 14.8vw, 242px);
  width: var(--card);
  transform: translate3d(var(--x, 0), var(--y, 0), 0);
}
/* 跟随定位按扇面展开后的宽度计算，避免外侧相纸盖住当前标题。 */
.has-fan:not(.show-certificate) {
  --card: clamp(140px, 11vw, 185px);
  width: calc(var(--card) * (1.08 + var(--extra) * .5));
}
.stack { display: grid; justify-content: center; grid-template-columns: var(--card) }
.instant {
  grid-area: 1 / 1;
  transform-origin: 50% 95%;
  transition: transform .22s ease-in;
}
/* 预览让证书的外侧边框露出，竖版照片也不撑高整叠相纸。原比例在单张预览和相册中保留。 */
.instant:has(img) { align-self: center; padding: 4% }
.instant img {
  display: block;
  width: 100%;
  min-height: calc(var(--card) * .87);
  max-height: calc(var(--card) * 1.09);
  object-fit: cover;
  object-position: calc(50% + var(--slot) * 32%) center;
}
.is-active .has-fan .stack { transform: scale(1) }
.is-active .instant {
  transform: translateX(calc(var(--slot) * 30%)) rotate(calc(var(--slot) * 12deg));
  transition: transform .48s .07s cubic-bezier(.22,.8,.27,1);
}
.show-certificate { width: clamp(224px, 22vw, 360px) }
.show-certificate .proof { padding: 3% 3% 0 }
.proof img { display: block; width: 100%; aspect-ratio: 1.36; object-fit: contain }
.proof img.vertical { aspect-ratio: .727 }
.show-certificate:has(.vertical) { width: clamp(190px, 17vw, 285px) }
.instant, .proof {
  padding: 5% 5% 0;
  text-align: center;
  color: #2a365d;
  background: linear-gradient(115deg, #fffdf4, #f9efde);
  box-shadow: 1px 2px 4px #60330726, 3px 10px 20px #5c301836, inset 0 0 0 1px #fff9;
}
.print {
  position: relative;
  opacity: 0;
  transform: translateY(8px) rotate(0) scale(.86);
  transition: opacity .18s, transform .3s cubic-bezier(.2,.75,.24,1.15);
}
.is-active .snapshot { transition: transform .16s ease-out }
.is-active .print { opacity: 1; transform: rotate(var(--tilt)) scale(1) }
.is-active .proof { transform: rotate(calc(var(--tilt) * .4)) }
.print span { display: block; font: italic 1.08em/2.8 KaiTi, STKaiti, cursive; letter-spacing: .04em }
.has-fan .instant span { font-size: min(1.08em, calc(var(--card) * .081)); letter-spacing: .02em }
/* 四格共用一次请求，略微放大，避免取样到相邻画面的边线。 */
.painting { aspect-ratio: 1; background: url('/textures/resume/memories.webp') 1% 1% / 203% 203% }
@media (max-width: 1180px) {
  .growth-map { height: 41em }
  .growth-map li { padding-left: 1.95em }
  .growth-map h4 { font-size: 1.25em }
  .growth-map li:last-child { left: 46%; width: 55% }
}
@media (prefers-reduced-motion: reduce) {
  .growth-map *, .growth-map h4::before, .growth-map h4::after { transition: none !important }
}
</style>
