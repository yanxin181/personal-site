<script setup lang="ts">
import { computed } from 'vue'

// 只用虚构的小样说明操作结果，不带入公司界面、客户资料或真实业务单据。
const sketches = {
  ocr: {
    title: '发票识别', icon: 'M5 5H24L33 14V35H5ZM24 5V14H33M11 15h7M11 21h16M11 27h12',
    from: ['OCR 识别结果', '受票方', '星光商店', '发票金额', '¥ 168.00'],
    tip: '只改金额，保存后生效',
    to: ['已保存', '受票方', '星光商店', '发票金额', '¥ 186.00'],
  },
  export: {
    title: '跨页导出', icon: 'M4 30v5h30v-5M19 4v22M10 17l9 9 9-9M4 23v4M34 23v4',
    from: ['跨页勾选', '第 1 页', '5 条', '第 2 页', '3 条'],
    tip: '取消或失败，保留勾选',
    to: ['导出失败', '已选记录', '8 条', '下一步', '重新导出'],
  },
  reminder: {
    title: '审批提醒', icon: 'M7 24V17a12 12 0 0 1 24 0v7l4 5H3zM15 33q4 6 8 0M19 2v3M28 4l5 4',
    from: ['待审批', '发票申请', '等待处理', '通知对象', '审批人'],
    tip: '审批结束，通知对象变了',
    to: ['审批结果', '发票申请', '已通过', '通知对象', '提交人'],
  },
  invoice: {
    title: '批量审核', icon: 'M4 4h25v26H4ZM10 34h24V10M9 17l5 5 10-11',
    from: ['已选 2 张发票', '发票 A', '已通过', '发票 B', '待审核'],
    tip: '同一次勾选，两种操作',
    to: ['处理范围', '导出', 'A 和 B', '批量审核', '仅 B'],
  },
  store: {
    title: '搜索门店', icon: 'M5 16v18h28V16M3 12l4-8h24l4 8q0 9-8 3-4 7-8 0-4 7-8 0-8 6-8-3ZM12 34V23h9v11M24 23h5v4h-5',
    from: ['调整前', '刚点搜索', '暂无门店', '收到结果', '找到 2 家'],
    tip: '查完再判断有没有门店',
    to: ['调整后', '刚点搜索', '搜索中…', '收到结果', '找到 2 家'],
  },
  checkout: {
    title: '确认订单', icon: 'M2 5h5l5 21h19l5-15H9M14 31a2.3 2.3 0 1 0 .1 0M29 31a2.3 2.3 0 1 0 .1 0M15 16h14M16 21h12',
    from: ['门店购物车', '燕麦拿铁', '× 1', '奶油可颂', '× 1'],
    tip: '先刷新购物车，再匹配券',
    to: ['确认订单', '当前门店', '共 2 件', '优惠券', '暂无优惠券'],
  },
} as const
const props = defineProps<{ topic: keyof typeof sketches; number: number; total: number }>()
const sketch = computed(() => sketches[props.topic])
</script>

