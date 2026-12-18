<script setup lang="ts"></script>

<template>
  <div class="flex box-border cp">
    <div class="option-wrap">
      <slot></slot>
    </div>
    <div class="relative group">
      <div class="more w-10 rounded-r-lg h-full center box-border transition-all duration-300">
        <IconFluentChevronDown20Regular />
      </div>
      <div
        class="space-y-2 btn-no-margin pt-2 absolute z-2 right-0 border rounded opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150 pointer-events-none group-hover:pointer-events-auto"
      >
        <slot name="options"></slot>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.option-wrap {
  display: flex;
  width: 100%;

  :deep(.base-button) {
    width: 100%;
    border-top-right-radius: 0 !important;
    border-bottom-right-radius: 0 !important;
  }
}

.more {
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 100%;
  border: 1px solid var(--hairline);
  border-left-color: var(--hairline-soft);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  background: var(--paper-raised);
  color: var(--ink-soft);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }
}

.primary-btn .more {
  border-color: var(--green);
  border-left-color: color-mix(in srgb, var(--on-green) 22%, transparent);
  background: var(--green);
  color: var(--on-green);

  &:hover {
    background: var(--green-deep);
    border-color: var(--green-deep);
  }
}

.orange-btn .more {
  border-color: var(--amber);
  border-left-color: color-mix(in srgb, var(--on-green) 22%, transparent);
  background: var(--amber);
  color: var(--on-green);

  &:hover {
    background: color-mix(in srgb, var(--amber) 88%, var(--ink));
  }
}

.btn-no-margin {
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  background: var(--paper-raised);
  box-shadow: var(--shadow-pop);
}
</style>
