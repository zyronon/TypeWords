<script setup lang="ts">
import { watch } from 'vue'
import type { DictResource } from '@/core/types'
import DictList from './DictList.vue'

const props = defineProps<{
  category: string
  groupByTag: Record<string, DictResource[]>
  selectId?: string | number
  quantifier?: string
}>()

const emit = defineEmits<{
  selectDict: [val: { dict: DictResource; index: number }]
  detail: []
}>()

const tagList = $computed(() => Object.keys(props.groupByTag))
let currentTag = $ref(tagList[0])
const list = $computed(() => props.groupByTag[currentTag] ?? [])

watch(
  () => props.groupByTag,
  () => {
    currentTag = tagList[0]
  }
)
</script>

<template>
  <section class="dict-group">
    <header class="dict-group__head">
      <div class="dict-group__title-wrap">
        <h2 class="dict-group__title">{{ category }}</h2>
        <span class="dict-group__rule" aria-hidden="true"></span>
      </div>
      <div v-if="tagList.length > 1" class="dict-tags" role="tablist" :aria-label="category">
        <button
          v-for="tag in tagList"
          :key="tag"
          type="button"
          role="tab"
          class="dict-tag"
          :class="{ 'is-active': tag === currentTag }"
          :aria-selected="tag === currentTag"
          @click="currentTag = tag"
        >
          {{ tag }}
        </button>
      </div>
    </header>

    <DictList
      variant="rows"
      :list="list"
      :select-id="selectId"
      :quantifier="quantifier"
      @selectDict="e => emit('selectDict', e)"
    />
  </section>
</template>

<style scoped lang="scss">
.dict-group {
  & + .dict-group {
    margin-top: 40px;
  }
}

.dict-group__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin-bottom: 12px;
}

.dict-group__title-wrap {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  flex: 1;
}

.dict-group__title {
  margin: 0;
  flex-shrink: 0;
  font-family: var(--font-serif);
  font-size: 20px;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: 0.02em;
  color: var(--ink);
}

.dict-group__rule {
  flex: 1;
  height: 1px;
  background: var(--hairline-soft);
}

.dict-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0 18px;
}

.dict-tag {
  position: relative;
  margin: 0;
  padding: 6px 0;
  border: 0;
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.5;
  cursor: pointer;
  transition: color 0.18s ease;

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2px;
    border-radius: 2px;
    background: transparent;
    transition: background-color 0.18s ease;
  }

  &:hover {
    color: var(--ink);
  }

  &.is-active {
    color: var(--ink);
    font-weight: 500;

    &::after {
      background: var(--green);
    }
  }
}

@media (max-width: 720px) {
  .dict-group {
    & + .dict-group {
      margin-top: 32px;
    }
  }

  .dict-group__head {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 8px;
  }

  .dict-group__title-wrap {
    width: 100%;
  }

  .dict-group__title {
    font-size: 18px;
  }

  .dict-tags {
    gap: 0 16px;
    width: 100%;
    overflow-x: auto;
    flex-wrap: nowrap;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .dict-tag {
    flex-shrink: 0;
    min-height: 44px;
    padding: 8px 0;
    font-size: 12.5px;
  }
}
</style>
