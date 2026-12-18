<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useBaseStore } from '@/core/stores/base.ts'
import { useI18n } from 'vue-i18n'

const store = useBaseStore()
const { t } = useI18n()

const isVisible = ref(false)
const scrollContainer = ref<HTMLElement | null>(null)
const itemRefs = ref<(HTMLElement | null)[]>([])

const currentGroup = computed(() => {
  const total = store.groupLength || 1
  return Math.max(1, Math.min(total, Number(store.currentGroup) || 1))
})

// 计算每个组的词数
const getGroupWordCount = (groupIndex: number) => {
  const totalLength = store.sdict.length
  const perDay = store.sdict.perDayStudyNumber
  const totalGroups = store.groupLength

  // 如果是最后一组且不能被整除，则显示余数
  if (groupIndex === totalGroups && totalLength % perDay !== 0) {
    return totalLength % perDay
  }
  return perDay
}

const handleMouseEnter = () => {
  isVisible.value = true
}

const handleMouseLeave = () => {
  isVisible.value = false
}

const toggleVisible = () => {
  isVisible.value = !isVisible.value
}

// 当弹框显示时，自动滚动到选中的item
watch(isVisible, async newVal => {
  if (newVal) {
    await nextTick()
    const currentIndex = currentGroup.value - 1
    const targetItem = itemRefs.value[currentIndex]
    const container = scrollContainer.value
    if (targetItem && container) {
      const itemTop = targetItem.offsetTop
      const itemHeight = targetItem.offsetHeight
      const containerHeight = container.clientHeight
      container.scrollTo({
        top: itemTop - containerHeight / 2 + itemHeight / 2,
      })
    }
  }
})

const setItemRef = (el: HTMLElement | null, index: number) => {
  if (el) itemRefs.value[index] = el
}

const emit = defineEmits<{
  click: [value: number]
}>()
</script>

<template>
  <div class="group-picker" @mouseenter="handleMouseEnter" @mouseleave="handleMouseLeave" @keydown.esc="isVisible = false">
    <Transition name="group-pop">
      <div v-if="isVisible" class="group-pop" role="menu">
        <div ref="scrollContainer" class="group-list">
          <button
            v-for="value in store.groupLength"
            :key="value"
            :ref="el => setItemRef(el as HTMLElement, value - 1)"
            type="button"
            role="menuitemradio"
            :aria-checked="value === currentGroup"
            class="group-item"
            :class="{ 'is-active': value === currentGroup }"
            @click="emit('click', value)"
          >
            <span class="group-item__name">{{ $t('group_n', { n: value }) }}</span>
            <span class="group-item__meta">{{ getGroupWordCount(value) }} {{ $t('word_unit') }}</span>
          </button>
        </div>
      </div>
    </Transition>
    <button
      type="button"
      class="group-trigger"
      :aria-expanded="isVisible"
      aria-haspopup="menu"
      @click.stop="toggleVisible"
    >
      <span>{{ $t('group_n', { n: currentGroup }) }}</span>
      <IconFluentChevronDown16Regular class="group-trigger__icon" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped lang="scss">
.group-picker {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.group-trigger {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin: 0;
  padding: 4px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &__icon {
    width: 13px;
    height: 13px;
    transition: transform 0.18s ease;
  }

  &:hover,
  &[aria-expanded='true'] {
    color: var(--green);
    background: var(--paper-sunken);
  }

  &[aria-expanded='true'] &__icon {
    transform: rotate(180deg);
  }
}

.group-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 60;
  width: 210px;
  padding: 6px;
  box-sizing: border-box;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
}

.group-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 280px;
  overflow-y: auto;
}

.group-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  min-height: 36px;
  margin: 0;
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &__meta {
    flex-shrink: 0;
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 10.5px;
  }

  &:hover {
    background: var(--paper-sunken);
  }

  &.is-active {
    background: var(--green-wash);
    color: var(--green);
    font-weight: 600;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--green) 24%, transparent);
  }
}

.group-pop-enter-active,
.group-pop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.group-pop-enter-from,
.group-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 720px) {
  .group-trigger {
    min-height: 44px;
    padding: 8px 8px;
    font-size: 12px;
  }

  .group-item {
    min-height: 44px;
  }
}
</style>
