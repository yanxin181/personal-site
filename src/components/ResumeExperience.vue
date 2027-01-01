<script setup lang="ts">
import WorkSketch from './WorkSketch.vue'

// 问题和处理方式一直留在信纸上。草图只补充操作示例，快速浏览时也能读完六段经历。
const notes = [
  {
    id: 'todo', title: '搭建统一待办中心',
    answer: '针对业务人员需要在多个模块间反复查找待处理任务的问题，将客户、订单、回款、发票、提成等 **8 类待办任务**聚合至统一工作台，支持集中查看与处理，降低任务查找成本。',
  },
  {
    id: 'ocr', title: '完善发票 OCR 纠错流程',
    answer: '关联申请单时，用户可以逐项修改识别有误的受票方、金额、开票日期或发票号码。修改保存成功后才替换原值，查看详情时只读。',
  },
  {
    id: 'export', title: '完善批量操作与数据导出机制',
    answer: '针对业务人员批量处理数据的需求，支持跨页勾选、批量审核与导出。未勾选时导出符合当前筛选条件的全部数据，勾选后仅导出选中项。主动补充导出取消及失败时保留勾选的交互规则，与产品经理确认后落地至 **9+ 个业务列表**。',
  },
  {
    id: 'checkout', title: '优化订单结算体验',
    answer: '针对用户进入确认订单页时出现白屏、商品信息滞后的问题，增加加载反馈，待数据就绪后统一展示页面。同时将完整商品信息传递调整为仅传递门店标识，由结算页重新获取最新购物车数据，降低订单信息不一致的风险。',
  },
  {
    id: 'reminder', title: '完善角色权限与消息通知策略',
    answer: '根据不同角色的业务需求，区分待审批提醒与审批结果通知。待审批消息仅对具备审批权限的人员展示，审批通过或驳回后及时向申请人反馈结果，减少无关消息干扰。',
  },
  {
    id: 'coupon', title: '优化优惠券选择与使用体验',
    answer: '梳理优惠券选择、切换及取消的交互逻辑，支持单选切换、再次点击取消使用。无可用优惠券时保留入口并明确提示，避免用户进入空列表。',
  },
] as const

// 以下是旧版切换草图时的定位说明。现在示例固定在 OCR 条目内，无需脚本滚动。
// 单列中草图从上一个问题下方移走后，当前问题可能被顶栏遮住。先等新布局生效。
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
  <ol class="work-notes">
    <li v-for="(note, i) in notes" :key="note.id" class="note-entry" :class="{ 'with-example': note.id === 'ocr' }">
      <span class="folio" aria-hidden="true">{{ String(i + 1).padStart(2, '0') }}｜</span>
      <div class="note-copy">
        <h4>{{ note.title }}</h4>
        <!-- 保留原稿的 **加粗** 标记，只把成对标记内的文字渲染为强调。 -->
        <p>
          <template v-for="(part, index) in note.answer.split('**')" :key="index">
            <strong v-if="index % 2">{{ part }}</strong>
            <template v-else>{{ part }}</template>
          </template>
        </p>
      </div>
      <WorkSketch v-if="note.id === 'ocr'" />
    </li>
  </ol>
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
.note-entry {
  display: grid;
  grid-template-columns: 2.8em minmax(0, 1fr);
  padding: 1.05em 0;
}
.note-entry:first-child { padding-top: 0 }
.note-entry + .note-entry { border-top: 1px dashed #b889495b }
.note-entry.with-example {
  grid-template-columns: 2.8em minmax(0, 1fr) 48%;
  padding-block: 1.85em 1.45em;
}
.note-copy h4 { font-size: 1.25em; line-height: 1.55; letter-spacing: .025em }
.note-copy p { line-height: 1.75; font-size: 1.055em; text-wrap: pretty }
.folio { font: italic 1.25em/1.55 Georgia, serif; color: #965919 }

/* 旧版浮动手记的布局说明，现已改为随 OCR 正文排版。 */
/* 读到下面几条时示意图仍在视口内，滚出实习区后自然随正文离开。 */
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
  .note-entry, .note-entry.with-example { grid-template-columns: 2.25em minmax(0, 1fr); padding-block: 1em }
  .note-copy h4 { font-size: 1.13em }
  .note-sketch { grid-column: 1 / -1; justify-self: center; width: min(96%, 380px); margin: 1.5em 0 .5em }
}
</style>
