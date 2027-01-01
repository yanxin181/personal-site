<template>
  <section class="castle-case" aria-labelledby="castle-details">
    <h4 id="castle-details">藏在游戏里的小心思</h4>
    <section class="tornado">
      <h5><i>01</i>怪物也会被骗吗？</h5>
      <p>释放龙卷风时，公主头顶会出现一张贴纸。</p>
      <figure>
        <img src="/textures/resume/castle/comic.webp" width="1800" height="600"
             alt="公主眨眼举起法杖，蓝色小怪物头顶冒出问号，最后被卷进龙卷风。">
        <figcaption>
          <span>「站在这里会回血」</span>
          <span>怪物头顶冒出一个问号，<br>犹豫半秒，然后慢慢走进龙卷风。</span>
          <span>嗯……它还真信了。</span>
        </figcaption>
      </figure>
    </section>

    <section class="chance">
      <div>
        <h5><i>02</i>要不要赌一把，看看今天欧不欧？</h5>
        <p>升级时，除了选择心仪的强化卡，我还加入了<span>命运骰子</span>。掷出 <strong>4、5、6 点</strong>，就能额外获得一张卡牌。</p>
        <p>一边是已经看中的强化，一边是未知的双倍奖励。<br><strong>换作是你，会怎么选？</strong></p>
      </div>
      <img src="/textures/resume/castle/dice.jpg" width="544" height="306"
           alt="命运骰子掷出 5 点，同时获得散射星辉和精准暴击两张强化卡。">
    </section>

    <section class="power">
      <h5><i>03</i>能叠起来，就起飞了！</h5>
      <p>我很喜欢那种肉眼可见的成长感。</p>
      <p>于是，我让强化卡牌可以重复获取、自由叠加。<strong>连击</strong>增加攻击次数，<strong>散射</strong>增加弹道数量。</p>
      <div class="battle">
        <figure>
          <img src="/textures/resume/castle/early.jpg" width="608" height="342"
               alt="公主向靠近城堡的小怪物发射一枚魔法弹。">
          <figcaption>开局 · 单发攻击</figcaption>
        </figure>
        <figure>
          <img src="/textures/resume/castle/late.jpg" width="608" height="342"
               alt="强化后的公主向恶龙连续发射多排魔法弹。">
          <figcaption>强化后 · 火力全开</figcaption>
        </figure>
      </div>
      <p>从一开始的单发攻击，到后来的满屏魔法，同样是点击一下，体验却完全不同。</p>
    </section>
  </section>
</template>

<style scoped>
.castle-case {
  margin: 8px 0;
  padding: 1.8em 5% .25em;
  color: var(--ink);
  background: #fffefbdb;
  border: 1px solid #d4ac694f;
  border-radius: 12px;
  box-shadow: 0 2px 7px #6d4c2009, inset 0 0 0 1px #ffffffe8;
  font-size: clamp(14px, .94em, 15px);
  letter-spacing: .024em;
}
.castle-case h4 {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1em;
  margin: 0;
  font-size: 1.52em;
  line-height: 1.5;
  letter-spacing: .07em;
}
.castle-case h4::before, .castle-case h4::after {
  content: '';
  width: 2.5em;
  height: 1px;
  background: linear-gradient(to right, transparent, #c69854);
}
.castle-case h4::after { transform: rotate(180deg) }
.castle-case section { padding-block: 1.85em }
.castle-case section + section { border-top: 1px solid #deb98652 }
.castle-case h5 { margin: 0 0 .4em; font-size: 1.25em; letter-spacing: .03em; line-height: 1.5 }
.castle-case h5 i { color: #a85f0b; font-family: Georgia, serif; margin-right: .7em }
.castle-case p { color: #2b3a58; -webkit-text-stroke: 0; line-height: 1.8; text-wrap: pretty }
.castle-case strong { color: var(--accent) }
img { display: block; width: 100%; height: auto; border-radius: .5em }
figure { margin: 0; min-width: 0 }
figcaption {
  margin-top: .5em;
  text-align: center;
  font: 1.07em/1.6 KaiTi, STKaiti, var(--serif);
}
.tornado figure { margin: 1.2em auto 0 }
.tornado img { mix-blend-mode: multiply }
.tornado figcaption {
  display: grid;
  grid-template-columns: 30% 40% 30%;
  align-items: center;
}
figcaption span:nth-child(2) { font-size: .94em; text-wrap: balance }
figcaption span:last-child { color: var(--accent); font-weight: bold }
.chance {
  display: grid;
  grid-template-columns: 46% 50%;
  align-items: center;
  gap: 4%;
}
.chance > div { grid-area: 1 / 2 }
.chance span, .chance strong { white-space: nowrap }
.chance p + p { margin-top: .45em }
.chance img, .battle img { box-shadow: 0 1px 3px #64422730 }
.battle {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3%;
  margin: 1.15em 0 1em;
}
.battle figcaption { font-size: 1em; color: #344875 }
@container (width < 650px) {
  .castle-case h4 { gap: .4em; font-size: 1.3em }
  .castle-case h4::before, .castle-case h4::after { width: 1.3em }
  .chance { display: flex; flex-direction: column; gap: 1em }
  .chance > div { width: 100% }
  .castle-case h5 { font-size: 1.13em }
  figcaption { font-size: .9em; text-wrap: balance }
}
@container (width < 470px) {
  .tornado figcaption { display: block; line-height: 1.8 }
  figcaption span { display: block }
}
</style>
