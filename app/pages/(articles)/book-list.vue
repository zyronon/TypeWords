<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { resourceWrap, useNav } from '@/core/utils'
import { BaseButton, BaseIcon, BaseInput, BasePage } from '@/base'
import type { DictResource } from '@/core/types/types.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import DictList from '@/components/list/DictList.vue'
import { useRouter } from 'vue-router'
import { getDefaultDict } from '@/core/types/func.ts'
import { DICT_LIST } from '@/core/config/env.ts'
import { useI18n } from 'vue-i18n'

const { nav } = useNav()
const runtimeStore = useRuntimeStore()
const store = useBaseStore()
const router = useRouter()
const { t } = useI18n()

const bookList = ref<DictResource[]>([])
const loading = ref(true)
const loadError = ref(false)
const searchKey = ref('')
let requestId = 0

async function loadBooks() {
  const currentRequest = ++requestId
  loading.value = true
  loadError.value = false
  try {
    const data = await $fetch<DictResource[]>(resourceWrap(DICT_LIST.ARTICLE.ALL))
    if (!Array.isArray(data)) throw new Error('Invalid book list response')
    if (currentRequest !== requestId) return
    bookList.value = data
  } catch (error) {
    if (currentRequest !== requestId) return
    console.error('Failed to load books', error)
    bookList.value = []
    loadError.value = true
  } finally {
    if (currentRequest === requestId) loading.value = false
  }
}

function selectDict(e: { dict: DictResource }) {
  getBookDetail(e.dict)
}

function getBookDetail(val: DictResource) {
  runtimeStore.editDict = getDefaultDict(val)
  nav('/book/' + val.id, { from: 'list' })
}

const list = computed(() => (bookList.value || []).filter(item => !item.hidden))

const normalizedSearchKey = computed(() => searchKey.value.trim().toLowerCase())

const searchList = computed(() => {
  const keyword = normalizedSearchKey.value
  if (!keyword) return []
  return list.value.filter(item => {
    const fields = [
      item.name,
      item.enName,
      item.category,
      ...(Array.isArray(item.tags) ? item.tags : []),
      item.url,
    ]
    return fields.some(value => String(value ?? '').toLowerCase().includes(keyword))
  })
})

function clearSearch() {
  searchKey.value = ''
}

onMounted(loadBooks)
</script>

<template>
  <BasePage>
    <div class="book-library">
      <header class="library-head">
        <div class="library-head__lead">
          <BaseIcon class="back-btn" :title="t('back')" @click="router.back()">
            <IconFluentArrowLeft20Regular aria-hidden="true" />
          </BaseIcon>
          <div class="library-head__titles">
            <div class="eyebrow">{{ t('articles') }}</div>
            <h1 class="library-title">{{ t('book_library_title') }}</h1>
          </div>
        </div>

        <div class="library-search">
          <BaseInput
            v-model="searchKey"
            clearable
            :placeholder="t('search_book_placeholder')"
            :aria-label="t('search_book_placeholder')"
          >
            <template #preIcon>
              <IconFluentSearch20Regular aria-hidden="true" />
            </template>
          </BaseInput>
        </div>
      </header>

      <div v-if="!loading && !loadError && list.length" class="library-meta">
        <span class="library-meta__count">{{ t('total') }} {{ list.length }} {{ t('total_items') }}</span>
      </div>

      <div v-if="loading" class="library-skeleton" aria-busy="true" aria-live="polite">
        <span class="sr-only">{{ t('loading') }}</span>
        <div v-for="n in 6" :key="n" class="skeleton-row">
          <span class="skeleton-block skeleton-cover"></span>
          <span class="skeleton-block skeleton-lines">
            <i class="skeleton-line skeleton-line--title"></i>
            <i class="skeleton-line skeleton-line--meta"></i>
          </span>
        </div>
      </div>

      <div v-else-if="loadError" class="library-error" role="alert">
        <IconFluentErrorCircle20Regular class="library-error__icon" aria-hidden="true" />
        <div class="library-error__title">{{ t('load_failed') }}</div>
        <BaseButton type="info" size="small" @click="loadBooks">{{ t('retry') }}</BaseButton>
      </div>

      <template v-else>
        <section v-if="normalizedSearchKey" class="search-results" aria-live="polite">
          <div class="results-bar">
            <span class="results-count">{{ t('search') }} · {{ searchList.length }} {{ t('total_items') }}</span>
            <button type="button" class="text-action" @click="clearSearch">{{ t('clear_search') }}</button>
          </div>

          <DictList
            v-if="searchList.length"
            variant="rows"
            :list="searchList"
            :select-id="store.sbook.id"
            :quantifier="t('article_unit')"
            @selectDict="selectDict"
          />
          <div v-else class="library-empty">
            <div class="library-empty__title">{{ t('no_book_found') }}</div>
            <BaseButton type="info" @click="clearSearch">{{ t('clear_search') }}</BaseButton>
          </div>
        </section>

        <div v-else-if="list.length" class="library-list">
          <DictList
            variant="rows"
            :list="list"
            :select-id="store.sbook.id"
            :quantifier="t('article_unit')"
            @selectDict="selectDict"
          />
        </div>

        <div v-else class="library-empty">
          <div class="library-empty__title">{{ t('no_book_found') }}</div>
          <BaseButton type="info" @click="loadBooks">{{ t('retry') }}</BaseButton>
        </div>
      </template>
    </div>
  </BasePage>
