<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'

const props = defineProps<{
  initial?: { src: string }
  memory: {
    title: string
    caption: string
    certificates: { name: string; src: string }[]
  }
}>()
defineEmits<{ close: [] }>()

// 奖项入口直达对应证书，翻页只看本组证书。标题入口保留油画和相册总览。
const pages = props.initial ? props.memory.certificates : [{ name: props.memory.caption, src: '' }, ...props.memory.certificates]
const dialog = ref<HTMLDialogElement>()
const enlarged = ref<HTMLButtonElement>()
const selected = ref(props.initial ? pages.findIndex(page => page.src === props.initial?.src) : -1)
const fullSize = ref(false)
let opener: HTMLButtonElement | null = null

// 以选中的文字为中心放大，竖版证书不用从顶部重新找落款。
async function zoom(event: MouseEvent) {
  const sheet = event.currentTarget as HTMLElement
  const viewer = sheet.parentElement!
  const box = sheet.getBoundingClientRect()
  const x = event.detail ? (event.clientX - box.left) / box.width : .5
  const y = event.detail ? (event.clientY - box.top) / box.height : .5
  fullSize.value = !fullSize.value
  await nextTick()
  viewer.scrollLeft = x * sheet.offsetWidth - viewer.clientWidth / 2
  viewer.scrollTop = y * sheet.offsetHeight - viewer.clientHeight / 2
}

// 原生模态层负责限制焦点、屏蔽背景点击，并在关闭后恢复时间轴焦点。
onMounted(() => dialog.value?.showModal())

async function view(index: number, event?: MouseEvent) {
  if (event) opener = event.currentTarget as HTMLButtonElement
  selected.value = (index + pages.length) % pages.length
  fullSize.value = false
  await nextTick()
  enlarged.value?.focus({ preventScroll: true })
}

async function back() {
  if (props.initial || selected.value < 0) {
    dialog.value?.close()
    return
  }
  selected.value = -1
  fullSize.value = false
  await nextTick()
  opener?.focus({ preventScroll: true })
}
</script>

<template>
  <dialog ref="dialog" class="album" aria-labelledby="album-title" @close="$emit('close')"
          @cancel.prevent="back" @click.self="back"
          @keydown.left.prevent="view(selected < 0 ? pages.length - 1 : selected - 1)"
          @keydown.right.prevent="view(selected + 1)">
    <button class="close" type="button" aria-label="关闭相册" @click="dialog?.close()">×</button>
    <h3 id="album-title" :class="{ compact: selected >= 0 }">{{ memory.title }}</h3>
    <div v-if="!initial" v-show="selected < 0" class="spread" @click.self="back">
      <button v-for="(page, i) in pages" :key="page.name" class="keepsake" type="button"
              :aria-label="'放大查看' + page.name" @click="view(i, $event)">
        <img v-if="page.src" :src="page.src" :alt="page.name">
        <slot v-else />
        <span>{{ page.name }}</span>
      </button>
    </div>
    <div v-if="selected < 0" class="hint">点击图片放大查看</div>
    <template v-else>
      <button v-if="!initial" type="button" class="back" @click="back">← 返回相册</button>
      <button v-if="pages.length > 1" type="button" class="previous" aria-label="上一张" @click="view(selected - 1)">‹</button>
      <!-- 竖版证书先完整展示，再次放大时保留纵向滚动，避免截掉落款。 -->
      <div :key="selected" class="viewer" :class="{ expanded: fullSize }" @click.self="back">
        <button ref="enlarged" type="button" class="sheet" :aria-label="fullSize ? '缩回全图' : '放大细节'"
                @click="zoom">
          <img v-if="pages[selected].src" :src="pages[selected].src" :alt="pages[selected].name">
          <slot v-else />
        </button>
      </div>
      <button v-if="pages.length > 1" type="button" class="next" aria-label="下一张" @click="view(selected + 1)">›</button>
      <div aria-live="polite" class="counter">{{ pages[selected].name }}<span v-if="pages.length > 1">　{{ selected + 1 }} / {{ pages.length }}</span></div>
    </template>
  </dialog>
</template>

