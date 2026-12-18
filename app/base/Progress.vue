<script setup lang="ts">
import { computed } from 'vue'

interface IProps {
  percentage: number
  showText?: boolean
  textInside?: boolean
  strokeWidth?: number
  color?: string
  active?: boolean
  format?: (percentage: number) => string
  size?: 'normal' | 'large'
}

const props = withDefaults(defineProps<IProps>(), {
  showText: true,
  textInside: false,
  strokeWidth: 6,
  color: '',
  active: true,
  format: percentage => `${percentage}%`,
  size: 'normal',
})

const clampedPercentage = computed(() => Math.min(100, Math.max(0, Number(props.percentage) || 0)))

const barStyle = computed(() => {
  return {
    width: `${clampedPercentage.value}%`,
    backgroundColor: props.color || 'var(--green)',
  }
})

const trackStyle = computed(() => {
  const height = props.size === 'large' ? props.strokeWidth * 2.5 : props.strokeWidth
  return {
    height: `${height}px`,
    opacity: props.active ? 1 : 0.4,
  }
})

const content = computed(() => {
  if (typeof props.format === 'function') {
    return props.format(clampedPercentage.value) || ''
  } else {
    return `${clampedPercentage.value}%`
  }
})
</script>

<template>
  <div
    v-bind="$attrs"
    class="progress"
    role="progressbar"
    :aria-valuenow="clampedPercentage"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <div class="progress-bar" :style="trackStyle">
      <div class="progress-bar-inner" :style="barStyle">
        <div v-if="showText && textInside" class="progress-bar-text progress-bar-text--inside">
          {{ content }}
        </div>
      </div>
    </div>
    <div v-if="showText && !textInside" class="progress-bar-text">
      {{ content }}
    </div>
  </div>
</template>

<style scoped lang="scss">
.progress {
  position: relative;
  width: 100%;
  display: flex;
  align-items: center;

  .progress-bar {
    width: 100%;
    border-radius: 999px;
    background-color: var(--color-progress-bar);
    overflow: hidden;
    position: relative;
    vertical-align: middle;

    .progress-bar-inner {
      position: relative;
      height: 100%;
      border-radius: 999px;
      transition: width 0.35s ease;
      text-align: right;

      .progress-bar-text--inside {
        display: inline-block;
        vertical-align: middle;
        color: var(--on-green);
        font-size: 12px;
        margin: 0 5px;
        white-space: nowrap;
      }
    }
  }

  .progress-bar-text {
    margin-left: 8px;
    min-width: 44px;
    color: var(--ink-soft);
    font-family: var(--font-mono);
    font-size: 12px;
    text-align: center;
    flex-shrink: 0;
  }
}
</style>
