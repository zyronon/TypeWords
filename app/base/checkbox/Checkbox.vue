<template>
  <label class="checkbox" :class="{ 'is-disabled': disabled }" @click.stop>
    <input type="checkbox" :checked="modelValue" :disabled="disabled" @change="change" />
    <span class="checkbox-box">
      <span class="checkbox-inner"></span>
    </span>
    <span v-if="$slots.default" class="checkbox-label"><slot /></span>
  </label>
</template>

<script setup lang="ts">
defineProps({
  modelValue: Boolean,
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue', 'click', 'onChange'])

function change($event: Event) {
  const checked = ($event.target as HTMLInputElement).checked
  emit('update:modelValue', checked)
  emit('onChange', checked)
}
</script>

<style lang="scss" scoped>
.checkbox {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
  position: relative;

  input {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: -1px;
    padding: 0;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .checkbox-box {
    position: relative;
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    border: 1px solid var(--hairline);
    border-radius: 4px;
    background-color: var(--paper-raised);
    transition:
      background-color 0.15s ease,
      border-color 0.15s ease,
      box-shadow 0.15s ease;

    .checkbox-inner {
      position: absolute;
      left: 4px;
      top: 1px;
      width: 5px;
      height: 8px;
      border-right: 1.8px solid var(--on-green);
      border-bottom: 1.8px solid var(--on-green);
      transform: rotate(40deg) scale(0);
      opacity: 0;
      transition:
        opacity 0.12s ease,
        transform 0.12s ease;
    }
  }

  input:checked + .checkbox-box {
    background: var(--green);
    border-color: var(--green);

    .checkbox-inner {
      opacity: 1;
      transform: rotate(40deg) scale(1);
    }
  }

  input:focus-visible + .checkbox-box {
    outline: 2px solid var(--green);
    outline-offset: 2px;
  }

  &:hover .checkbox-box {
    border-color: var(--green);
  }

  .checkbox-label {
    margin-left: 8px;
    font-size: 13px;
    color: var(--ink-soft);
  }

  &.is-disabled {
    cursor: not-allowed;
    opacity: 0.5;

    &:hover .checkbox-box {
      border-color: var(--hairline);
    }
  }
}
</style>
