<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import ResumeEducation from './components/ResumeEducation.vue'
import ResumeExperience from './components/ResumeExperience.vue'
import ResumeProjects from './components/ResumeProjects.vue'
import SiteNavigation from './components/SiteNavigation.vue'
import './resume.css'

const sections = [
  { id: 'intro', label: '关于我' },
  { id: 'education', label: '教育与成长' },
  { id: 'projects', label: '项目作品' },
  { id: 'experience', label: '实习经历' },
  { id: 'strengths', label: '匹配优势' },
]
const active = ref(0)

// 只收录明确指定的文件；缺少 PDF 时不能把站点回退的 HTML 当成简历下载。
const pdfFiles = import.meta.glob<string>('./content/resume.pdf', {
  eager: true, query: '?url', import: 'default',
})
const resumePdf = pdfFiles['./content/resume.pdf']
const contactEmail = 'mailto:241607010011@hhu.edu.cn'
const brushStroke = ref<SVGGElement>()

function paintDownload() {
  const stroke = brushStroke.value
  if (!stroke || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  // 移出后让画笔自然收尾，快速重复移入也不会叠加或中途跳回起点。
  if (stroke.getAnimations().length) return
  // 旧版的补色方式已停用，避免笔尖离开后颜色继续变深。
  // 黑色遮罩先盖住整层颜料，再沿笔路从左端撤去，露出原来的蓝色笔触。
  // 笔尖先走约三笔，再用叠色填满早先的间隙，以便看清蜡笔折返。
  // 路径长度归一化后，偏移从 1 减到 0 正好画完一整笔，经过的区域直接显示原底图。
  stroke.animate([
    { strokeDashoffset: '1' },
    { strokeDashoffset: '0' },
  ], { duration: 2500 })
}

// Use section positions rather than intersection entry order so a long section
// remains selected until the next heading reaches the reading position.
function syncSection() {
  // 大屏上限制阅读线的位置，避免短章节点击定位后直接跳到下一节。
  const line = Math.min(260, Math.max(140, window.innerHeight * 0.32))
  let current = 0
  sections.forEach((section, index) => {
    const element = document.getElementById(section.id)
    if (element && element.getBoundingClientRect().top <= line) current = index
  })
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = sections.length - 1
  active.value = current
}

onMounted(() => {
  document.title = '许佳彤 · AI 产品经理简历 | 花间站台'
  document.querySelector('meta[name="description"]')?.setAttribute('content',
    '许佳彤的 AI 产品经理简历，介绍智能掌柜 Shopkeeper 的图文问答、问数的数据分析与魔法城堡的玩法设计，以及教育和实习经历。')
  // 旧书签也落在合并后的项目章节，不在浏览历史中多留一次跳转。
  if (location.hash === '#other-projects') history.replaceState(history.state, '', '#projects')
  // 页面组件按需加载，浏览器首次处理带锚点的网址时正文可能还没挂载。
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
  window.addEventListener('scroll', syncSection, { passive: true })
  window.addEventListener('resize', syncSection)
  syncSection()
})
onUnmounted(() => {
  window.removeEventListener('scroll', syncSection)
  window.removeEventListener('resize', syncSection)
})
</script>

<template>
  <div class="resume-page">
    <SiteNavigation active="resume" />

    <main class="letter">
      <section id="intro" class="letter-hero">
        <div class="letter-postage" aria-hidden="true">
          <img src="/textures/resume/stamp.webp" alt="" fetchpriority="high">
          <svg class="postage-stars" viewBox="0 0 56 42" fill="currentColor">
            <path d="M38 0Q39 15 53 16Q39 17 38 32Q37 17 23 16Q37 15 38 0M10 22Q11 31 20 32Q11 33 10 42Q9 33 0 32Q9 31 10 22"/>
          </svg>
          <svg class="postmark" viewBox="0 0 164 94" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round">
            <circle cx="45" cy="45" r="41" stroke-dasharray="20 2 15 1 4 2 9 1"/>
            <circle cx="45" cy="45" r="33" stroke-dasharray="8 2 14 1 5 1" stroke-width="1.25"/>
            <circle cx="45" cy="45" r="12"/>
            <path d="M56 37C81 29 61 44 45 50S10 58 33 44"/>
            <path v-for="n in 3" :key="n" :transform="`translate(0 ${n * 13})`"
                  d="M71 29C100 11 123 55 161 30"/>
          </svg>
        </div>
        <p class="hello">你好，我是</p>
        <h1>许佳彤<span>AI 产品经理</span></h1>
        <p class="hero-copy">河海大学计算机技术硕士在读，2027 届。<br>我想让 AI 听懂用户真正需要什么，帮他们解决实际问题。</p>
        <div class="hero-actions">
          <!-- 旧版分层遮罩的设计记录，以下四条仅适用于已停用的叠色方案。 -->
          <!-- 同一条往复笔路驱动深浅两道遮罩，外层留出浅蓝笔锋，内层完整露出纸面。 -->
          <!-- 用纸纹控制蜡笔着色，重叠时逐渐盖住白点。只作用于新画的线，不改变完成后的底图。 -->
          <!-- 白色短线先露出画笔经过的地方。各层共享同一偏移量，转弯时笔锋也不会脱节。 -->
          <!-- 末段跨过路径起点，保留已画过的区域，避免笔尖前进时重新露白。 -->
          <svg class="brush-mask" aria-hidden="true">
            <defs>
              <!-- 回转处略微横移，笔宽覆盖相邻两笔之间的空隙，起落笔都在按钮外。 -->
              <path id="brush-route" pathLength="1" d="
                M-20 52 L-3 4 Q17 -3 13 5
                L-3 51 Q-6 58 14 52
                L30 4 Q51 -2 47 5
                L32 53 Q30 59 49 51
                L65 3 Q84 -1 82 4
                L66 52 Q63 59 83 53
                L98 5 Q119 -3 115 4
                L100 52 Q97 60 117 51
                L132 4 Q153 -2 149 3
                L133 51 Q131 58 150 52
                L167 4 Q187 -3 183 5
                L168 52 Q165 60 185 53
                L200 5 Q220 -3 217 4
                L201 51 Q198 59 218 52
                L235 4 Q255 -3 252 5
                L235 52 Q232 59 255 51"/>
              <!-- 固定噪声只扰动笔锋，模拟刷毛不齐，避免文字和原始底图抖动。 -->
              <filter id="brush-grain" filterUnits="userSpaceOnUse" x="-16" y="-16" width="272" height="88">
                <!-- 只柔化遮罩。笔尖中心压实，边缘按纸纹疏密留下细小空隙。 -->
                <feGaussianBlur in="SourceGraphic" stdDeviation="4.4" result="tip"/>
                <feTurbulence type="fractalNoise" baseFrequency=".81 .51" numOctaves="3" seed="7"/>
                <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  3.2 1 0 0 -1.55" result="grain"/>
                <!-- 让笔道内部完全显色，纸纹只影响正在落笔的边缘。 -->
                <feComposite in="tip" in2="grain" operator="arithmetic" k1=".6" k2=".4"/>
                <feComponentTransfer>
                  <feFuncA type="linear" slope="2.9" intercept="-.15"/>
                </feComponentTransfer>
              </filter>
              <mask id="download-paint" maskContentUnits="objectBoundingBox">
                <!-- 将 240 × 56 的笔路映射到实际按钮，PDF 就绪后宽度变化也能完整覆盖。 -->
                <g ref="brushStroke" transform="scale(.004166667 .017857143)"
                   filter="url(#brush-grain)" stroke-dasharray="1 1" stroke-dashoffset="0">
                  <use href="#brush-route" stroke="white" stroke-width="19"/>
                </g>
              </mask>
            </defs>
          </svg>
          <component :is="resumePdf ? 'a' : 'button'" class="resume-download"
                     :href="resumePdf" :download="resumePdf ? '许佳彤-AI产品经理简历.pdf' : undefined"
                     :disabled="!resumePdf" @pointerenter="paintDownload" @focus="paintDownload">
            <!-- 让文字和底色沿同一笔锋切换，露出纸面的位置始终显示深色字。 -->
            <span v-for="layer in ['paper', 'paint']" :key="layer" :class="['download-label', layer]"
                  :aria-hidden="layer === 'paint'">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M3 16v4h18v-4"/></svg>
              下载简历 PDF
              <small v-if="!resumePdf">待上传</small>
            </span>
          </component>
          <a class="resume-mail" :href="contactEmail">
            <svg viewBox="0 0 26 20" aria-hidden="true"><rect x="1" y="1" width="24" height="18" rx="2"/><path d="m2 3 11 9L24 3"/></svg>
            <span>联系我</span>
          </a>
        </div>
      </section>

      <section id="education" class="letter-section">
        <svg class="star-rule" viewBox="0 0 1000 34" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 18C120 -5 343 44 483 16C350 39 123 -8 0 18M1000 18C880 -5 657 44 517 16C650 39 877 -8 1000 18M500 0Q501 15 516 17Q502 18 500 34Q498 18 484 17Q498 15 500 0"/>
        </svg>
        <h2>教育与成长</h2>
        <ResumeEducation />
      </section>

      <section id="projects" class="letter-section">
        <h2>项目作品</h2>
        <ResumeProjects />
      </section>

      <div class="letter-ending">
        <section id="experience" class="letter-section">
          <h2>实习经历</h2>
          <ResumeExperience />
        </section>

        <section id="strengths" class="letter-section">
          <h2>匹配优势</h2>
          <div class="strength-grid">
            <article><h3>理解用户与流程</h3><p>从使用场景出发梳理功能、边界和异常反馈，关注产品能否顺畅地解决问题。</p></article>
            <article><h3>理解 AI 能力边界</h3><p>具备 RAG、多轮对话和工具调用实践，关注检索质量、模型回答与可靠性。</p></article>
            <article><h3>用评测推动迭代</h3><p>把问题转化为可复现的测试场景，通过指标、案例复盘和验证持续优化。</p></article>
            <article><h3>连接产品与技术</h3><p>具备前端与 AI 应用开发经验，能够与研发讨论方案，推动产品落地。</p></article>
          </div>
        </section>

        <footer id="contact" class="contact-section">
          <h2>期待与你，在下一站相遇。</h2>
          <p>希望参与 AI 产品从需求探索、方案设计到评测迭代的旅程。</p>
          <div class="contact-links">
            <a :href="contactEmail">写一封邮件 ↗</a>
            <a href="https://github.com/yanxin181" target="_blank" rel="noopener noreferrer">GitHub ↗</a>
          </div>
          <div class="signature">许佳彤 <span>✦</span> 花间站台</div>
        </footer>
      </div>
    </main>

    <nav class="resume-nav" aria-label="简历章节导航" :style="{ '--section-count': sections.length }">
      <svg v-for="corner in ['start', 'end']" :key="corner" :class="['planet', corner]" viewBox="0 0 154 112" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
        <path d="M20 32Q-6 59 5 110Q-4 58 20 32M45 16L84 18M93 18Q128 18 153 11Q127 19 93 18" stroke-width=".9"/>
        <circle cx="30" cy="17" r="14"/>
        <path d="M42 9C70 -3 56 10 32 21S-11 37 16 20"/>
        <circle v-if="corner === 'start'" cx="88" cy="18" r="4"/>
        <path v-else fill="currentColor" stroke="none" d="M88 6Q89 17 98 18Q89 19 88 30Q87 19 78 18Q87 17 88 6"/>
      </svg>
      <span class="nav-marker" :style="{ '--active-index': active }" aria-hidden="true"></span>
      <a v-for="(section, index) in sections" :key="section.id"
         :href="`#${section.id}`" :aria-current="active === index ? 'location' : undefined">
        {{ section.label }}
      </a>
    </nav>
  </div>
</template>