<template>
  <figure class="note-sketch" :data-case="topic" aria-live="polite" aria-atomic="true">
    <figcaption>交互手记 <span>{{ String(number).padStart(2, '0') }} / {{ String(total).padStart(2, '0') }}</span></figcaption>
    <svg :key="topic" class="wireframe" viewBox="0 0 306 346" role="img" :aria-label="sketch.title + '示意图，' + sketch.tip">
      <g v-for="(panel, step) in [sketch.from, sketch.to]" :key="step"
         :transform="step ? 'translate(41 212) rotate(-1 108 58)' : 'translate(7 9) rotate(1 108 58)'">
        <path class="pane" d="M9 1Q126 -1 233 1Q248 1 247 12L248 109Q247 118 238 118L11 119Q0 118 1 109L0 11Q0 0 9 1Z"/>
        <path class="divider" d="M2 37Q120 36 246 37M13 76Q126 75 234 76"/>
        <text x="15" y="25" class="window-title">{{ panel[0] }}</text>
        <g v-if="step === 0" transform="translate(206 4) scale(.74)" class="icon">
          <path :d="sketch.icon" />
        </g>
        <path v-else class="controls" d="M205 18h1m10 0h1m10 0h1"/>
        <text x="15" y="62">{{ panel[1] }}</text>
        <text x="230" y="62" text-anchor="end">{{ panel[2] }}</text>
        <text x="15" y="103">{{ panel[3] }}</text>
        <text :x="!step && topic === 'ocr' ? 203 : 230" y="103" text-anchor="end"
              :class="{ muted: step && topic === 'checkout' }">{{ panel[4] }}</text>
        <path v-if="!step && topic === 'ocr'" class="pencil" d="M213 100l13-13 5 5-13 13-7 2zM224 90l4 4"/>
        <path v-if="step" class="ring" pathLength="1"
              :d="topic === 'store' ? 'M223 47C190 37 146 48 153 61S249 78 238 55Q235 46 208 45'
                       : 'M223 86C189 76 129 87 138 102S245 119 238 94Q234 85 210 84'"/>
      </g>
      <path class="arrow" d="M94 136Q31 145 29 194Q30 223 20 216Q14 209 49 199M38 194L50 199 43 209"/>
      <text class="annotation" x="62" y="178" transform="rotate(-3 62 178)">{{ sketch.tip }}</text>
      <path class="spark" d="M278 102q0 16 15 17-15 1-15 17-1-16-14-17 13-1 14-17ZM265 126q0 8 7 8-7 0-7 8-1-8-7-8 6 0 7-8Z"/>
    </svg>
  </figure>
</template>

<style scoped>
.note-sketch {
  position: relative;
  color: #173163;
  margin: 0;
  padding: 1.75em 5.8% 1.15em;
  background: linear-gradient(93deg, #fffef500 80%, #f5e3c34a),
    linear-gradient(#6884b213 1px, transparent 1px) 0 0 / 1.35em 1.35em,
    linear-gradient(90deg, #6884b213 1px, transparent 1px) 0 0 / 1.35em 1.35em, #fffdf2;
  box-shadow: 0 1px 2px #633e142e, 4px 7px 18px #673c1726;
  transform: rotate(1.9deg);
}
.note-sketch::before {
  content: '';
  position: absolute;
  top: -.74em;
  width: 34%;
  height: 1.85em;
  left: 32%;
  transform: rotate(-6deg);
  background: repeating-linear-gradient(45deg, #959dc493 0 5px, #afb8e695 5px 10px);
  clip-path: polygon(0 0, 100% 1%, 98% 24%, 100% 48%, 98% 70%, 100% 100%, 0 98%, 2% 78%, 0 50%, 2% 28%);
}
figcaption { display: flex; align-items: baseline; justify-content: space-between; margin: 0 2% .45em; letter-spacing: .09em; font-weight: 700; font-size: 1.24em }
figcaption span { font: italic .85em Georgia, serif; color: #97611d; letter-spacing: .05em }
.wireframe { width: 100%; display: block; fill: currentColor; stroke-linejoin: round; stroke-linecap: round; animation: appear .22s ease-out }
text { font: 16px KaiTi, STKaiti, var(--serif) }
.pane, .divider, .pencil, .arrow, .icon, .ring, .controls { fill: none; stroke: currentColor; stroke-width: 1.65 }
.pane { fill: #fffef8ce }
.divider { stroke: #7988a5; stroke-width: 1; stroke-dasharray: 4 3 }
.window-title { font-weight: bold; font-size: 17px }
.controls { stroke-width: 4px; color: #6a81a6 }
.icon, .pencil { stroke-width: 2.2; color: #566ea0 }
.ring { stroke: #cc6148; stroke-width: 2; stroke-dasharray: 1; animation: circle .4s .12s ease-out backwards }
.muted { fill: #6b6e79 }
.annotation { font-size: 18px; fill: #9a481d }
.arrow { color: #b36528 }
.spark { fill: #dba441 }
@keyframes circle { from { stroke-dashoffset: 1 } }
@keyframes appear { from { opacity: .32; transform: translateY(3px) } }
@media (prefers-reduced-motion: reduce) {
  .wireframe, .ring { animation: none }
}
</style>
