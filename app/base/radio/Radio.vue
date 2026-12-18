<template>
  <label :class="['radio', sizeClass, { 'is-disabled': isDisabled, 'is-checked': isChecked }]" @click.prevent="onClick">
    <input
      type="radio"
      class="radio__input"
      :value="value"
      :checked="isChecked"
      :disabled="isDisabled"
      @change="onClick"
    />
    <span class="radio__inner" aria-hidden="true"></span>
    <span class="radio__label">
      <slot>{{ label }}</slot>
    </span>
  </label>
</template>

<script setup lang="ts">
import { inject, computed } from 'vue'

const props = defineProps({
  value: [String, Number, Boolean],
  label: [String, Number, Boolean],
  disabled: { type: Boolean, default: false },
})

// 注入父组状态
const radioGroupValue = inject<any>('radioGroupValue', null)
const radioGroupSize = inject('radioGroupSize', 'default')
const radioGroupDisabled = inject<boolean>('radioGroupDisabled', false)
const updateRadioGroupValue = inject<Function>('updateRadioGroupValue', null)

const sizeClass = computed(() => `radio--${radioGroupSize}`)

// 是否禁用
const isDisabled = computed(() => props.disabled || radioGroupDisabled)

// 是否选中
const isChecked = computed(() => radioGroupValue?.value === props.value)

// 选中时通知父组件
function onClick() {
  if (isDisabled.value) return
  updateRadioGroupValue?.(props.value)
}
</script>

<style scoped>
.radio {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
  position: relative;
  color: var(--ink-soft);
  font-size: 13px;
}

.radio__input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.radio.is-disabled {
  cursor: not-allowed;
  opacity: 0.5;
}

.radio__inner {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 7px;
  position: relative;
  box-sizing: border-box;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease;
}

.radio:hover .radio__inner {
  border-color: var(--green);
}

.radio__input:focus-visible + .radio__inner {
  outline: 2px solid var(--green);
  outline-offset: 2px;
}

.radio__inner::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 6px;
  background-color: var(--on-green);
  border-radius: 50%;
  transform: translate(-50%, -50%) scale(0);
  transition: transform 0.15s ease;
}

.radio.is-checked .radio__inner {
  background-color: var(--green);
  border-color: var(--green);
}

.radio.is-checked .radio__label {
  color: var(--ink);
}

.radio.is-checked .radio__inner::after {
  transform: translate(-50%, -50%) scale(1);
}

.radio--small .radio__inner {
  width: 14px;
  height: 14px;
}

.radio--large .radio__inner {
  width: 20px;
  height: 20px;
}
</style>
