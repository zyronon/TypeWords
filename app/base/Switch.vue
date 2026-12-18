<script setup lang="ts">
import { computed, ref, watch } from 'vue'

interface IProps {
  modelValue: boolean
  disabled?: boolean
  width?: number // 开关宽度，默认 40px
  activeText?: string // 开启状态显示文字
  inactiveText?: string // 关闭状态显示文字
  type?: 'primary' | 'info'
}

const props = withDefaults(defineProps<IProps>(), {
  activeText: '',
  inactiveText: '',
  type: 'primary',
})

const emit = defineEmits(['update:modelValue', 'change'])

const isChecked = ref(props.modelValue)

watch(
  () => props.modelValue,
  val => {
    isChecked.value = val
  }
)

const toggle = () => {
  if (props.disabled) return
  isChecked.value = !isChecked.value
  emit('update:modelValue', isChecked.value)
  emit('change', isChecked.value)
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
    e.preventDefault()
    toggle()
  }
}

const switchWidth = computed(() => Math.max(28, props.width ?? 40))
const switchHeight = computed(() => Math.max(16, Math.round(switchWidth.value / 2)))
const ballSize = computed(() => switchHeight.value - 4)
</script>

<template>
  <div
    v-bind="$attrs"
    class="switch"
    :class="{ checked: isChecked, disabled: disabled, [type]: true }"
    :tabindex="disabled ? -1 : 0"
    role="switch"
    :aria-checked="isChecked"
    :aria-disabled="disabled || undefined"
    @click="toggle"
    @keydown="onKeydown"
    :style="{ width: switchWidth + 'px', height: switchHeight + 'px', borderRadius: switchHeight + 'px' }"
  >
    <transition name="switch-fade">
      <span class="text left" v-if="isChecked && activeText">{{ activeText }}</span>
    </transition>
    <div
      class="ball"
      :style="{
        width: ballSize + 'px',
        height: ballSize + 'px',
        transform: isChecked
          ? 'translate(' + (switchWidth - ballSize - 3) + 'px, -50%)'
          : 'translate(1px, -50%)',
      }"
    ></div>
    <transition name="switch-fade">
      <span class="text right" v-if="!isChecked && inactiveText">{{ inactiveText }}</span>
    </transition>
  </div>
</template>

<style scoped lang="scss">
.switch {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  position: relative;
  box-sizing: border-box;
  cursor: pointer;
  user-select: none;
  background: var(--paper-sunken);
  border: 1px solid var(--hairline);
  transition:
    background-color 0.18s ease,
    border-color 0.18s ease,
    opacity 0.18s ease;

  .ball {
    position: absolute;
    top: 50%;
    left: 0;
    background: var(--paper-raised);
    border-radius: 999px;
    box-shadow: 0 1px 2px rgba(20, 16, 11, 0.25);
    transition: transform 0.18s ease;
  }

  &:not(.disabled):hover {
    border-color: var(--ink-faint);
  }

  .text {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    font-size: 10px;
    line-height: 1;
    user-select: none;
    pointer-events: none;

    &.left {
      left: 7px;
      color: var(--on-green);
    }

    &.right {
      right: 6px;
      color: var(--ink-faint);
    }
  }

  &.primary,
  &.info {
    &.checked {
      background: var(--green);
      border-color: var(--green);

      .ball {
        background: var(--on-green);
      }
    }
  }

  &.disabled {
    cursor: not-allowed;
    opacity: 0.5;
  }
}

.switch-fade-enter-active,
.switch-fade-leave-active {
  transition: opacity 0.15s ease;
}

.switch-fade-enter-from,
.switch-fade-leave-to {
  opacity: 0;
}
</style>
