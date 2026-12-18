<script setup lang="ts">
import { useSettingStore } from '@/core/stores/setting.ts'

const props = withDefaults(
  defineProps<{
    isWrong: boolean
    isWait?: boolean
    isShake?: boolean
  }>(),
  {
    isWrong: false,
    isShake: false,
  }
)
const settingStore = useSettingStore()
const isMoveBottom = $computed(() => {
  return settingStore.dictation && !props.isWrong
})
</script>

<template>
  <span class="word-space wrong" v-if="isWrong"></span>
  <span v-bind="$attrs" v-else>
    <span
      class="word-space wait"
      :class="[isWait ? 'is-wait' : 'is-idle', isShake ? (isMoveBottom ? 'shakeBottom' : 'shake') : '', isMoveBottom && 'to-bottom']"
    ></span>
  </span>
</template>

<style scoped lang="scss">
.word-space {
  position: relative;
  display: inline-block;
  width: 0.55rem;
  height: 1.5rem;
  box-sizing: border-box;
  margin: 0 1px;
  vertical-align: baseline;

  &.wrong {
    border-bottom: 2px solid var(--red);
  }

  &.to-bottom {
    transform: translateY(0.3rem);
  }

  &.wait {
    border-bottom: 2px solid transparent;

    &::after,
    &::before {
      content: '';
      position: absolute;
      bottom: 0;
      width: 2px;
      height: 0.26rem;
      background: var(--green);
      border-radius: 1px;
    }

    &::before {
      left: 0;
    }

    &::after {
      right: 0;
    }

    &.is-idle {
      opacity: 0;
    }

    &.is-wait {
      opacity: 1;
      border-bottom-color: var(--green);
    }
  }
}

.shake,
.shakeBottom {
  border-bottom: 2px solid var(--red) !important;
  animation: space-shake 0.3s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;

  &::after,
  &::before {
    background: var(--red) !important;
  }
}

@keyframes space-shake {
  25% {
    transform: translateX(-1.5px);
  }
  75% {
    transform: translateX(1.5px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .shake,
  .shakeBottom {
    animation: none;
  }
}
</style>