</template>

<style scoped lang="scss">
.book-library {
  padding-top: 6px;
  color: var(--ink);
}

.library-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  padding-bottom: 22px;
  border-bottom: 1px solid var(--hairline);
}

.library-head__lead {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}

.library-head__lead :deep(.back-btn) {
  margin-top: -3px;
  margin-left: -7px;
}

.library-head__titles {
  min-width: 0;
}

.eyebrow {
  margin-bottom: 6px;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.16em;
}

.library-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 36px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: 0.01em;
  color: var(--ink);
}

.library-search {
  flex: 0 0 280px;
  width: 280px;

  :deep(.base-input) {
    min-height: 40px;
    background: var(--paper-raised);
  }
}

.library-meta {
  display: flex;
  justify-content: flex-end;
  margin-top: 14px;

  &__count {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.5;
  }
}

.library-list,
.search-results {
  margin-top: 22px;
}

.results-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
}

.results-count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
}

.text-action {
  padding: 4px 0;
  border: 0;
  border-bottom: 1px solid transparent;
  background: transparent;
  color: var(--green);
  font-size: 12px;
  cursor: pointer;

  &:hover {
    border-bottom-color: var(--green);
  }
}

.library-empty,
.library-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  padding: 64px 16px;
  text-align: center;

  &__title {
    font-family: var(--font-serif);
    font-size: 19px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--ink);
  }
}

.library-error {
  margin-top: 22px;
  padding: 48px 16px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper-raised);

  &__icon {
    width: 22px;
    height: 22px;
    color: var(--red);
  }
}

.library-skeleton {
  margin-top: 20px;
  border-top: 1px solid var(--hairline-soft);
}

.skeleton-row {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 76px;
  padding: 12px 14px;
  border-bottom: 1px solid var(--hairline-soft);
}

.skeleton-block {
  display: block;
  background: var(--paper-sunken);
}

.skeleton-cover {
  flex: 0 0 36px;
  width: 36px;
  height: 48px;
  border-radius: 2px 4px 4px 2px;
}

.skeleton-lines {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 9px;
  background: transparent;
}

.skeleton-line {
  display: block;
  height: 12px;
  border-radius: var(--radius-sm);
  background: var(--paper-sunken);

  &--title {
    width: min(240px, 52%);
    height: 15px;
  }

  &--meta {
    width: min(150px, 34%);
    height: 10px;
  }
}

@media (max-width: 720px) {
  .library-head {
    align-items: stretch;
    flex-direction: column;
    gap: 14px;
    padding-bottom: 16px;
  }

  .library-title {
    font-size: 30px;
  }

  .library-head__lead :deep(.back-btn) {
    width: 44px;
    height: 44px;
    margin: -6px 0 0 -10px;
  }

  .library-search {
    flex: 1 1 auto;
    width: 100%;
  }

  .library-empty {
    padding: 50px 12px;
  }

  .text-action {
    min-height: 44px;
    padding: 10px 0;
  }

  .skeleton-row {
    padding: 10px 8px;
  }
}
</style>
