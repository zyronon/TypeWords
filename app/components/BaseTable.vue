<script setup lang="ts">
import { computed, h, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { BaseButton, BaseInput, Checkbox, DeleteIcon, PopConfirm, Pagination } from '@/base'
import { debounce } from '@/core/utils'
import { Sort } from '@/core/types'

const { t: $t } = useI18n()

const props = withDefaults(
  defineProps<{
    loading?: boolean
    showToolbar?: boolean
    showCheckbox?: boolean
    showPagination?: boolean
    exportXlsxLoading?: boolean
    exportJsonLoading?: boolean
    request?: Function
    list?: any[]
    /** 只读模式：禁用所有写操作，hover 时显示 readonlyTip */
    readonly?: boolean
    readonlyTip?: string
  }>(),
  {
    loading: true,
    showCheckbox: false,
    showToolbar: true,
    showPagination: true,
    exportXlsxLoading: false,
    exportJsonLoading: false,
    readonly: false,
    readonlyTip: '',
  }
)

const emit = defineEmits<{
  add: []
  click: [{ item: any; index: number }]
  import: []
  exportXlsx: []
  exportJson: []
  del: [ids: number[]]
  sort: [type: Sort, pageNo: number, pageSize: number]
}>()

const listRef = ref<HTMLElement | null>(null)
const showBatch = ref(false)
const selectIds = ref<any[]>([])
const loading2 = ref(false)
const loadError = ref(false)
let requestToken = 0

const params = reactive({
  pageNo: 1,
  pageSize: 50,
  total: props.list?.length ?? 0,
  list: (props.list ?? []) as any[],
  searchKey: '',
})

const searchInput = ref('')
const openMenu = ref<'sort' | 'more' | null>(null)
const sortMenuRef = ref<HTMLElement | null>(null)
const moreMenuRef = ref<HTMLElement | null>(null)
const sortTriggerRef = ref<HTMLButtonElement | null>(null)
const moreTriggerRef = ref<HTMLButtonElement | null>(null)
const moreMenuItems: Array<{ key: 'import' | 'exportXlsx' | 'exportJson'; labelKey: string; icon: string }> = [
  { key: 'import', labelKey: 'import', icon: 'import' },
  { key: 'exportXlsx', labelKey: 'export_as_xlsx', icon: 'xlsx' },
  { key: 'exportJson', labelKey: 'export_as_json', icon: 'json' },
]

const selectAll = computed(() => {
  if (!params.list.length) return false
  return params.list.every(item => selectIds.value.includes(item.id))
})

function renderCheckbox(item: any) {
  return h(Checkbox, {
    modelValue: selectIds.value.includes(item.id),
    'onUpdate:modelValue': () => toggleSelect(item),
    'aria-label': String(item.word ?? item.name ?? ''),
  })
}

function scrollToBottom() {
  nextTick(() => listRef.value?.scrollTo({ top: listRef.value.scrollHeight, behavior: 'smooth' }))
}

function scrollToTop() {
  nextTick(() => listRef.value?.scrollTo({ top: 0 }))
}

function scrollToItem(index: number) {
  nextTick(() => {
    const el = listRef.value?.children?.[index] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}

function toggleSelect(item: any) {
  const index = selectIds.value.findIndex(id => id === item.id)
  if (index > -1) selectIds.value.splice(index, 1)
  else selectIds.value.push(item.id)
}

function toggleSelectAll() {
  if (selectAll.value) {
    selectIds.value = []
  } else {
    selectIds.value = params.list.map(item => item.id)
  }
}

function closeBatch() {
  showBatch.value = false
  selectIds.value = []
}

function toggleBatch() {
  if (props.readonly) return
  if (showBatch.value) closeBatch()
  else showBatch.value = true
}

function handleBatchDel() {
  emit('del', [...selectIds.value])
  selectIds.value = []
  showBatch.value = false
}

const runSearch = debounce((val: string) => {
  params.pageNo = 1
  params.searchKey = val.trim()
  getData()
}, 260)

function onSearchInput(val: string) {
  searchInput.value = val ?? ''
  if (!String(val ?? '').trim()) {
    params.pageNo = 1
    params.searchKey = ''
    getData()
    return
  }
  runSearch(String(val ?? ''))
}

function clearSearch() {
  searchInput.value = ''
  params.pageNo = 1
  params.searchKey = ''
  getData()
}

async function getData() {
  if (props.request) {
    const token = ++requestToken
    loading2.value = true
    loadError.value = false
    try {
      const res = await props.request(params)
      if (token !== requestToken) return
      params.list = res?.list ?? []
      params.total = res?.total ?? 0
    } catch (error) {
      if (token !== requestToken) return
      console.error('Failed to load table data', error)
      params.list = []
      params.total = 0
      loadError.value = true
    } finally {
      if (token === requestToken) loading2.value = false
    }
  } else {
    params.list = props.list ?? []
    params.total = props.list?.length ?? 0
  }
}

function handlePageNo(e: number | string) {
  const nextPage = Math.max(1, Number(e) || 1)
  params.pageNo = nextPage
  getData()
  scrollToTop()
}

function handlePageSize(e: number) {
  const nextSize = Math.max(1, Number(e) || 50)
  params.pageSize = nextSize
  params.pageNo = 1
  getData()
}

function sort(type: Sort) {
  if ([Sort.reverse, Sort.random].includes(type)) {
    emit('sort', type, params.pageNo, params.pageSize)
  } else {
    emit('sort', type, 1, params.total)
  }
  closeMenu()
}

function toggleMenu(menu: 'sort' | 'more') {
  openMenu.value = openMenu.value === menu ? null : menu
  nextTick(() => {
    const target = menu === 'sort' ? sortMenuRef.value : moreMenuRef.value
    target?.querySelector<HTMLElement>('button:not([disabled])')?.focus({ preventScroll: true })
  })
}

function closeMenu(restoreFocus = false) {
  if (!openMenu.value) return
  const menu = openMenu.value
  openMenu.value = null
  if (restoreFocus) {
    nextTick(() => (menu === 'sort' ? sortTriggerRef.value : moreTriggerRef.value)?.focus({ preventScroll: true }))
  }
}

function onMenuKeydown(e: KeyboardEvent, menu: 'sort' | 'more') {
  if (e.key === 'Escape') {
    e.preventDefault()
    closeMenu(true)
    return
  }
  if (e.key === 'Tab') {
    closeMenu(false)
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
  const root = menu === 'sort' ? sortMenuRef.value : moreMenuRef.value
  const items = Array.from(root?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])
  if (!items.length) return
  e.preventDefault()
  const current = items.indexOf(document.activeElement as HTMLButtonElement)
  let next = current
  if (e.key === 'ArrowDown') next = current < 0 ? 0 : (current + 1) % items.length
  else if (e.key === 'ArrowUp') next = current <= 0 ? items.length - 1 : current - 1
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = items.length - 1
  items[next]?.focus({ preventScroll: true })
}

function triggerMore(key: 'import' | 'exportXlsx' | 'exportJson') {
  closeMenu()
  if (key === 'import') {
    if (!props.readonly) emit('import')
  } else if (key === 'exportXlsx') emit('exportXlsx')
  else emit('exportJson')
}

function isMoreDisabled(key: 'import' | 'exportXlsx' | 'exportJson') {
  if (key === 'import') return props.readonly || !params.list.length
  if (key === 'exportXlsx') return props.exportXlsxLoading || !params.list.length
  if (key === 'exportJson') return props.exportJsonLoading || !params.list.length
  return false
}

function onDocumentClick(e: MouseEvent) {
  if (!openMenu.value) return
  const target = e.target as Element | null
  if (target?.closest?.('.toolbar-menu')) return
  closeMenu()
}

function onDocumentKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && openMenu.value) closeMenu(true)
}

watch(
  () => props.list,
  value => {
    if (props.request) return
    params.list = value ?? []
    params.total = value?.length ?? 0
  }
)

onMounted(() => {
  getData()
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})

defineExpose({ scrollToBottom, scrollToTop, scrollToItem, getData })
</script>

<template>
  <div class="base-table">
    <div v-if="showToolbar" class="table-toolbar">
      <div class="toolbar-main">
        <div class="toolbar-meta">
          <span class="toolbar-count">{{ params.total }}</span>
          <span class="toolbar-unit">{{ $t('total_items') }}</span>
        </div>

        <div class="toolbar-main-actions">
          <BaseButton
            v-if="!readonly"
            type="primary"
            size="small"
            class="add-word-btn"
            @click="emit('add')"
          >
            <IconFluentAdd16Regular aria-hidden="true" />
            <span>{{ $t('add_word') }}</span>
          </BaseButton>
          <BaseButton v-else type="info" size="small" disabled :title="readonlyTip">
            <IconFluentAdd16Regular aria-hidden="true" />
            <span>{{ $t('add_word') }}</span>
          </BaseButton>
        </div>
      </div>

      <div class="toolbar-tools-row">
        <div class="toolbar-search">
          <BaseInput
            :model-value="searchInput"
            clearable
            :placeholder="$t('search_word_placeholder')"
            :aria-label="$t('search_word_placeholder')"
            @update:model-value="onSearchInput"
          >
            <template #preIcon>
              <IconFluentSearch20Regular aria-hidden="true" />
            </template>
          </BaseInput>
        </div>

        <div class="toolbar-tools">
          <button
            v-if="!readonly || showBatch"
            type="button"
            class="tool-btn"
            :class="{ 'is-active': showBatch }"
            :disabled="readonly && !showBatch"
            :title="readonly ? readonlyTip : $t('batch_delete')"
            :aria-label="readonly ? readonlyTip : $t('batch_delete')"
            :aria-pressed="showBatch"
            @click="toggleBatch"
          >
            <IconFluentCheckmarkSquare20Regular aria-hidden="true" />
            <span>{{ $t('batch_delete') }}</span>
          </button>

          <div class="toolbar-menu">
            <button
              ref="sortTriggerRef"
              type="button"
              class="tool-btn"
              :class="{ 'is-active': openMenu === 'sort' }"
              :disabled="readonly || !params.list.length"
              :title="readonly ? readonlyTip : $t('change_order')"
              :aria-label="readonly ? readonlyTip : $t('change_order')"
              aria-haspopup="menu"
              :aria-expanded="openMenu === 'sort'"
              @click="toggleMenu('sort')"
            >
              <IconFluentArrowSort20Regular aria-hidden="true" />
              <span>{{ $t('change_order') }}</span>
            </button>
            <Transition name="toolbar-pop">
              <div
                v-if="openMenu === 'sort'"
                ref="sortMenuRef"
                class="toolbar-popover"
                role="menu"
                :aria-label="$t('list_order_setting')"
                @keydown="onMenuKeydown($event, 'sort')"
              >
                <div class="popover-title">{{ $t('list_order_setting') }}</div>
                <button type="button" role="menuitem" class="popover-item" @click="sort(Sort.reverse)">
                  <IconFluentArrowSwap20Regular aria-hidden="true" />
                  <span>{{ $t('reverse_current_page') }}</span>
                </button>
                <button type="button" role="menuitem" class="popover-item" @click="sort(Sort.reverseAll)">
                  <IconFluentArrowSortUp20Regular aria-hidden="true" />
                  <span>{{ $t('reverse_all') }}</span>
                </button>
                <div class="popover-divider"></div>
                <button type="button" role="menuitem" class="popover-item" @click="sort(Sort.random)">
                  <IconFluentArrowShuffle20Regular aria-hidden="true" />
                  <span>{{ $t('random_current_page') }}</span>
                </button>
                <button type="button" role="menuitem" class="popover-item" @click="sort(Sort.randomAll)">
                  <IconFluentArrowShuffle20Regular aria-hidden="true" />
                  <span>{{ $t('random_all') }}</span>
                </button>
              </div>
            </Transition>
          </div>

          <div class="toolbar-menu">
            <button
              ref="moreTriggerRef"
              type="button"
              class="tool-btn tool-btn--icon"
              :class="{ 'is-active': openMenu === 'more' }"
              :disabled="!params.list.length && !readonly"
              :title="$t('more_actions')"
              :aria-label="$t('more_actions')"
              aria-haspopup="menu"
              :aria-expanded="openMenu === 'more'"
              @click="toggleMenu('more')"
            >
              <IconFluentMoreHorizontal20Regular aria-hidden="true" />
            </button>
            <Transition name="toolbar-pop">
              <div
                v-if="openMenu === 'more'"
                ref="moreMenuRef"
                class="toolbar-popover toolbar-popover--right"
                role="menu"
                :aria-label="$t('more_actions')"
                @keydown="onMenuKeydown($event, 'more')"
              >
                <button
                  v-for="item in moreMenuItems"
                  :key="item.key"
                  type="button"
                  role="menuitem"
                  class="popover-item"
                  :disabled="isMoreDisabled(item.key)"
                  :title="item.key === 'import' && readonly ? readonlyTip : undefined"
                  @click="triggerMore(item.key)"
                >
                  <IconEosIconsLoading
                    v-if="
                      (item.key === 'exportXlsx' && exportXlsxLoading) ||
                      (item.key === 'exportJson' && exportJsonLoading)
                    "
                    class="popover-spinner"
                    width="16"
                    aria-hidden="true"
                  />
                  <IconFluentArrowDownload20Regular v-else-if="item.key !== 'import'" aria-hidden="true" />
                  <IconFluentArrowUpload20Regular v-else aria-hidden="true" />
                  <span>{{ $t(item.labelKey) }}</span>
                </button>
              </div>
            </Transition>
          </div>
        </div>
      </div>

      <div v-if="showBatch" class="batch-bar">
        <label class="batch-check">
          <Checkbox
            :model-value="selectAll"
            :disabled="!params.list.length"
            @update:model-value="toggleSelectAll"
          />
          <span>{{ $t('select_all') }}</span>
        </label>
        <span class="batch-count">{{ selectIds.length }} / {{ params.total }}</span>
        <PopConfirm v-if="selectIds.length" :title="$t('confirm_delete_selected')" @confirm="handleBatchDel">
          <button type="button" class="batch-delete">
            <DeleteIcon aria-hidden="true" />
            <span>{{ $t('delete') }}</span>
            <i>{{ selectIds.length }}</i>
          </button>
        </PopConfirm>
        <button type="button" class="batch-cancel" @click="closeBatch">{{ $t('cancel') }}</button>
      </div>
    </div>

    <div class="table-body">
      <div v-if="loading2" class="table-skeleton" aria-busy="true" aria-live="polite">
        <span class="sr-only">{{ $t('loading') }}</span>
        <div v-for="n in 6" :key="n" class="skeleton-row">
          <span class="skeleton-line skeleton-line--index"></span>
          <span class="skeleton-line skeleton-line--word"></span>
          <span class="skeleton-line skeleton-line--trans"></span>
        </div>
      </div>

      <div v-else-if="loadError" class="table-state table-state--error" role="alert">
        <IconFluentErrorCircle20Regular class="table-state__icon" aria-hidden="true" />
        <div class="table-state__title">{{ $t('load_failed') }}</div>
        <BaseButton type="info" size="small" @click="getData">{{ $t('retry') }}</BaseButton>
      </div>

      <div v-else-if="!params.list.length" class="table-state">
        <div class="table-state__title">
          {{ params.searchKey ? $t('no_words_found') : $t('no_words_yet') }}
        </div>
        <button v-if="params.searchKey" type="button" class="text-btn" @click="clearSearch">
          {{ $t('clear_search') }}
        </button>
      </div>

      <div v-else ref="listRef" class="table-rows">
        <div v-for="(item, index) in params.list" :key="item.id ?? item.word ?? index" class="table-entry">
          <slot
            :checkbox="() => (showBatch ? renderCheckbox(item) : null)"
            :item="item"
            :index="params.pageSize * (params.pageNo - 1) + index + 1"
            :selected="selectIds.includes(item.id)"
            :toggle-select="() => toggleSelect(item)"
            :show-checkbox="showBatch"
          />
        </div>
      </div>
    </div>

    <div v-if="showPagination" class="table-pagination">
      <Pagination
        :current-page="params.pageNo"
        :page-size="params.pageSize"
        :page-sizes="[20, 50, 100, 200]"
        layout="total,sizes"
        :total="params.total"
        @update:current-page="handlePageNo"
        @update:page-size="handlePageSize"
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.base-table {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
  color: var(--ink);
}

.table-toolbar {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 18px 12px;
}

.toolbar-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.toolbar-meta {
  display: flex;
  align-items: baseline;
  gap: 4px;
  min-width: 0;
}

.toolbar-count {
  font-family: var(--font-en);
  font-size: 22px;
  line-height: 1;
  color: var(--ink);
  font-variant-numeric: lining-nums;
}

.toolbar-unit {
  color: var(--ink-faint);
  font-size: 11.5px;
}

.toolbar-main-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;

  :deep(.base-button) {
    height: 34px;
    padding: 0 12px;
    font-size: 12.5px;
  }
}

