<script setup lang="ts">
import { nextTick, ref } from 'vue'
import WorkSketch from './WorkSketch.vue'

// 问题和处理方式一直留在信纸上。草图只补充操作示例，快速浏览时也能读完六段经历。
const notes = [
  {
    id: 'ocr', question: '发票 OCR 识别错了，怎么改？',
    answer: '关联申请单时，用户可单独修正受票方、金额、日期或发票号码。保存成功后才更新原值，查看详情时只读。',
  },
  {
    id: 'export', question: '导出失败，要重新勾选好几页吗？',
    answer: '我提出只在导出成功后清空勾选，取消或失败时保留，方便重试。与产品经理确认后，我在 9+ 个 CRM 列表中实现了这一规则。',
  },
  {
    id: 'reminder', question: '审批提醒应该发给谁？',
    answer: '待审批消息只展示给有权限的审批人。审批结束后，即使提交人没有审批权限，也能收到通过或驳回的通知。',
  },
  {
    id: 'invoice', question: '已审核的发票，为什么选不了？',
    answer: '将勾选和审核条件分开。不同状态的发票可一起选中导出，批量审核时只处理其中待审核的记录。',
  },
  {
    id: 'store', question: '还在搜索，怎么就显示没有门店了？',
    answer: '我把点餐小程序的门店搜索分成三种状态。请求期间显示“搜索中”，返回后再显示门店列表或“暂无门店”。',
  },
  {
    id: 'checkout', question: '结算时，怎么确认哪些券能用？',
    answer: '结算时重新获取当前门店的购物车，再匹配优惠券。没有可用券时保留入口，显示“暂无优惠券”，不再弹出空列表。',
  },
] as const

const selected = ref(0)
const singleColumn = matchMedia('(max-width: 720px)')

async function pickNote(index: number, event: Event) {
  const entry = event.currentTarget as HTMLButtonElement
  selected.value = index
  if (!singleColumn.matches) return
  // 单列中草图从上一个问题下方移走后，当前问题可能被顶栏遮住。先等新布局生效。
  await nextTick()
  entry.scrollIntoView({ block: 'start', behavior: 'instant' })
}
</script>

<template>
  <header class="work-pass">
    <img src="/textures/resume/intern-desk.webp" alt="" width="480" height="291">
    <div>
      <h3>江苏企好服企业服务有限公司</h3>
      <p>前端开发实习工程师 <span>· CRM 与点餐小程序</span></p>
    </div>
    <time>2026.04 — 2026.07</time>
    <svg aria-hidden="true" class="clip" viewBox="0 0 24 54" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
      <path d="M22 23V12a10 10 0 0 0-20 0v31a7 7 0 0 0 14 0V17a4 4 0 0 0-8 0v22"/>
    </svg>
  </header>
  <div class="work-notes">
    <div class="note-list">
      <button v-for="(note, i) in notes" :key="note.id" type="button" class="note-entry"
              :aria-pressed="selected === i" aria-controls="work-sketch"
              @pointerenter="event => { if (!singleColumn.matches && event.pointerType === 'mouse') selected = i }"
              @focus="pickNote(i, $event)" @click="pickNote(i, $event)">
        <span class="folio" aria-hidden="true">0{{ i + 1 }}</span>
        <span>
          <strong>{{ note.question }}</strong>
          <span class="answer">{{ note.answer }}</span>
        </span>
      </button>
    </div>
    <div class="sketch-column" :style="{ '--after-entry': selected + 2 }">
      <WorkSketch id="work-sketch" :topic="notes[selected].id" :number="selected + 1" :total="notes.length" />
      <span class="hint">悬停或点击问题，查看交互草图</span>
    </div>
  </div>
</template>

