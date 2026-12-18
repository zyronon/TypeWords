<script setup lang="ts">
import WordItem from './WordItem.vue'
import { Pagination } from '@/base'
import { computed, defineAsyncComponent, ref, watch } from 'vue'
import { useRuntimeStore } from '@/core/stores/runtime.ts'

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

const model = defineModel()
const runtimeStore = useRuntimeStore()

const emit = defineEmits<{
  ok: [number]
}>()

const pageNo = ref(1)
const pageSize = ref(50)
const searchKey = ref('')

const allEntries = computed(() => {
  const words = runtimeStore.editDict.words ?? []
  return words.map((item, index) => ({ item, number: index + 1 }))
})

const filteredEntries = computed(() => {
  const keyword = searchKey.value.trim().toLowerCase()
  if (!keyword) return allEntries.value
  return allEntries.value.filter(entry => String(entry.item.word ?? '').toLowerCase().includes(keyword))
})

const pagedEntries = computed(() => {
  const start = (pageNo.value - 1) * pageSize.value
  return filteredEntries.value.slice(start, start + pageSize.value)
})

const currentNumber = computed(() => Math.max(0, Number(runtimeStore.editDict.lastLearnIndex) || 0) + 1)

function choose(number: number) {
  emit('ok', number - 1)
}

watch(searchKey, () => {
  pageNo.value = 1
})

watch(pageSize, () => {
  pageNo.value = 1
})

watch(model, open => {
  if (open) {
    pageNo.value = 1
    searchKey.value = ''
  }
})
</script>

<template>
  <Dialog v-model="model" :title="$t('change_progress')" :footer="false" padding>
    <div class="progress-dialog">
      <div class="progress-dialog__search">
        <div class="search-field">
          <IconFluentSearch20Regular class="search-field__icon" aria-hidden="true" />
          <input
            v-model="searchKey"
            type="search"
            class="search-field__input"
            :placeholder="$t('search_word_placeholder')"
            :aria-label="$t('search_word_placeholder')"
          />
        </div>
        <span class="progress-dialog__count">{{ filteredEntries.length }} {{ $t('word_unit') }}</span>
      </div>

      <div v-if="pagedEntries.length" class="progress-dialog__list">
        <WordItem
          v-for="entry in pagedEntries"
          :key="entry.item.id ?? entry.number"
          variant="desk"
          clickable
          :item="entry.item"
          :index="entry.number"
          :active="entry.number === currentNumber"
          :show-translate="false"
          :show-option="false"
          @click="choose(entry.number)"
        />
      </div>
      <div v-else class="progress-dialog__empty">
        {{ searchKey.trim() ? $t('no_words_found') : $t('no_words_yet') }}
      </div>

      <div v-if="filteredEntries.length" class="progress-dialog__pagination">
        <Pagination
          :current-page="pageNo"
          :page-size="pageSize"
          :page-sizes="[20, 50, 100]"
          layout="total,sizes"
          :total="filteredEntries.length"
          @update:current-page="pageNo = $event"
          @update:page-size="pageSize = $event"
        />
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.progress-dialog {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: min(620px, calc(100vw - 64px));
  color: var(--ink);
}

.progress-dialog__search {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--hairline-soft);
}

.search-field {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;

  &__icon {
    position: absolute;
    left: 10px;
    width: 16px;
    height: 16px;
    color: var(--ink-faint);
    pointer-events: none;
  }

  &__input {
    box-sizing: border-box;
    width: 100%;
    height: 38px;
    padding: 0 12px 0 34px;
    border: 1px solid var(--hairline);
    border-radius: 6px;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-ui);
    font-size: 13px;
    outline: none;
    transition:
      border-color 0.18s ease,
      box-shadow 0.18s ease;
    appearance: none;

    &::placeholder {
      color: var(--ink-faint);
    }

    &::-webkit-search-cancel-button {
      display: none;
    }

    &:focus {
      border-color: var(--green);
      box-shadow: 0 0 0 3px var(--focus-ring);
    }
  }
}

.progress-dialog__count {
  flex-shrink: 0;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  white-space: nowrap;
}

.progress-dialog__list {
  max-height: min(48vh, 440px);
  overflow-y: auto;
  overflow-x: hidden;
  margin: 0 -4px;
  padding: 0 2px;
}

.progress-dialog__empty {
  padding: 40px 0;
  text-align: center;
  font-family: var(--font-serif);
  font-size: 16px;
  color: var(--ink-faint);
}

.progress-dialog__pagination {
  padding-top: 8px;
  border-top: 1px solid var(--hairline-soft);
}

@media (max-width: 720px) {
  .progress-dialog {
    width: 100%;
  }

  .search-field__input {
    height: 44px;
    font-size: 14px;
  }

  .progress-dialog__list {
    max-height: 52vh;
  }
}
</style>