.toolbar-tools-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-search {
  flex: 1;
  min-width: 0;

  :deep(.base-input) {
    min-height: 36px;
    padding: 0 8px;
    background: var(--paper);
  }

  :deep(.inner) {
    height: 34px;
    font-size: 13px;
  }

  :deep(.pre-icon svg) {
    width: 16px;
    height: 16px;
  }
}

.toolbar-tools {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 8px;
  margin: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    opacity 0.15s ease;

  svg {
    width: 17px;
    height: 17px;
    flex-shrink: 0;
  }

  &:hover:not(:disabled) {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  &.is-active {
    background: var(--paper-sunken);
    color: var(--green);
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  &--icon {
    width: 34px;
    padding: 0;
  }
}

.toolbar-menu {
  position: relative;
}

.toolbar-popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  box-sizing: border-box;
  width: 208px;
  padding: 6px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);

  &--right {
    left: auto;
    right: 0;
  }
}

.popover-title {
  padding: 5px 9px 6px;
  color: var(--ink-faint);
  font-size: 10.5px;
  line-height: 1.5;
  letter-spacing: 0.1em;
}

.popover-item {
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  padding: 6px 9px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.4;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  svg {
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    color: var(--ink-faint);
  }

  &:hover:not(:disabled) {
    background: var(--paper-sunken);
    color: var(--green);

    svg {
      color: var(--green);
    }
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }
}

