<script setup lang="ts">
import type { Word } from '@/core/types'
import { BackIcon, BaseButton, Checkbox, Toast } from '@/base'
import { reactive, ref, watch } from 'vue'
import Header from '@/components/Header.vue'

type PaintMode = 'know' | 'unknown' | 'mastered'

const props = defineProps<{
  words: Word[]
}>()

export type WordMarkPickResult = {
  know: Word[]
  unknown: Word[]
  mastered: Word[]
}

const emit = defineEmits<{
  complete: [payload: WordMarkPickResult]
  back: []
}>()

const paintMode = ref<PaintMode>('know')
const marks = reactive<Record<number, PaintMode>>({})
const chooseAllIndexes = ref<number[]>([])
const chooseAllMode = ref<PaintMode | null>(null)

const modeLabels: Record<PaintMode, string> = {
  know: '我认识',
  unknown: '不认识',
  mastered: '已掌握',
}

/** 与当前顶部模式同色则取消标记，否则设为当前模式。 */
function onWordClick(index: number) {
  if (index < 0 || index >= props.words.length) return
  if (marks[index] === paintMode.value) {
    delete marks[index]
    return
  }
  marks[index] = paintMode.value
}

function rowClass(index: number) {
  const m = marks[index]
  if (!m) return 'mark-none'
  return {
    know: 'mark-know',
    unknown: 'mark-unknown',
    mastered: 'mark-mastered',
  }[m]
}

function buildUnknownList(): Word[] {
  const usedKnow = props.words.some((_, i) => marks[i] === 'know')
  const usedMastered = props.words.some((_, i) => marks[i] === 'mastered')
  const usedUnknown = props.words.some((_, i) => marks[i] === 'unknown')

  const branchSimple = !usedUnknown && !(usedKnow && usedMastered)

  return props.words.filter((_, i) => {
    const m = marks[i]
    if (branchSimple) return m == null
    return m == null || m === 'unknown'
  })
}

function buildThreeLists(): WordMarkPickResult {
  return {
    know: props.words.filter((_, i) => marks[i] === 'know'),
    unknown: buildUnknownList(),
    mastered: props.words.filter((_, i) => marks[i] === 'mastered'),
  }
}

function onComplete() {
  emit('complete', buildThreeLists())
}

function resetChooseAll() {
  chooseAllIndexes.value = []
  chooseAllMode.value = null
}

function chooseAll() {
  if (chooseAllMode.value) {
    const selectedMode = chooseAllMode.value
    chooseAllIndexes.value.forEach(index => {
      if (marks[index] === selectedMode) delete marks[index]
    })
    resetChooseAll()
    return
  }

  const selectedIndexes: number[] = []
  props.words.forEach((_, index) => {
    if (marks[index] != null) return
    marks[index] = paintMode.value
    selectedIndexes.push(index)
  })
  if (!selectedIndexes.length) {
    Toast.info('所有单词均已标记')
    return
  }
  chooseAllIndexes.value = selectedIndexes
  chooseAllMode.value = paintMode.value
}

watch(paintMode, resetChooseAll)
</script>

<template>
  <div class="word-mark-pick-list">
    <header class="mark-head">
      <button type="button" class="mark-back" aria-label="返回" @click="emit('back')">
        <IconFluentArrowLeft16Regular width="18" aria-hidden="true" />
      </button>
      <div class="mark-head__text">
        <span class="mark-eyebrow">QUICK MARK</span>
        <h1 class="mark-title">批量标记</h1>
      </div>
    </header>

    <p class="mark-desc">
      先选择分类，再点击单词进行标记；再次点击相同分类可取消，切换分类后点击可直接改标。
      <b>未标记和标为“不认识”的单词将进入后续练习。</b>
    </p>

    <div class="mark-panel">
      <div class="mark-bar">
        <div class="mark-modes" role="group" aria-label="当前标记">
          <span class="mark-modes__label">当前标记</span>
          <button
            v-for="mode in ['know', 'unknown', 'mastered'] as const"
            :key="mode"
            type="button"
            class="mode-btn"
            :class="{ active: paintMode === mode, [mode]: true }"
            :aria-pressed="paintMode === mode"
            @click="paintMode = mode"
          >
            {{ modeLabels[mode] }}
          </button>
        </div>
        <BaseButton type="info" size="small" @click="chooseAll">
          {{ chooseAllMode ? '取消全选' : '全选' }}
        </BaseButton>
      </div>

      <p class="mark-tip">
        省时技巧：先标记数量较少的一类，再切换到多数类别点击“全选”，即可补齐未标记单词；再次点击可撤销本次全选，已有标记不会被覆盖。
      </p>

      <div class="word-grid" role="group" aria-label="单词列表">
        <button
          v-for="(item, index) in words"
          :key="index"
          type="button"
          class="word-chip"
          :class="rowClass(index)"
          :aria-pressed="marks[index] != null"
          @click="onWordClick(index)"
        >
          <span class="word-text">{{ item.word }}</span>
        </button>
      </div>
    </div>

    <div class="mark-actions">
      <BaseButton type="primary" size="large" @click="onComplete">完成标记</BaseButton>
    </div>
  </div>
