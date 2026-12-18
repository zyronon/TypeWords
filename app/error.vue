<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{
  error: NuxtError
}>()

const { t } = useI18n()

const statusCode = computed(() => props.error?.statusCode || 500)
const errorMessage = computed(() => props.error?.message || '')

function backHome() {
  clearError({ redirect: '/words' })
}

function goBack() {
  if (import.meta.client && window.history.state?.back) {
    clearError()
    window.history.back()
  } else {
    clearError({ redirect: '/words' })
  }
}
</script>

<template>
  <NuxtLayout name="empty">
    <main class="error-page">
      <div class="error-sheet">
        <div class="error-kicker">TypeWords</div>
        <div class="error-code" aria-hidden="true">{{ statusCode }}</div>
        <h1 class="error-title">
          {{ statusCode === 404 ? t('page_not_found') : errorMessage || t('error_page_title') }}
        </h1>
        <p v-if="statusCode === 404 && errorMessage" class="error-message">{{ errorMessage }}</p>
        <div class="error-actions">
          <button type="button" class="error-btn error-btn--primary" @click="backHome">{{ t('back_to_home') }}</button>
          <button type="button" class="error-btn error-btn--ghost" @click="goBack">{{ t('back_previous') }}</button>
        </div>
      </div>
    </main>
  </NuxtLayout>
</template>

<style scoped lang="scss">
.error-page {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-height: 100vh;
  padding: 32px 18px;
  background: var(--paper);
  color: var(--ink);
}

.error-sheet {
  width: min(520px, 100%);
  text-align: center;
}

.error-kicker {
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--ink-faint);
}

.error-code {
  margin-top: 18px;
  font-family: var(--font-en);
  font-size: clamp(64px, 12vw, 96px);
  font-weight: 400;
  line-height: 1;
  letter-spacing: -0.03em;
  color: var(--green);
}

.error-title {
  margin: 18px 0 0;
  font-family: var(--font-serif);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.error-message {
  margin: 10px auto 0;
  max-width: 420px;
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink-soft);
  overflow-wrap: anywhere;
}

.error-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 30px;
}

.error-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  min-width: 132px;
  height: 42px;
  padding: 0 18px;
  border-radius: var(--radius-md);
  font-family: var(--font-ui);
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease;

  &--primary {
    background: var(--green);
    border: 1px solid var(--green);
    color: var(--on-green);

    &:hover {
      background: var(--green-deep);
      border-color: var(--green-deep);
    }
  }

  &--ghost {
    background: transparent;
    border: 1px solid var(--hairline);
    color: var(--ink);

    &:hover {
      border-color: var(--green);
      color: var(--green);
      background: var(--paper-raised);
    }
  }
}
</style>
