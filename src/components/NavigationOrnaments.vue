<template>
  <span class="navigation-ornament navigation-ornament-upper" aria-hidden="true">
    <img src="/textures/navigation-sakura-upper.png" alt="" width="1536" height="1024" draggable="false" decoding="async" />
  </span>
  <span class="navigation-ornament navigation-ornament-lower" aria-hidden="true">
    <img src="/textures/navigation-sakura-lower.png" alt="" width="2172" height="724" draggable="false" decoding="async" />
  </span>
</template>

<style scoped>
/* Fit the original transparent PNGs by their painted bounds. CSS clips only
   empty margins; the watercolor pixels and alpha remain unmodified. */
.navigation-ornament{position:absolute;display:block;overflow:hidden;pointer-events:none;user-select:none;z-index:-1}
.navigation-ornament img{position:absolute;display:block;height:auto;max-width:none}
.navigation-ornament-upper{left:-8px;top:-6px;width:96px;aspect-ratio:835/622}
.navigation-ornament-upper img{width:183.9521%;left:-13.4132%;top:-21.865%}
/* Keep the long corner at its natural proportions as the navigation grows.
   The two corners stay independently anchored instead of stretching flowers. */
.navigation-ornament-lower{right:-6px;bottom:-4px;width:min(414px,calc(100% - 16px));aspect-ratio:1919/464}
.navigation-ornament-lower img{width:113.184%;left:-10.5263%;top:-34.6983%}
@media(max-width:760px){.navigation-ornament-upper{left:-4px;top:-5px;width:76px}.navigation-ornament-lower{right:-3px;bottom:-2px}}
</style>