<style scoped>
:global(html:has(.album[open])) { overflow: hidden }
.album {
  --cream: #fff7e7;
  --gold: #f5cf7e;
  margin: auto;
  border: none;
  padding: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  overflow: hidden;
  background: transparent;
  color: var(--cream);
  text-align: center;
  font: 16px/1.5 var(--serif);
}
.album[open] { display: flex; flex-direction: column; align-items: center; justify-content: center }
.album::backdrop {
  background: radial-gradient(ellipse, #102657b8, #021644e6);
  backdrop-filter: blur(7px);
}
.album button { background: none; color: inherit; border: 0; padding: 0 }
.album button:focus-visible { outline: 2px solid var(--gold); outline-offset: 4px }
.album h3 { font-size: clamp(24px, 2.2vw, 38px); letter-spacing: .12em; margin: 0 }
.album h3::before, .album h3::after { content: '✦'; color: var(--gold); font-size: .62em; margin: 0 1.2em; vertical-align: .15em }
.album h3.compact { position: absolute; top: 2.3vh; font-size: 20px }
.spread {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: min(1.8vw, 3vh);
  width: 100%;
  padding-block: 8vh;
}
.album .keepsake {
  --turn: -5deg;
  --from: 100%;
  padding: clamp(8px, 1vw, 17px);
  padding-bottom: 0;
  color: #162756;
  background: linear-gradient(130deg, #fffdf6, #fff3e1);
  box-shadow: 1px 3px 5px #08133245, 2px 14px 28px #010f3190;
  border-radius: 2px;
  transform: rotate(var(--turn));
  animation: unfold .52s cubic-bezier(.22,.72,.24,1) backwards;
  transition: transform .24s;
  cursor: zoom-in;
}
.keepsake:nth-child(2):not(:last-child) { --turn: 1deg; --from: 0%; margin-top: -4vh }
.keepsake:last-child { --turn: 5deg; --from: -100% }
.keepsake:only-child { --turn: -2deg; --from: 0% }
.album .keepsake:is(:hover, :focus-visible) { transform: rotate(0deg) scale(1.06); z-index: 1 }
.keepsake img, .keepsake :slotted(.painting) {
  display: block;
  height: min(38vh, 22vw, 410px);
  width: auto;
}
.keepsake img { max-width: 30vw; object-fit: contain }
/* 毕业照和三张横版证书同时展开时，按四张的总宽度预留旋转和悬停边距。 */
.spread:has(:nth-child(4)) .keepsake:nth-child(3) { --turn: -2deg; --from: -50% }
.spread:has(:nth-child(4)) .keepsake img,
.spread:has(:nth-child(4)) .keepsake :slotted(.painting) { height: min(34vh, 15.4vw, 380px) }
.keepsake span {
  display: block;
  padding-block: .85em;
  font: clamp(14px, 1.26vw, 22px)/1.3 KaiTi, STKaiti, var(--serif);
  white-space: nowrap;
}
.hint { font-size: 15px; letter-spacing: .14em; color: #ffefd4 }
.album :is(.close, .previous, .next, .back) {
  position: absolute;
  z-index: 1;
  min-width: 44px;
  line-height: 44px;
  font-size: 36px;
  border-radius: 50%;
}
.album :is(.close, .previous, .next, .back):hover { color: var(--gold) }
.close { top: 2vh; right: 2vw }
.album .back { top: 2vh; left: 3vw; font-size: 16px; border-radius: 0 }
.previous { left: 3vw }
.next { right: 3vw }
.viewer {
  width: 80vw;
  height: 80vh;
  overflow: auto;
  overscroll-behavior: contain;
  display: flex;
}
.album .sheet { margin: auto; cursor: zoom-in; flex: none }
.sheet img, .sheet :slotted(.painting) { display: block; max-width: 78vw; height: 77vh; object-fit: contain }
.expanded .sheet { cursor: zoom-out }
.expanded .sheet img, .expanded .sheet :slotted(.painting) { width: max(92vw, 148vh); max-width: none; height: auto }
.counter { position: absolute; bottom: 3vh; letter-spacing: .06em }
@keyframes unfold {
  from { opacity: 0; transform: translateX(var(--from)) translateY(24px) rotate(0deg) scale(.8) }
}
@media (prefers-reduced-motion: reduce) {
  .album .keepsake { animation: none; transition: none }
}
</style>
