<script setup lang="ts">
import { ref, useAttrs, watch, computed } from 'vue'
import { useDisableEventListener } from '@/core/hooks/event'

const props = defineProps({
  modelValue: [String, Number],
  placeholder: String,
  disabled: Boolean,
  autofocus: Boolean,
  error: Boolean,
  type: {
    type: String,
    default: 'text',
  },
  clearable: {
    type: Boolean,
    default: false,
  },
  searchable: {
    type: Boolean,
    default: false,
  },
  searchLoading: {
    type: Boolean,
    default: false,
  },
  required: {
    type: Boolean,
    default: false,
  },
  maxLength: Number,
  size: {
    type: String,
    default: 'normal',
    validator: (value: string) => ['normal', 'large'].includes(value),
  },
})

const emit = defineEmits(['update:modelValue', 'input', 'change', 'focus', 'blur', 'validation', 'enter', 'search'])
defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
const inputAttrs = computed(() => {
  const { class: _class, style: _style, ...rest } = attrs
  return rest
})

const inputValue = ref(props.modelValue)
let focus = $ref(false)
const passwordVisible = ref(false)

useDisableEventListener(() => focus)

const inputType = computed(() => {
  if (props.type === 'password') {
    return passwordVisible.value ? 'text' : 'password'
  }
  return props.type
})

const togglePasswordVisibility = () => {
  passwordVisible.value = !passwordVisible.value
}

watch(
  () => props.modelValue,
  val => {
    inputValue.value = val
  }
)

const onInput = (e: Event) => {
  const target = e.target as HTMLInputElement
  inputValue.value = target.value
  emit('update:modelValue', target.value)
  emit('input', e)
  emit('change', e)
}

const onChange = (e: Event) => {
  emit('change', e)
}

const onFocus = (e: FocusEvent) => {
  focus = true
  emit('focus', e)
}

const onBlur = (e: FocusEvent) => {
  focus = false
  emit('blur', e)
}

const onEnter = (e: KeyboardEvent) => {
  emit('enter', e)
}

const clearInput = () => {
  inputValue.value = ''
  emit('update:modelValue', '')
}

const onSearch = () => {
  if (props.disabled || props.searchLoading) return
  emit('search')
}

const vFocus = {
  mounted: (el, bind) => {
    if (bind.value) {
      el.focus()
      setTimeout(() => (focus = true))
    }
  },
}
</script>

<template>
  <div
    class="base-input"
    :class="[attrs.class, { 'is-disabled': disabled, error: props.error, focus, [`base-input--${size}`]: true }]"
    :style="attrs.style"
  >
    <slot name="subfix"></slot>
    <!-- PreIcon slot -->
    <div v-if="$slots.preIcon" class="pre-icon">
      <slot name="preIcon"></slot>
    </div>
    <IconFluentLockClosed20Regular class="pre-icon" v-if="type === 'password'" aria-hidden="true" />
    <IconFluentMail20Regular class="pre-icon" v-if="type === 'email'" aria-hidden="true" />
    <IconFluentPhone20Regular class="pre-icon" v-if="type === 'tel'" aria-hidden="true" />
    <IconFluentNumberSymbol20Regular class="pre-icon" v-if="type === 'code'" aria-hidden="true" />

    <input
      v-bind="inputAttrs"
      :type="inputType"
      :placeholder="placeholder"
      :disabled="disabled"
      :value="inputValue"
      :aria-invalid="props.error || undefined"
      @input="onInput"
      @change="onChange"
      @focus="onFocus"
      @blur="onBlur"
      @keydown.enter="onEnter"
      class="inner"
      v-focus="autofocus"
      :maxlength="maxLength"
    />
    <slot name="prefix"></slot>
    <button
      v-if="clearable && inputValue && !disabled"
      type="button"
      class="input-icon-btn clear-btn"
      :aria-label="$t('close')"
      @click="clearInput"
    >
      <IconFluentDismissCircle16Regular aria-hidden="true" />
    </button>
    <button
      v-if="searchable && !disabled"
      type="button"
      class="input-icon-btn search-toggle"
      :class="{ 'is-loading': searchLoading }"
      :aria-label="$t('search')"
      :title="$t('search')"
      @click="onSearch"
    >
      <IconFluentSearch20Regular aria-hidden="true" />
    </button>
    <!-- Password visibility toggle -->
    <button
      v-if="type === 'password' && !disabled"
      type="button"
      class="input-icon-btn password-toggle"
      @click="togglePasswordVisibility"
      :aria-label="passwordVisible ? '隐藏密码' : '显示密码'"
      :title="passwordVisible ? '隐藏密码' : '显示密码'"
    >
      <IconFluentEye16Regular v-if="!passwordVisible" aria-hidden="true" />
      <IconFluentEyeOff16Regular v-else aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped lang="scss">
.base-input {
  position: relative;
  display: inline-flex;
  box-sizing: border-box;
  width: 100%;
  min-height: 38px;
  padding: 0 10px;
  border: 1px solid var(--color-input-border);
  border-radius: 6px;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    background-color 0.18s ease,
    opacity 0.18s ease;
  align-items: center;
  gap: 6px;
  background: var(--color-input-bg);
  color: var(--color-input-color);

  ::placeholder {
    font-size: 13px;
    color: var(--ink-faint);
    opacity: 1;
  }

  &--normal {
    min-height: 38px;

    .inner {
      height: 36px;
      font-size: 14px;
    }
  }

  &--large {
    min-height: 44px;
    padding: 0 12px;

    .inner {
      height: 42px;
      font-size: 16px;
    }
  }

  &.is-disabled {
    opacity: 0.55;
    background: var(--paper-sunken);
    cursor: not-allowed;

    .inner {
      cursor: not-allowed;
    }
  }

  &.error {
    border-color: var(--red);
    background: var(--red-wash);
  }

  &.focus {
    border-color: var(--green);
    box-shadow: 0 0 0 3px var(--focus-ring);
  }

  &.error.focus {
    border-color: var(--red);
    box-shadow: 0 0 0 3px var(--red-wash);
  }

  .pre-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--ink-faint);

    :deep(svg) {
      width: 16px;
      height: 16px;
    }
  }

  .inner {
    flex: 1;
    min-width: 0;
    font-family: var(--font-ui);
    outline: none;
    border: none;
    box-sizing: border-box;
    transition: color 0.18s ease;
    color: var(--ink);
    background: transparent;
    width: 100%;

    &:focus-visible {
      outline: none;
    }
  }

  .input-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 24px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--ink-faint);
    cursor: pointer;
    transition:
      color 0.15s ease,
      background-color 0.15s ease;

    &:hover {
      color: var(--ink);
      background: var(--paper-sunken);
    }

    :deep(svg) {
      width: 16px;
      height: 16px;
    }

    &.is-loading {
      opacity: 0.4;
      pointer-events: none;
    }
  }
}
</style>
