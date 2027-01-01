<script setup lang="ts">
import { siteLinks } from '../data/siteLinks'

defineProps<{ question: string }>()
</script>

<template>
  <section class="castle-intro" aria-labelledby="castle-question">
    <div class="cinema">
      <img src="/textures/resume/castle/intro.jpg" width="608" height="292"
           alt="公主手持法杖，独自面对比她高出数倍的恶龙。">
    </div>
    <div class="story">
      <div>
        <h4 id="castle-question">{{ question }}</h4>
        <p>恶龙来袭，城堡陷入危险。<br>面对来势汹汹的恶龙，公主举起法杖，大喊一声：</p>
        <blockquote>「这一次，就由我来守护这一切吧！」</blockquote>
      </div>
      <a class="play-game" :href="siteLinks.game" target="_blank" rel="noopener noreferrer">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 6H7C4 6 3 9 2 14C1 20 4 20 7 17L9 15H15L17 17C20 20 23 20 22 14C21 9 20 6 17 6H10Z"/>
          <path d="M6 11H10M8 9V13M15 12H15.2M18 10H18.2"/>
        </svg>
        立即试玩 <span aria-hidden="true">↗</span>
      </a>
    </div>
  </section>
</template>

<style scoped>
.castle-intro {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-evenly;
  gap: 1.45em;
  padding: 1.1em 2% .5em;
}
.cinema {
  position: relative;
  align-self: center;
  /* 先给誓词和试玩入口留足高度，再按原始画幅缩放，避免裁去左下角的公主。 */
  width: clamp(68%, calc((100cqh - 23em) * 2.08), 98%);
  padding: .42em;
  background: #fffdf7;
  border-radius: .8em;
  box-shadow: 0 2px 7px #56302228, 0 0 0 1px #b5814c25;
}
.cinema img { display: block; width: 100%; height: auto; border-radius: .45em }
.cinema::before, .cinema::after {
  content: '';
  position: absolute;
  width: 12%;
  height: 1.36em;
  background: #e7def5b8;
  z-index: 1;
  pointer-events: none;
  clip-path: polygon(0 0,100% 0,98% 32%,100% 64%,98% 100%,0 100%,2% 63%,0 40%,2% 17%);
}
.cinema::before { left: -3.5%; top: 3%; transform: rotate(-31deg) }
.cinema::after { right: -3.5%; top: 3%; transform: rotate(31deg) }
.story { display: flex; align-items: center; justify-content: space-between; gap: 1em; padding: 0 2% }
.story h4 { margin: 0 0 .45em; font-size: 1.42em; letter-spacing: .045em; line-height: 1.48 }
.story p { line-height: 1.8; letter-spacing: .025em }
blockquote {
  width: fit-content;
  margin: .44em 0 0 -.35em;
  color: #9c3046;
  font: bold 1.2em/1.55 KaiTi, STKaiti, var(--serif);
  letter-spacing: .04em;
  background: linear-gradient(transparent 75%, #ffd39677 75% 91%, transparent 91%);
}
.play-game {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  gap: .64em;
  padding: .8em 1.35em;
  min-height: 44px;
  border-radius: 3em;
  background: #9e344a;
  color: #fff9e6;
  box-shadow: 0 2px 0 #79233c, inset 0 0 0 3px #a73d52, inset 0 0 0 4px #fad4a488;
  font-weight: bold;
  letter-spacing: .06em;
  text-decoration: none;
}
.play-game svg { width: 1.45em; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round }
.play-game:hover { background: #86263c }
.play-game:focus-visible { outline: 2px dashed #a14918; outline-offset: 4px }
@container (width < 570px) {
  .story { flex-direction: column; align-items: start }
  .story h4 { font-size: 1.2em }
  .story blockquote { font-size: 1em }
  .play-game { align-self: center }
  .cinema { width: 100% }
}
</style>
