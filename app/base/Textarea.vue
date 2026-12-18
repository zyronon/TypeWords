<template>
  <div class="textarea-wrap" :class="{ disabled }">
    <textarea
      ref="textareaRef"
      v-model="innerValue"
      :placeholder="placeholder"
      :maxlength="maxlength"
      :rows="rows"
      :disabled="disabled"
      :style="textareaStyle"
      v-focus="autofocus"
      class="textarea-inner"
      @input="handleInput"
      @focus="onFocus"
      @blur="onBlur"
    />
    <!-- 字数统计 -->
    <span v-if="showWordLimit && maxlength" class="textarea-limit">
      {{ innerValue.length }} / {{ maxlength }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed, nextTick } from 'vue'
import { useDisableEventListener } from '@/core/hooks/event'

const props = defineProps<{
  modelValue: string
  placeholder?: string
  maxlength?: number
  rows?: number
  autosize: boolean | { minRows?: number; maxRows?: number }
  showWordLimit?: boolean
  disabled?: boolean
  autofocus?: boolean
}>()

const emit = defineEmits(['update:modelValue', 'focus', 'blur'])

const innerValue = ref(props.modelValue ?? '')
watch(
  () => props.modelValue,
  v => (innerValue.value = v ?? '')
)

const textareaRef = ref<HTMLTextAreaElement>()

// 聚焦时禁用练习键盘事件监听，参照 BaseInput.vue 的处理方式
const focus = ref(false)
useDisableEventListener(focus)

const onFocus = (e: FocusEvent) => {
  focus.value = true
  emit('focus', e)
}

const onBlur = (e: FocusEvent) => {
  focus.value = false
  emit('blur', e)
}

// 样式（用于控制高度）
const textareaStyle = computed(() => {
  return props.autosize ? { height: 'auto' } : {}
})

// 输入处理
const handleInput = (e: Event) => {
  const val = (e.target as HTMLTextAreaElement).value
  innerValue.value = val
  emit('update:modelValue', val)
  if (props.autosize) nextTick(resizeTextarea)
}

// 自动调整高度
const resizeTextarea = () => {
  if (!textareaRef.value) return
  const el = textareaRef.value
  el.style.height = 'auto'
  let height = el.scrollHeight
  let overflow = 'hidden'

  if (typeof props.autosize === 'object') {
    const { minRows, maxRows } = props.autosize
    const lineHeight = 24 // 行高约等于 24px
    if (minRows) height = Math.max(height, minRows * lineHeight)
    if (maxRows) {
      const maxHeight = maxRows * lineHeight
      if (height > maxHeight) {
        height = maxHeight
        overflow = 'auto' // 超出时允许滚动
      }
    }
  }

  el.style.height = height + 'px'
  el.style.overflowY = overflow
}

watch(
  innerValue,
  () => {
    if (props.autosize) nextTick(resizeTextarea)
  },
  { immediate: true }
)

const vFocus = {
  mounted: (el, bind) => {
    if (bind.value) {
      el.focus()
      setTimeout(() => (focus.value = true))
    }
  },
}
</script>

<style scoped lang="scss">
.textarea-wrap {
  position: relative;
  display: inline-flex;
  width: 100%;

  &.disabled {
    opacity: 0.55;

    textarea {
      cursor: not-allowed;
    }
  }
}

.textarea-inner {
  box-sizing: border-box;
  width: 100%;
  padding: 10px 12px;
  font-family: var(--font-ui);
  font-size: 14px;
  line-height: 1.6;
  color: var(--ink);
  background: var(--color-textarea-bg);
  border: 1px solid var(--color-input-border);
  border-radius: 6px;
  outline: none;
  resize: none;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;

  &::placeholder {
    color: var(--ink-faint);
    opacity: 1;
  }

  &:hover:not(:disabled) {
    border-color: var(--ink-faint);
  }

  &:focus {
    border-color: var(--green);
    box-shadow: 0 0 0 3px var(--focus-ring);
  }
}

.textarea-limit {
  position: absolute;
  right: 10px;
  bottom: 6px;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--ink-faint);
  user-select: none;
  pointer-events: none;
}
</style>