.popover-divider {
  height: 1px;
  margin: 5px 4px;
  background: var(--hairline-soft);
}

.popover-spinner {
  animation: table-spin 0.9s linear infinite;
}

.toolbar-pop-enter-active,
.toolbar-pop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.toolbar-pop-enter-from,
.toolbar-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.batch-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 8px 10px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-md);
  background: var(--paper);
  font-size: 12px;
  line-height: 1.5;
}

.batch-check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ink-soft);
  font-size: 12px;
}

.batch-count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
}

.batch-delete {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 10px;
  margin: 0;
  border: 1px solid var(--red);
  border-radius: 6px;
  background: transparent;
  color: var(--red);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1;
  cursor: pointer;
  transition: background-color 0.15s ease;

  svg {
    width: 15px;
    height: 15px;
  }

  i {
    font-style: normal;
    font-family: var(--font-mono);
    font-size: 10.5px;
    opacity: 0.85;
  }

  &:hover {
    background: var(--red-wash);
  }
}

.batch-cancel,
.text-btn {
  margin: 0;
  padding: 4px 2px;
  border: 0;
  border-bottom: 1px solid transparent;
  background: transparent;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
  transition:
    color 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    color: var(--green);
    border-bottom-color: var(--green);
  }
}

.table-body {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.table-rows {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 0 8px 8px;
}

.table-entry {
  border-bottom: 1px solid var(--hairline-soft);

  &:last-child {
    border-bottom: 0;
  }
}

.table-skeleton {
  padding: 4px 18px 12px;
}

.skeleton-row {
  display: flex;
  align-items: center;
  gap: 14px;
  height: 56px;
  border-bottom: 1px solid var(--hairline-soft);
}

.skeleton-line {
  display: block;
  height: 11px;
  border-radius: var(--radius-sm);
  background: var(--paper-sunken);

  &--index {
    width: 22px;
  }

  &--word {
    width: 120px;
    height: 15px;
  }

  &--trans {
    flex: 1;
    max-width: 200px;
  }
}

.table-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 220px;
  padding: 28px 16px;
  text-align: center;

  &__icon {
    width: 22px;
    height: 22px;
    color: var(--red);
  }

  &__title {
    font-family: var(--font-serif);
    font-size: 18px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--ink-faint);
  }

  &--error &__title {
    color: var(--ink);
  }
}

