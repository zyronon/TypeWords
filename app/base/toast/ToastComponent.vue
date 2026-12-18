<template>
  <Transition :name="anim ? 'message-fade' : ''" appear>
    <div
      v-if="visible"
      class="message"
      :class="{ [type]: true, shadow }"
      :role="type === 'error' ? 'alert' : 'status'"
      :aria-live="type === 'error' ? 'assertive' : 'polite'"
      aria-atomic="true"
      @mouseenter="handleMouseEnter"
      @mouseleave="handleMouseLeave"
    >
      <span class="message-accent" aria-hidden="true"></span>
      <div class="message-content">
        <IconFluentCheckmarkCircle20Filled v-if="props.type === 'success'" class="message-icon" aria-hidden="true" />
        <IconFluentErrorCircle20Filled
          v-if="props.type === 'warning' || props.type === 'info'"
          class="message-icon"
          aria-hidden="true"
        />
        <IconFluentDismissCircle20Filled v-if="props.type === 'error'" class="message-icon" aria-hidden="true" />
        <span class="message-text">{{ message }}</span>

        <button v-if="action" type="button" class="message-action" @click="handleAction">{{ action.text }}</button>

        <Close v-if="showClose" class="message-close" @click="close" />
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Close } from '../icon'

interface ToastAction {
  text: string
  onClick?: () => void
}

interface Props {
  message: string
  type?: 'success' | 'warning' | 'info' | 'error'
  duration?: number
  showClose?: boolean
  shadow?: boolean
  anim?: boolean
  action?: ToastAction
}

const props = withDefaults(defineProps<Props>(), {
  type: 'info',
  duration: 3000,
  showClose: false,
  shadow: true,
  anim: true,
})

const emit = defineEmits(['close'])
const visible = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

const startTimer = () => {
  clearTimer()
  if (props.duration > 0) {
    timer = setTimeout(close, props.duration)
  }
}

const clearTimer = () => {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
}

const handleMouseEnter = () => {
  clearTimer()
}

const handleMouseLeave = () => {
  startTimer()
}

const handleAction = () => {
  props.action?.onClick?.()
}

const close = () => {
  if (!visible.value) return
  visible.value = false
  // 延迟发出 close 事件，等待动画完成
  setTimeout(() => {
    emit('close')
  }, 300)
}

onMounted(() => {
  visible.value = true
  startTimer()
})

onBeforeUnmount(() => {
  clearTimer()
})

// 暴露方法给父组件
defineExpose({
  close,
  show: () => {
    visible.value = true
    startTimer()
  },
})
</script>

<style scoped lang="scss">
.message {
  --toast-accent: var(--ink-faint);
  position: relative;
  box-sizing: border-box;
  min-width: min(260px, calc(100vw - 32px));
  max-width: min(560px, calc(100vw - 32px));
  width: fit-content;
  padding: 12px 16px 12px 18px;
  overflow: hidden;
  pointer-events: auto;
  background: var(--paper-raised);
  color: var(--ink);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;

  &.shadow {
    box-shadow: var(--shadow-pop);
  }

  &.success {
    --toast-accent: var(--green);
  }

  &.warning {
    --toast-accent: var(--amber);
  }

  &.info {
    --toast-accent: var(--ink-faint);
  }

  &.error {
    --toast-accent: var(--red);
  }
}

.message-accent {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--toast-accent);
}

.message-content {
  display: flex;
  align-items: center;
  gap: 8px;
}

.message-icon {
  width: 18px;
  height: 18px;
  flex-shrink: 0;
  color: var(--toast-accent);
}

.message-text {
  flex: 1;
  min-width: 0;
  color: var(--ink);
  font-size: 13.5px;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.message-action {
  flex-shrink: 0;
  margin-left: 4px;
  padding: 2px 8px;
  border: 1px solid currentColor;
  border-radius: 6px;
  background: transparent;
  color: var(--green);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.5;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--green-wash);
  }
}

.message-close {
  flex-shrink: 0;
  color: var(--ink-faint);

  &:hover {
    color: var(--ink);
  }
}

.message-fade-enter-active,
.message-fade-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.message-fade-enter-from,
.message-fade-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
</style>