</template>

<style scoped lang="scss">
.word-mark-pick-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 44rem;
  margin: 0 auto;
  padding: 8px 0 24px;
  box-sizing: border-box;
  color: var(--ink);
}

.mark-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.mark-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }
}

.mark-head__text {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.mark-eyebrow {
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 10px;
  font-weight: 500;
  letter-spacing: 0.14em;
}

.mark-title {
  margin: 0;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.35;
}

.mark-desc {
  margin: 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.7;

  b {
    color: var(--ink);
    font-weight: 500;
  }
}

.mark-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  padding: 16px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sheet);
}

.mark-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.mark-modes {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.mark-modes__label {
  margin-right: 2px;
  color: var(--ink-faint);
  font-size: 12px;
}

.mode-btn {
  min-height: 34px;
  padding: 4px 12px;
  border: 1px solid var(--hairline);
  border-radius: 999px;
  background: transparent;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.4;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  &.active {
    font-weight: 500;
  }

  &.know.active {
    background: var(--green-wash);
    border-color: color-mix(in srgb, var(--green) 35%, transparent);
    color: var(--green);
  }

  &.unknown.active {
    background: var(--red-wash);
    border-color: color-mix(in srgb, var(--red) 35%, transparent);
    color: var(--red);
  }

  &.mastered.active {
    background: var(--amber-wash);
    border-color: color-mix(in srgb, var(--amber) 35%, transparent);
    color: var(--amber);
  }
}

.mark-tip {
  margin: 0;
  padding: 8px 10px;
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.65;
}

.word-grid {
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 8px;
  flex: 1;
  min-height: 120px;
  max-height: min(44vh, 420px);
  overflow: auto;
  padding: 2px;
  -webkit-overflow-scrolling: touch;
}

.word-chip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  max-width: 100%;
  min-height: 36px;
  padding: 6px 12px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  background: var(--paper);
  color: var(--ink);
  cursor: pointer;
  user-select: none;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;

  .word-text {
    font-family: var(--font-en);
    font-size: 15px;
    line-height: 1.4;
    white-space: normal;
    word-break: break-word;
    overflow-wrap: anywhere;
  }

  &.mark-none:hover {
    background: var(--paper-hover);
    border-color: var(--ink-faint);
  }

  &.mark-know {
    background: var(--green-wash);
    border-color: color-mix(in srgb, var(--green) 35%, transparent);

    .word-text {
      color: var(--green);
      font-weight: 500;
    }
  }

  &.mark-unknown {
    background: var(--red-wash);
    border-color: color-mix(in srgb, var(--red) 35%, transparent);

    .word-text {
      color: var(--red);
      font-weight: 500;
    }
  }

  &.mark-mastered {
    background: var(--amber-wash);
    border-color: color-mix(in srgb, var(--amber) 35%, transparent);

    .word-text {
      color: var(--amber);
      font-weight: 500;
    }
  }
}

.mark-actions {
  display: flex;
  justify-content: center;
  padding-top: 2px;
}

@media (max-width: 720px) {
  .word-mark-pick-list {
    padding-top: 0;
  }

  .mark-back {
    width: 44px;
    height: 44px;
  }

  .mode-btn {
    min-height: 44px;
  }

  .word-chip {
    min-height: 44px;
  }

  .mark-actions :deep(.base-button) {
    width: 100%;
  }
}

@media (prefers-reduced-motion: reduce) {
  .mark-back,
  .mode-btn,
  .word-chip {
    transition-duration: 0.01ms;
  }
}
</style>
