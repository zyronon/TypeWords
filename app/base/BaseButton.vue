<script setup lang="ts">
import Tooltip from './Tooltip.vue'
import type { ButtonProps } from './types.ts'

const props = withDefaults(defineProps<ButtonProps>(), {
  type: 'primary',
  size: 'normal',
})

const emit = defineEmits(['click'])

function onClick(e: MouseEvent) {
  if (props.disabled || props.loading) {
    e.preventDefault()
    return
  }
  emit('click', e)
}
</script>

<template>
  <Tooltip :disabled="!keyboard" :title="keyboard || ''">
    <button
      v-bind="$attrs"
      type="button"
      class="base-button"
      :class="[active && 'active', size, type, (disabled || loading) && 'disabled', loading && 'is-loading']"
      :disabled="disabled || loading"
      :aria-busy="loading || undefined"
      @click="onClick"
    >
      <span class="base-button__content"><slot></slot></span>
      <IconEosIconsLoading v-if="loading" class="loading" width="18" aria-hidden="true" />
    </button>
  </Tooltip>
</template>

<style scoped lang="scss">
.base-button {
  position: relative;
  cursor: pointer;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    transform 0.15s ease,
    opacity 0.18s ease;
  user-select: none;
  vertical-align: middle;
  white-space: nowrap;
  border-radius: var(--radius-md);
  padding: 0 14px;
  height: 40px;
  font-family: var(--font-ui);
  font-size: 13.5px;
  font-weight: 500;
  line-height: 1;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink);

  &:disabled,
  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  &.active {
    opacity: 0.65;
  }

  .loading {
    position: absolute;
    inset: 0;
    margin: auto;
    animation: base-button-spin 0.9s linear infinite;
  }

  &.is-loading .base-button__content {
    opacity: 0;
  }

  .base-button__content {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    line-height: 1;
  }

  &.small {
    height: 34px;
    padding: 0 12px;
    font-size: 12.5px;
  }

  &.large {
    height: 44px;
    padding: 0 18px;
    font-size: 14px;
  }

  &.primary,
  &.orange {
    background: var(--green);
    border-color: var(--green);
    color: var(--on-green);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.14),
      0 8px 18px -12px rgba(47, 68, 56, 0.75);

    &:not(:disabled):hover {
      background: var(--green-deep);
      border-color: var(--green-deep);
      transform: translateY(-1px);
    }

    &:not(:disabled):active {
      transform: translateY(0);
    }

    :deep(a) {
      color: var(--on-green);
    }
  }

  &.info {
    background: transparent;
    border-color: var(--hairline);
    color: var(--ink);

    &:not(:disabled):hover {
      border-color: var(--green);
      color: var(--green);
      background: var(--paper);
    }
  }

  &.text {
    background: transparent;
    border-color: transparent;
    color: var(--ink-soft);
    padding-left: 8px;
    padding-right: 8px;

    &:not(:disabled):hover {
      color: var(--green);
    }
  }
}

@keyframes base-button-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
