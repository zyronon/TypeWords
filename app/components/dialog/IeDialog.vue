<script setup lang="ts">
let showIEDialog = $ref(false)

onMounted(() => {
  // 检测 IE 浏览器
  const ua = navigator.userAgent || ''
  const isIE = !!(document as any).documentMode || /MSIE|Trident/i.test(ua)
  if (isIE) {
    showIEDialog = true
  }
})
function closeIEDialog() {
  showIEDialog = false
}
</script>

<template>
  <!-- IE 浏览器提示对话框 -->
  <Teleport to="body">
    <div v-if="showIEDialog" class="ie-mask" @click="closeIEDialog">
      <div class="ie-dialog" role="alertdialog" aria-modal="true" @click.stop>
        <div class="ie-title">{{ $t('ie_not_supported') }}</div>
        <div class="ie-text">
          {{ $t('ie_use_modern_browser') }}
        </div>
        <div class="ie-actions">
          <a class="ie-btn ie-btn--ghost" href="https://www.google.cn/chrome/" target="_blank" rel="noreferrer">
            {{ $t('download_chrome') }}
          </a>
          <button class="ie-btn ie-btn--primary" type="button" @click="closeIEDialog">{{ $t('i_understand') }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
.ie-mask {
  position: fixed;
  inset: 0;
  z-index: 9998;
  background: var(--backdrop);
}

.ie-dialog {
  position: fixed;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  z-index: 9999;
  box-sizing: border-box;
  width: min(408px, calc(100vw - 32px));
  padding: 24px;
  background: var(--paper-raised);
  color: var(--ink);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-dialog);
}

.ie-title {
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.4;
}

.ie-text {
  margin-top: 10px;
  color: var(--ink-soft);
  font-size: 14px;
  line-height: 1.6;
}

.ie-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 22px;
  flex-wrap: wrap;
}

.ie-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 40px;
  padding: 0 16px;
  border-radius: var(--radius-md);
  font-family: var(--font-ui);
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease;

  &--ghost {
    background: transparent;
    border: 1px solid var(--hairline);
    color: var(--ink);

    &:hover {
      border-color: var(--green);
      color: var(--green);
      background: var(--paper);
    }
  }

  &--primary {
    background: var(--green);
    border: 1px solid var(--green);
    color: var(--on-green);

    &:hover {
      background: var(--green-deep);
      border-color: var(--green-deep);
    }
  }
}
</style>
