<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import BaseInput from './BaseInput.vue'

interface IProps {
  currentPage?: number
  pageSize?: number
  pageSizes?: number[]
  layout?: string
  total: number
  hideOnSinglePage?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  currentPage: 1,
  pageSize: 10,
  pageSizes: () => [10, 20, 30, 40, 50, 100],
  layout: 'prev, pager, next',
  hideOnSinglePage: false,
})

const emit = defineEmits<{
  'update:currentPage': [val: number]
  'update:pageSize': [val: number]
  'size-change': [val: number]
  'current-change': [val: number]
}>()

const internalCurrentPage = ref(props.currentPage)
const jumpTarget = $ref('')
const internalPageSize = ref(props.pageSize)

watch(
  () => props.currentPage,
  val => {
    internalCurrentPage.value = Math.max(1, Number(val) || 1)
  }
)

watch(
  () => props.pageSize,
  val => {
    internalPageSize.value = Math.max(1, Number(val) || 10)
  }
)

// 计算总页数
const pageCount = computed(() => {
  return Math.max(1, Math.ceil(props.total / internalPageSize.value))
})

// 可用于显示的页码数量，会根据容器宽度动态计算
const availablePagerCount = ref(5) // 默认值

// 是否显示分页
const shouldShow = computed(() => {
  return props.hideOnSinglePage ? pageCount.value > 1 : true
})

// 处理页码变化
function jumpPage(val: number) {
  if (Number(val) > pageCount.value) val = pageCount.value
  if (Number(val) <= 0) val = 1
  internalCurrentPage.value = val
  emit('update:currentPage', Number(val))
  emit('current-change', Number(val))
}

function jumpToTarget() {
  let d = Number(jumpTarget)
  if (d > pageCount.value) {
    // 这里如果目标值大于页码，那么将目标值作为下标计算，计算出对应的页码再跳转
    // 按目标值-1整除每页数量，定位属于第几页
    let page = Math.floor((d - 1) / internalPageSize.value) + 1
    jumpPage(page)
  } else {
    jumpPage(d)
  }
}

// 处理每页条数变化
function handleSizeChange(val: number) {
  internalPageSize.value = val
  emit('update:pageSize', val)
  emit('size-change', val)

  // 重新计算可用页码数量
  calculateAvailablePagerCount()

  // 重新计算当前页，确保当前页在有效范围内
  const newPageCount = Math.ceil(props.total / val)
  if (internalCurrentPage.value > newPageCount) {
    internalCurrentPage.value = newPageCount
    emit('update:currentPage', newPageCount)
    emit('current-change', newPageCount)
  }
}

// 计算可用宽度并更新页码数量
function calculateAvailablePagerCount() {
  // 在下一个渲染周期执行，确保DOM已更新
  setTimeout(() => {
    const paginationEl = document.querySelector('.pagination') as HTMLElement
    if (!paginationEl) return

    const containerWidth = paginationEl.offsetWidth
    const buttonWidth = 38 // 按钮宽度（包括margin）
    const availableWidth = containerWidth - 120 // 减去其他元素占用的空间（前后按钮等）

    // 计算可以显示多少个页码按钮
    const maxPagers = Math.max(3, Math.floor(availableWidth / buttonWidth) - 2) // 减2是因为第一页和最后一页始终显示
    availablePagerCount.value = maxPagers
  }, 0)
}

// 监听窗口大小变化
onMounted(() => {
  window.addEventListener('resize', calculateAvailablePagerCount)
  // 初始计算
  calculateAvailablePagerCount()
})

// 组件卸载时移除监听器
onUnmounted(() => {
  window.removeEventListener('resize', calculateAvailablePagerCount)
})

// 上一页
function prev() {
  const newPage = internalCurrentPage.value - 1
  if (newPage >= 1) {
    jumpPage(newPage)
  }
}

// 下一页
function next() {
  const newPage = internalCurrentPage.value + 1
  if (newPage <= pageCount.value) {
    jumpPage(newPage)
  }
}
</script>

