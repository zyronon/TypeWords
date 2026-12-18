<script setup lang="ts">
import Tooltip from '../Tooltip.vue'

defineEmits(['click'])
withDefaults(
  defineProps<{
    circle?: boolean
    tooltip?: string
  }>(),
  {
    circle: true,
    tooltip: 'close',
  }
)
</script>

<template>
  <button type="button" class="close" :aria-label="$t(tooltip)" @click="$emit('click', $event)">
    <Tooltip :title="$t(tooltip)">
      <IconFluentDismiss20Regular v-if="!circle" />
      <IconFluentDismissCircle16Regular v-else />
    </Tooltip>
  </button>
</template>

<style scoped lang="scss">
.close {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--ink-faint);
  transition: color 0.15s ease;

  &:hover {
    color: var(--ink);
  }

  :deep(svg) {
    width: 16px;
    height: 16px;
  }
}
</style>
