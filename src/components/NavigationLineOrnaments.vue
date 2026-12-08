<template>
  <span class="navigation-line-ornament navigation-line-ornament-upper" aria-hidden="true">
    <svg viewBox="0 0 60 44" fill="none">
      <path class="twig" d="M7 36C6 26 9 20 15 15C25 13 38 15 53 10" />
      <g transform="translate(15 15) scale(.78)">
        <g v-for="angle in [0, 72, 144, 216, 288]" :key="angle" :transform="`rotate(${angle})`">
          <path class="petal" d="M0 1C-2-.5-5-4-4-7C-3.5-9-1.5-9.5 0-7.8C1.5-9.5 3.8-9 4-7C5-4 2-.5 0 1Z" />
        </g>
        <path class="gold" d="M0 0L-.3-3.5M0 0L3 1M0 0L-2 2.7" />
        <circle class="pollen" r="1.1" />
      </g>
      <path class="loose-petal" d="M40 25C38 21 42 18 46 19C46 23 43 26 40 25Z" />
    </svg>
  </span>
  <span class="navigation-line-ornament navigation-line-ornament-lower" aria-hidden="true">
    <svg viewBox="0 0 148 44" fill="none">
      <path class="twig" d="M18 36C47 38 75 38 99 33M106 31Q117 29 126 24" />
      <path class="loose-petal" d="M81 29C80 24 85 22 89 23C89 27 85 31 81 29Z" />
      <g transform="translate(126 25) rotate(15) scale(.72)">
        <g v-for="angle in [0, 72, 144, 216, 288]" :key="angle" :transform="`rotate(${angle})`">
          <path class="petal" d="M0 1C-2-.5-5-4-4-7C-3.5-9-1.5-9.5 0-7.8C1.5-9.5 3.8-9 4-7C5-4 2-.5 0 1Z" />
        </g>
        <circle class="pollen" r="1.2" />
      </g>
    </svg>
  </span>
</template>

<style scoped>
/* Small cream outlines belong to the interface layer. Broken, curved stems
   suggest floral corners without drawing a continuous frame around the links. */
.navigation-line-ornament{position:absolute;display:block;pointer-events:none;user-select:none;z-index:-1}
.navigation-line-ornament svg{display:block;width:100%;height:100%;overflow:visible;stroke-linecap:round;stroke-linejoin:round}
.navigation-line-ornament-upper{left:0;top:1px;width:56px;height:41px}
.navigation-line-ornament-lower{right:-2px;bottom:-2px;width:148px;height:44px}
.petal{stroke:#eadfdb;stroke-width:1;stroke-opacity:.8}
.twig{stroke:#e4d9ce;stroke-width:.85;stroke-opacity:.43}
.loose-petal{stroke:#eadfdb;stroke-width:.8;stroke-opacity:.57}
.gold{stroke:#e0ca91;stroke-width:.65;stroke-opacity:.85}
.pollen{fill:#e0ca91;fill-opacity:.85;stroke:none}
@media(max-width:760px){.navigation-line-ornament-upper{width:46px;height:34px;top:3px}.navigation-line-ornament-lower{width:126px;height:37px;right:0;bottom:-1px}}
</style>
