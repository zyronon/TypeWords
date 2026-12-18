<script setup lang="ts">
import { BaseButton, Close } from '@/base'
import { watch } from 'vue'
import { APP_NAME, Host } from '@/core/config/env.ts'
import { isMobile } from '@/core/utils'

let showNotice = $ref(false)
let show = $ref(false)
let num = $ref(3)
let timer = -1
let mobile = $ref(isMobile())

const model = defineModel({ default: false })

function toggleNotice() {
  showNotice = true
  timer = setInterval(() => {
    num--
    if (num <= 0) close()
  }, 1000)
}

function close() {
  clearInterval(timer)
  show = false
  model.value = false
  localStorage.setItem('showConflictNotice', '1')
}

watch(
  model,
  n => {
    if (n && !localStorage.getItem('showConflictNotice')) {
      setTimeout(() => {
        show = true
      }, 300)
    }
  },
  { immediate: true }
)
</script>

<template>
  <transition name="right">
    <div class="CollectNotice card" :class="{ mobile }" v-if="show">
      <div class="notice">
        坚持练习，提高外语能力。将
        <span class="active font-bold">「{{ APP_NAME }}」</span>
        保存为书签，永不迷失！
      </div>
      <div class="collect">
        <div class="href-wrapper">
          <div class="round">
            <div class="text-base">{{ Host }}</div>
            <IconMdiStarOutline />
          </div>
          <div class="right">
            👈
            <IconMdiStar />
            点亮它!
          </div>
        </div>
      </div>
      <div class="text-base">
        Ctrl/Command + D 快速收藏
      </div>
      <BaseButton size="large" @click="toggleNotice" v-if="!showNotice">我已收藏</BaseButton>
      <div class="close-wrapper">
        <span v-show="showNotice"
          ><span class="active">{{ num }}s</span> 后自动关闭</span
        >
        <Close @click="close" title="关闭" />
      </div>
    </div>
  </transition>
</template>

<style scoped lang="scss">
.right-enter-active,
.right-leave-active {
  transition:
    opacity 0.3s ease,
    transform 0.3s ease;
}

.right-enter-from,
.right-leave-to {
  opacity: 0;
  transform: translateX(24px);
}

.CollectNotice {
  position: fixed;
  right: 20px;
  top: 20px;
  z-index: 80;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  width: min(360px, calc(100vw - 32px));
  padding: 20px 20px 16px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  background: var(--paper-raised);
  color: var(--ink);
  box-shadow: var(--shadow-dialog);
  font-size: 13.5px;
  line-height: 1.65;

  &.mobile {
    right: 12px;
    top: 68px;
    width: calc(100vw - 24px);
    padding: 16px;
  }

  .notice {
    padding-right: 20px;
    color: var(--ink-soft);
    font-family: var(--font-serif);
    font-size: 14px;
    line-height: 1.7;
  }

  .active {
    color: var(--green);
  }

  .collect {
    display: flex;
    flex-direction: column;
    align-items: flex-start;

    .href-wrapper {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12.5px;

      .round {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 7px 12px;
        border: 1px solid var(--hairline);
        border-radius: 999px;
        background: var(--paper);
        color: var(--ink);
      }

      .right {
        display: flex;
        align-items: center;
        gap: 4px;
        color: var(--amber);
        white-space: nowrap;
      }
    }
  }

  .close-wrapper {
    position: absolute;
    top: 12px;
    right: 12px;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--ink-faint);
    font-size: 11.5px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .right-enter-active,
  .right-leave-active {
    transition-duration: 0.01ms;
  }
}
</style>
