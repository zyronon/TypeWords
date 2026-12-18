<script setup lang="ts">
const props = defineProps<{
  q: string
  a?: string | string[]
}>()
let show = $ref(false)
let isArray = $computed(() => Array.isArray(props.a))
</script>

<template>
  <div class="qa-item" :class="{ 'is-open': show }">
    <button
      type="button"
      class="qa-trigger"
      :aria-expanded="show"
      @click="show = !show"
    >
      <span class="qa-question">{{ q }}</span>
      <IconFluentChevronDown20Regular class="qa-chevron" width="18" aria-hidden="true" />
    </button>
    <div class="qa-content" v-if="show">
      <template v-if="isArray">
        <p v-for="(v, i) in a" :key="i">{{ a!.length > 1 ? `${i + 1}. ` : '' }}{{ v }}</p>
      </template>
      <p v-else-if="a">{{ a }}</p>
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.qa-item {
  border-bottom: 1px solid var(--hairline-soft);
}

.qa-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-sizing: border-box;
  width: 100%;
  min-height: 54px;
  padding: 12px 4px;
  border: 0;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.55;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s ease;

  &:hover {
    color: var(--green);
  }
}

.qa-chevron {
  flex-shrink: 0;
  color: var(--ink-faint);
  transition: transform 0.2s ease;
}

.is-open .qa-chevron {
  transform: rotate(180deg);
  color: var(--green);
}

.qa-content {
  padding: 0 4px 18px;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 13.5px;
  line-height: 1.8;

  p {
    margin: 0 0 6px;

    &:last-child {
      margin-bottom: 0;
    }
  }

  :deep(a) {
    color: var(--green);
    overflow-wrap: anywhere;
  }
}

@media (max-width: 720px) {
  .qa-trigger {
    min-height: 56px;
    font-size: 15px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .qa-chevron {
    transition-duration: 0.01ms;
  }
}
</style>
