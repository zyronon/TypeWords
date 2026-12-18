<script setup lang="ts">
import { BaseButton, BaseIcon, Toast } from '@/base'

// 小程序二维码推广
const LS_KEY_MINI_QR_DATE = 'tw_mini_qr_last_date'
const LS_KEY_MINI_QR_NEVER = 'tw_mini_qr_never_show'
let showMiniQr = $ref(false)
let miniQrAutoTimer: ReturnType<typeof setTimeout> | null = null

function getToday() {
  return new Date().toISOString().slice(0, 10)
}

function isNeverShowMiniQr() {
  return localStorage.getItem(LS_KEY_MINI_QR_NEVER) === '1'
}
function shouldAutoShowMiniQr() {
  if (isNeverShowMiniQr()) return false
  const lastDate = localStorage.getItem(LS_KEY_MINI_QR_DATE)
  if (lastDate === getToday()) return false
  return true
}

function neverShowMiniQr() {
  showMiniQr = false
  if (miniQrAutoTimer) {
    clearTimeout(miniQrAutoTimer)
    miniQrAutoTimer = null
  }
  localStorage.setItem(LS_KEY_MINI_QR_NEVER, '1')
  Toast.success('关闭成功')
}

function handleMiniIconEnter() {
  showMiniQr = true
  if (miniQrAutoTimer) {
    clearTimeout(miniQrAutoTimer)
    miniQrAutoTimer = null
  }
}

function handleMiniIconLeave() {
  showMiniQr = false
}

onMounted(() => {
  if (shouldAutoShowMiniQr()) {
    setTimeout(() => {
      localStorage.setItem(LS_KEY_MINI_QR_DATE, getToday())
      showMiniQr = true
      miniQrAutoTimer = setTimeout(handleMiniIconLeave, 5000)
    }, 1000)
  }
})
</script>

<template>
  <div class="mini-program" @mouseenter="handleMiniIconEnter" @mouseleave="handleMiniIconLeave">
    <div class="mini-pop-wrap" :class="{ 'is-open': showMiniQr }">
      <div class="mini-pop">
        <img src="/imgs/mini.png" alt="小程序二维码" width="144" height="144" />
        <span>扫码体验小程序</span>
        <BaseButton size="small" type="info" @click="neverShowMiniQr" v-if="!isNeverShowMiniQr()">
          不再自动展示
        </BaseButton>
      </div>
    </div>
    <BaseIcon title="小程序">
      <IconFluentQrCode20Regular aria-hidden="true" />
    </BaseIcon>
  </div>
</template>

<style scoped lang="scss">
.mini-program {
  position: relative;
  z-index: 200;
}

.mini-pop-wrap {
  position: absolute;
  top: 100%;
  right: -8px;
  padding-top: 8px;
  opacity: 0;
  transform: translateY(-4px) scale(0.96);
  transform-origin: top right;
  pointer-events: none;
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;

  &.is-open {
    opacity: 1;
    transform: none;
    pointer-events: auto;
  }
}

.mini-pop {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  width: 176px;
  padding: 12px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
  color: var(--ink);
  font-size: 12px;
  line-height: 1.5;

  img {
    display: block;
    width: 144px;
    height: 144px;
    border-radius: 6px;
  }
}
</style>