<style scoped>
.work-pass {
  display: flex;
  align-items: center;
  position: relative;
  isolation: isolate;
  padding: .65em 2em .65em 1.2em;
  gap: 1.65em;
  margin: 1.8em 0 2.1em;
}
/* 工牌底纸轻微倾斜，公司、岗位和日期仍然水平排版。 */
.work-pass::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(110deg, #e7e7ffae, #fffaf0ed 44%, #fff5e0ad);
  box-shadow: 0 2px 3px #6e452020, 2px 6px 12px #72411812;
  border: 1px solid #c79c585c;
  border-radius: .55em;
  transform: rotate(-.65deg);
}
.clip {
  position: absolute;
  width: 1.4em;
  color: #bc802e;
  right: 2.5em;
  top: -.95em;
  transform: rotate(14deg);
  filter: drop-shadow(1px 1px 1px #87511345);
}
.work-pass img { width: 18%; height: auto; transform: rotate(-3deg) }
.work-pass h3 { font-size: 1.46em; letter-spacing: .04em; margin: 0 0 .3em }
.work-pass p { font-size: 1.1em; letter-spacing: .06em }
.work-pass p span { color: #685340; margin-left: .25em }
.work-pass time {
  font: italic 1.15em Georgia, serif;
  border-left: 1px dashed #b2844799;
  margin: 0 0 0 auto;
  padding: 1em 0 1em 1.55em;
  white-space: nowrap;
}
.work-notes { display: grid; grid-template-columns: 57% 39%; gap: 4%; align-items: start }
.note-entry {
  display: grid;
  grid-template-columns: 2.8em 1fr;
  width: 100%;
  color: inherit;
  text-align: left;
  padding: .94em 0;
  border: none;
  font: inherit;
  background: transparent;
  scroll-margin-block: calc(var(--bar) + 14px) 65px;
}
.note-entry:first-child { padding-top: 0 }
.note-entry + .note-entry { border-top: 1px dashed #b889495b }
.note-entry:focus-visible { outline: 1px dashed #a2651a; outline-offset: .22em }
.note-entry strong {
  position: relative;
  isolation: isolate;
  font-size: 1.25em;
  line-height: 1.55;
  letter-spacing: .025em;
}
.note-entry strong::before {
  content: '';
  position: absolute;
  inset: 53% -.28em -12%;
  background: #f3b24378;
  mask: url('/textures/resume/brush.webp') center / 100% 145%;
  transform: scaleX(0) rotate(-1deg);
  transform-origin: left;
  transition: transform .25s ease;
  z-index: -1;
}
.note-entry[aria-pressed="true"] strong::before { transform: scaleX(1) rotate(-1deg) }
.answer { display: block; line-height: 1.75; font-size: 1.055em; margin-top: .28em; color: #243353; text-wrap: pretty }
.folio { position: relative; font: italic 1.25em/1.55 Georgia, serif; color: #965919 }
.note-entry[aria-pressed="true"] .folio::before {
  content: '✦';
  position: absolute;
  left: -1.45em;
  top: .14em;
  font: .93em Georgia, serif;
  color: #c78313;
}
/* 读到下面几条时示意图仍在视口内，滚出实习区后自然随正文离开。 */
.sketch-column { position: sticky; top: calc(var(--bar) + 2.5em); margin-top: 1em; min-width: 0 }
.hint { display: block; text-align: center; margin: 2em 0 0; color: #885522; font-size: .94em; letter-spacing: .045em }
@media (max-width: 1120px) {
  .work-pass { gap: .9em; padding-inline: 1em }
  .work-pass time { padding-left: 1em; font-size: 1.05em }
  .work-pass h3 { font-size: 1.3em }
}
@media (max-width: 720px) {
  .work-pass { display: grid; grid-template-columns: 21% auto; row-gap: .15em }
  .work-pass img { width: 100%; grid-row: span 2 }
  .work-pass h3 { font-size: 1.12em; margin: 0 }
  .work-pass p, .work-pass time { font-size: .96em }
  .work-pass time { padding: 0; margin: 0; border: 0 }
  .clip { right: .75em; width: .98em }
  .work-pass p span { display: none }
  /* 单列时把草图紧跟在选中的问题后，点击上方问题也能就地阅读。 */
  .work-notes { grid-template-columns: 100%; gap: 0 }
  .note-list { display: contents }
  .note-entry { grid-template-columns: 2.25em 1fr }
  .note-entry strong { font-size: 1.13em }
  .note-entry[aria-pressed="true"] .folio::before { left: -1em }
  .sketch-column { grid-row: var(--after-entry); position: static; margin: 1.3em auto 2em; width: min(95%, 325px) }
  .hint { display: none }
}
@media (prefers-reduced-motion: reduce) {
  .note-entry strong::before { transition: none }
}
</style>
