<script setup lang="ts">
// 只用虚构的小样说明操作结果，不带入公司界面、客户资料或真实业务单据。
const invoices = [
  { title: 'OCR 识别结果', amount: '168.00' },
  { title: '人工修正后', amount: '186.00' },
]
</script>

<template>
  <figure class="note-sketch" data-case="ocr">
    <svg class="wireframe" viewBox="0 0 432 126" role="img"
         aria-label="发票纠错示例，金额从 168 元修正为 186 元，受票方保持不变">
      <g v-for="(bill, i) in invoices" :key="bill.title"
         :transform="i ? 'translate(244 8) rotate(-1 90 56)' : 'translate(3 6) rotate(1 90 56)'">
        <path class="pane" d="M8 1Q90 -1 177 1Q185 1 184 10L185 103Q185 111 177 112L9 111Q0 111 1 103L0 9Q0 0 8 1Z"/>
        <path class="divider" d="M2 35Q91 34 183 35M10 72Q86 71 175 72"/>
        <text x="12" y="24" class="window-title">{{ bill.title }}</text>
        <text x="12" y="60">受票方</text>
        <text x="173" y="60" text-anchor="end">星光商店</text>
        <text x="12" y="97">金额</text>
        <text x="173" y="97" text-anchor="end">¥ {{ bill.amount }}</text>
        <path v-if="!i" class="pencil" d="M153 21l13-13 5 5-13 13-7 2zM164 10l4 4"/>
        <g v-else>
          <path class="check" d="M151 18l6 6 13-14"/>
          <path class="ring" d="M155 78C123 74 80 81 86 95S177 113 179 94Q181 79 142 78"/>
        </g>
      </g>
      <path class="arrow" d="M197 65Q215 55 235 65M226 54L235 65 222 69"/>
      <path class="spark" d="M213 17Q214 29 224 29Q214 30 213 41Q212 30 202 29Q212 29 213 17Z"/>
    </svg>
    <figcaption>只修改金额，保存后生效</figcaption>
  </figure>
</template>

<style scoped>
.note-sketch {
  position: relative;
  color: #173163;
  margin: 0 0 0 7%;
  align-self: center;
  padding: 1.1em 3% .6em;
  background: linear-gradient(93deg, #fffef500 80%, #f5e3c34a),
    linear-gradient(#6884b213 1px, transparent 1px) 0 0 / 1.35em 1.35em,
    linear-gradient(90deg, #6884b213 1px, transparent 1px) 0 0 / 1.35em 1.35em, #fffdf2;
  box-shadow: 0 1px 2px #633e142e, 4px 7px 18px #673c1726;
  transform: rotate(1.2deg);
}
.note-sketch::before {
  content: '';
  position: absolute;
  top: -.74em;
  width: 34%;
  height: 1.45em;
  left: 32%;
  transform: rotate(-6deg);
  background: repeating-linear-gradient(45deg, #959dc493 0 5px, #afb8e695 5px 10px);
  clip-path: polygon(0 0, 100% 1%, 98% 24%, 100% 48%, 98% 70%, 100% 100%, 0 98%, 2% 78%, 0 50%, 2% 28%);
}
figcaption { color: #974519; text-align: center; font: 1em/1.45 KaiTi, STKaiti, var(--serif); letter-spacing: .06em }
.wireframe { width: 100%; display: block; fill: currentColor; stroke-linejoin: round; stroke-linecap: round }
text { font: 18px KaiTi, STKaiti, var(--serif) }
.window-title { font-weight: bold }
path { fill: none; stroke: currentColor; stroke-width: 1.8 }
.pane { fill: #fffef8ce }
.divider { stroke: #7988a5; stroke-width: 1; stroke-dasharray: 4 3 }
.pencil { stroke: #566ea0 }
.check { stroke: #477965; stroke-width: 2.6 }
.ring { stroke: #cc6148; stroke-width: 2 }
.arrow { stroke: #b36528 }
.spark { fill: #dba441; stroke: none }
</style>