.table-pagination {
  flex-shrink: 0;
  padding: 10px 18px 14px;
  border-top: 1px solid var(--hairline-soft);
}

@keyframes table-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 720px) {
  .table-toolbar {
    padding: 14px 12px 10px;
  }

  .toolbar-main {
    align-items: center;
  }

  .toolbar-main-actions :deep(.base-button) {
    height: 44px;
    padding: 0 14px;
  }

  .toolbar-tools-row {
    align-items: stretch;
    flex-wrap: wrap;
  }

  .toolbar-search {
    flex: 1 1 100%;
  }

  .toolbar-tools {
    width: 100%;
    justify-content: flex-end;
    gap: 4px;
  }

  .tool-btn {
    height: 44px;
    padding: 0 10px;
    font-size: 12px;
  }

  .tool-btn--icon {
    width: 44px;
  }

  .toolbar-popover {
    width: min(220px, calc(100vw - 32px));
  }

  .popover-item {
    min-height: 44px;
    font-size: 13px;
  }

  .popover-title {
    padding-top: 8px;
  }

  .batch-delete {
    height: 40px;
    padding: 0 12px;
  }

  .batch-cancel {
    min-height: 40px;
    padding: 8px 6px;
  }

  .table-pagination {
    padding: 10px 12px 12px;
  }

  .table-rows {
    padding: 0 4px 6px;
  }

  .table-skeleton {
    padding: 4px 12px 10px;
  }
}
</style>