<template>
  <div class="pagination" v-if="shouldShow">
    <div class="pagination-container">
      <!-- 总数 -->
      <span v-if="layout.includes('total')" class="total"> {{ $t('total') }} {{ total }} {{ $t('total_items') }} </span>
      <!-- 上一页 -->
      <button
        type="button"
        class="btn-prev"
        :aria-label="$t('previous_page')"
        :title="$t('previous_page')"
        :disabled="internalCurrentPage <= 1"
        @click="prev"
      >
        <IconFluentChevronLeft20Regular aria-hidden="true" />
      </button>

      <!-- 页码 -->
      <div class="pagination-pages">
        <div class="pagination-page-input">
          <BaseInput
            v-model="internalCurrentPage"
            :aria-label="$t('page_or_index')"
            @enter="jumpPage(internalCurrentPage)"
          />
        </div>
        <span class="page-sep">/</span>
        <span class="page-count">{{ pageCount }}</span>
      </div>

      <!-- 下一页 -->
      <button
        type="button"
        class="btn-next"
        :aria-label="$t('next_page')"
        :title="$t('next_page')"
        :disabled="internalCurrentPage >= pageCount"
        @click="next"
      >
        <IconFluentChevronRight20Regular aria-hidden="true" />
      </button>

      <!-- 每页条数选择器 -->
      <div v-if="layout.includes('sizes')" class="sizes">
        <select :value="internalPageSize" :aria-label="$t('items_per_page')" @change="handleSizeChange(Number($event.target.value))">
          <option v-for="item in pageSizes" :key="item" :value="item">{{ item }}{{ $t('items_per_page') }}</option>
        </select>
      </div>

      <div class="pagination-jump">
        <span>{{ $t('jump_to') }}</span>
        <div class="pagination-jump-input">
          <BaseInput
            :placeholder="$t('page_or_index')"
            :aria-label="$t('jump_to')"
            v-model="jumpTarget"
            @enter="jumpToTarget"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.pagination {
  display: flex;
  justify-content: flex-end;
  width: 100%;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.5;
}

.pagination-container {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 6px 8px;
  max-width: 100%;
}

.total {
  margin-right: 4px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  white-space: nowrap;
}

.btn-prev,
.btn-next {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-soft);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    opacity 0.15s ease;

  svg {
    width: 16px;
    height: 16px;
  }

  &:hover:not(:disabled) {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  &:disabled {
    opacity: 0.32;
    cursor: not-allowed;
  }
}

.pagination-pages {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 2px;
}

.pagination-page-input {
  width: 48px;

  :deep(.base-input) {
    min-height: 32px;
    padding: 0 4px;
    background: var(--paper-raised);
  }

  :deep(.inner) {
    height: 30px;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 12px;
  }
}

.page-sep,
.page-count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  white-space: nowrap;
}

.sizes {
  select {
    height: 32px;
    padding: 0 8px;
    border: 1px solid var(--hairline);
    border-radius: 6px;
    background: var(--paper-raised);
    color: var(--ink-soft);
    font-family: var(--font-ui);
    font-size: 12px;
    cursor: pointer;
    transition: border-color 0.15s ease;

    &:hover {
      border-color: var(--ink-faint);
    }

    &:focus-visible {
      outline: 2px solid var(--green);
      outline-offset: 2px;
    }
  }
}

.pagination-jump {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 4px;
  color: var(--ink-faint);
  font-size: 11.5px;
  white-space: nowrap;
}

.pagination-jump-input {
  width: 66px;

  :deep(.base-input) {
    min-height: 32px;
    padding: 0 4px;
    background: var(--paper-raised);
  }

  :deep(.inner) {
    height: 30px;
    text-align: center;
    font-family: var(--font-mono);
    font-size: 12px;

    &::placeholder {
      font-family: var(--font-ui);
      font-size: 10.5px;
    }
  }
}

@media (max-width: 720px) {
  .pagination {
    justify-content: flex-start;
  }

  .pagination-container {
    justify-content: flex-start;
    gap: 6px;
  }

  .btn-prev,
  .btn-next {
    width: 40px;
    height: 40px;
  }

  .pagination-page-input {
    width: 52px;

    :deep(.base-input) {
      min-height: 38px;
    }

    :deep(.inner) {
      height: 36px;
    }
  }

  .sizes select {
    height: 38px;
  }

  .pagination-jump {
    margin-left: 0;
  }

  .pagination-jump-input {
    width: 74px;

    :deep(.base-input) {
      min-height: 38px;
    }

    :deep(.inner) {
      height: 36px;
    }
  }
}
</style>
