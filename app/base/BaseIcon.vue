<script setup lang="ts">
import Tooltip from './Tooltip.vue'

defineProps<{
  title?: string
  disabled?: boolean
  active?: boolean
  noBg?: boolean
}>()

const emit = defineEmits(['click'])
</script>

<template>
  <Tooltip :title="title">
    <button
      v-bind="$attrs"
      type="button"
      :disabled="disabled"
      :aria-label="$attrs['aria-label'] || title || undefined"
      @click="e => !disabled && emit('click', e)"
      class="icon-wrapper"
      :class="{ disabled, noBg, active }"
    >
      <slot />
    </button>
  </Tooltip>
</template>

<style scoped lang="scss">
.icon-wrapper {
  cursor: pointer;
  width: 34px;
  height: 34px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-soft);
  transition:
    background-color 0.18s ease,
    color 0.18s ease,
    opacity 0.18s ease;

  &:hover:not(:disabled, .noBg) {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  &:disabled,
  &.disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }

  &.active {
    background: var(--paper-sunken);
    color: var(--green);
  }

  :deep(svg) {
    width: 18px;
    height: 18px;
  }
}
</style>
