<script setup lang="ts">
import { BaseButton, InputNumber, Slider, Toast } from '@/base'
import { computed, defineAsyncComponent, watch } from 'vue'
import { useBaseStore } from '@/core/stores/base.ts'
import { WordPracticeModeNameMap } from '@/core/config/env'
import { useSettingStore } from '@/core/stores/setting.ts'
import { getShufflePracticeWords, toShufflePracticeRange, type ShufflePracticeSetting } from '@/core/utils'
import { useI18n } from 'vue-i18n'
const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

const { t: $t } = useI18n()
const MIN_RANGE_WORD_COUNT = 5
const MIN_RANGE_GAP = MIN_RANGE_WORD_COUNT - 1

const props = defineProps<{
  wordPracticeMode: number
  onConfirm?: (setting: ShufflePracticeSetting) => Promise<void | boolean>
}>()

let wordPracticeMode = $computed(() => WordPracticeModeNameMap[props.wordPracticeMode])

const store = useBaseStore()
const settingStore = useSettingStore()
const model = defineModel()

let num = $ref(0)
let startNo = $ref(1)
let endNo = $ref(0)
let showRangeInput = $ref(false)
let showInsufficientDialog = $ref(false)
let requestedCount = $ref(0)
let availableCount = $ref(0)

const wordCount = $computed(() => store.sdict.words.length)
const progressNo = $computed(() => Math.min(Math.max(Number(store.sdict.lastLearnIndex) || 0, 0), wordCount))
const displayRange = $computed(() => {
  const end = Math.min(Math.max(Math.floor(Number(endNo) || 0), 0), wordCount)
  const start = end > 0 ? Math.min(Math.max(Math.floor(Number(startNo) || 1), 1), end) : 0
  return { start, end }
})
const rangeWordCount = $computed(() => (displayRange.end > 0 ? displayRange.end - displayRange.start : 0))
const sliderMinGap = $computed(() =>
  wordCount >= MIN_RANGE_WORD_COUNT && rangeWordCount >= MIN_RANGE_WORD_COUNT ? MIN_RANGE_GAP : 0
)
const rangeModel = computed<[number, number]>({
  get() {
    return [displayRange.start || 1, displayRange.end || 1]
  },
  set(value) {
    setRange(value[0], value[1])
  },
})

function getDefaultTotal(total: number) {
  if (total <= 0) return 0
  return Math.min(Math.max(Math.floor(total / 3), 1), 50, total)
}

function setDefaultRange() {
  startNo = progressNo > 0 ? 1 : wordCount > 0 ? 1 : 0
  endNo = progressNo
  num = getDefaultTotal(rangeWordCount)
}

function setRawRange(start: number, end: number) {
  if (!wordCount) {
    startNo = 0
    endNo = 0
    syncTotalWithRange()
    return
  }
  startNo = Math.min(Math.max(Math.floor(Number(start) || 1), 1), wordCount)
  endNo = Math.min(Math.max(Math.floor(Number(end) || 1), 1), wordCount)
  syncTotalWithRange()
}

function setRange(start: number, end: number, target?: 'start' | 'end') {
  if (!wordCount) {
    setRawRange(0, 0)
    return
  }

  let nextStart = Math.min(Math.max(Math.floor(Number(start) || 1), 1), wordCount)
  let nextEnd = Math.min(Math.max(Math.floor(Number(end) || 1), 1), wordCount)
  const gap = wordCount >= MIN_RANGE_WORD_COUNT ? MIN_RANGE_GAP : Math.max(wordCount - 1, 0)

  if (nextStart > nextEnd) {
    if (target === 'start') {
      nextStart = nextEnd
    } else if (target === 'end') {
      nextEnd = nextStart
    } else {
      ;[nextStart, nextEnd] = [nextEnd, nextStart]
    }
  }

  if (nextEnd - nextStart < gap) {
    if (target === 'start') {
      nextStart = nextEnd - gap
    } else {
      nextEnd = nextStart + gap
    }
  }

  if (nextStart < 1) {
    nextStart = 1
    nextEnd = Math.min(wordCount, nextStart + gap)
  }
  if (nextEnd > wordCount) {
    nextEnd = wordCount
    nextStart = Math.max(1, nextEnd - gap)
  }

  startNo = nextStart
  endNo = nextEnd
  syncTotalWithRange()
}

function syncTotalWithRange() {
  if (rangeWordCount <= 0) {
    num = 0
    return
  }
  if (!num) {
    num = getDefaultTotal(rangeWordCount)
  } else if (num > rangeWordCount) {
    num = rangeWordCount
  } else if (num < 1) {
    num = 1
  }
}

function applyRecentRange(size: number) {
  if (progressNo <= 0) {
    setRawRange(wordCount > 0 ? 1 : 0, 0)
    return
  }
  setRange(Math.max(1, progressNo - size + 1), progressNo)
}

function getSetting(total = num): ShufflePracticeSetting {
  return {
    total: Math.max(0, Math.floor(Number(total) || 0)),
    range: toShufflePracticeRange(displayRange.start, displayRange.end, wordCount),
  }
}

function getSelection(total = num) {
  const ignoreSet = [store.allIgnoreWordsSet, store.knownWordsSet][settingStore.ignoreSimpleWord ? 0 : 1]
  return getShufflePracticeWords(store.sdict.words, getSetting(total), ignoreSet)
}

async function submit(setting: ShufflePracticeSetting) {
  const res = await props.onConfirm?.(setting)
  if (res === false) return false
  model.value = false
  return true
}

async function confirm() {
  syncTotalWithRange()
  if (rangeWordCount < MIN_RANGE_WORD_COUNT) {
    Toast.warning($t('range_too_small'))
    return false
  }
  if (!num) {
    Toast.warning($t('set_random_count'))
    return false
  }

  const result = getSelection()
  if (!result.available) {
    Toast.warning($t('no_available_words'))
    return false
  }

  if (result.available < result.total) {
    requestedCount = result.total
    availableCount = result.available
    showInsufficientDialog = true
    return false
  }

  return props.onConfirm?.(getSetting(result.total))
}

async function continueWithAvailable() {
  return submit(getSetting(availableCount))
}

watch(
  () => model.value,
  n => {
    if (n) {
      showRangeInput = false
      showInsufficientDialog = false
      setDefaultRange()
    }
  }
)

watch(
  () => rangeWordCount,
  () => syncTotalWithRange()
)
</script>

<template>
  <Dialog
    v-model="model"
    :title="$t('mode_settings_title', { mode: wordPracticeMode })"
    :footer="true"
    :padding="true"
    :onConfirm="confirm"
  >
    <div class="shuffle-dialog">
      <div class="shuffle-intro">
        <div class="shuffle-intro__dict">
          <div class="eyebrow">{{ wordPracticeMode }}</div>
          <div class="shuffle-dict-name">{{ store.sdict.name }}</div>
        </div>
        <div class="shuffle-intro__stats">
          <div class="intro-stat">
            <span class="intro-stat__label">{{ $t('random_range') }}</span>
            <span class="intro-stat__value">{{ startNo }}<small>–</small>{{ endNo }}</span>
          </div>
          <span class="intro-rule" aria-hidden="true"></span>
          <div class="intro-stat">
            <span class="intro-stat__label">{{ $t('random_count') }}</span>
            <span class="intro-stat__value">{{ num }}<small>{{ $t('word_unit') }}</small></span>
          </div>
        </div>
      </div>

      <section class="shuffle-group">
        <div class="shuffle-row-head">
          <span class="shuffle-label">{{ $t('random_count') }}</span>
        </div>
        <Slider
          v-model="num"
          show-input
          show-text
          :min="rangeWordCount ? 1 : 0"
          :max="rangeWordCount"
          :step="1"
        />
      </section>

      <section class="shuffle-group">
        <div class="shuffle-row-head">
          <span class="shuffle-label">{{ $t('random_range') }}</span>
          <button
            type="button"
            class="range-input-toggle"
            :class="{ 'is-open': showRangeInput }"
            :aria-expanded="showRangeInput"
            @click="showRangeInput = !showRangeInput"
          >
            <span>{{ $t('range_input') }}</span>
            <IconFluentChevronDown16Regular class="range-input-toggle__icon" aria-hidden="true" />
          </button>
        </div>

        <Slider
          v-model="rangeModel"
          range
          draggable-track
          show-text
          :min="1"
          :max="wordCount || 1"
          :step="1"
          :min-gap="sliderMinGap"
        />

        <div class="range-status" :class="{ 'is-error': rangeWordCount < MIN_RANGE_WORD_COUNT }">
          {{ $t('range_status', { start: displayRange.start || 0, end: displayRange.end || 0, count: rangeWordCount }) }}
        </div>
        <div v-if="rangeWordCount < MIN_RANGE_WORD_COUNT" class="range-warning">{{ $t('range_too_small') }}</div>

        <div v-if="showRangeInput" class="range-inputs">
          <span class="range-inputs__label">{{ $t('start') }}</span>
          <InputNumber
            :min="wordCount ? 1 : 0"
            :max="wordCount"
            :model-value="startNo"
            @update:model-value="value => setRange(Number(value), endNo, 'start')"
          />
          <span class="range-inputs__sep" aria-hidden="true">–</span>
          <span class="range-inputs__label">{{ $t('end') }}</span>
          <InputNumber
            :min="wordCount ? 1 : 0"
            :max="wordCount"
            :model-value="endNo"
            @update:model-value="value => setRange(startNo, Number(value), 'end')"
          />
        </div>
      </section>

      <section class="shuffle-group shuffle-group--last">
        <span class="shuffle-label">{{ $t('quick_select') }}</span>
        <div class="quick-buttons">
          <BaseButton
            v-for="size in [500, 300, 100]"
            :key="size"
            type="info"
            size="small"
            @click="applyRecentRange(size)"
          >
            {{ $t('recent_words', { count: size }) }}
          </BaseButton>
        </div>
      </section>
    </div>
  </Dialog>

  <Dialog
    v-model="showInsufficientDialog"
    :title="$t('insufficient_title')"
    :footer="true"
    :padding="true"
    :confirm-button-text="$t('continue_action')"
    :cancel-button-text="$t('cancel')"
    :onConfirm="continueWithAvailable"
  >
    <div class="insufficient-dialog">
      <div class="insufficient-stats">
        <div class="insufficient-stat">
          <span class="insufficient-stat__label">{{ $t('available_words') }}</span>
          <span class="insufficient-stat__value">{{ availableCount }}</span>
        </div>
        <span class="insufficient-rule" aria-hidden="true"></span>
        <div class="insufficient-stat">
          <span class="insufficient-stat__label">{{ $t('requested_words') }}</span>
          <span class="insufficient-stat__value insufficient-stat__value--muted">{{ requestedCount }}</span>
        </div>
      </div>
      <p class="insufficient-note">{{ $t('insufficient_note') }}</p>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.shuffle-dialog {
  width: min(560px, calc(100vw - 64px));
  color: var(--ink);
}

.shuffle-intro {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--hairline-soft);
}

.shuffle-intro__dict {
  min-width: 0;
  flex: 1;
}

.eyebrow {
  margin-bottom: 4px;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.14em;
}

.shuffle-dict-name {
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.shuffle-intro__stats {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}

.intro-stat {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;

  &__label {
    color: var(--ink-faint);
    font-size: 10.5px;
    line-height: 1.5;
    letter-spacing: 0.04em;
  }

  &__value {
    display: inline-flex;
    align-items: baseline;
    gap: 2px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 24px;
    line-height: 1;
    white-space: nowrap;
    font-variant-numeric: lining-nums;

    small {
      color: var(--ink-faint);
      font-family: var(--font-ui);
      font-size: 11px;
      font-weight: 400;
    }
  }
}

.intro-rule {
  width: 1px;
  height: 30px;
  background: var(--hairline);
}

.shuffle-group {
  padding: 16px 0;
  border-bottom: 1px solid var(--hairline-soft);

  &--last {
    padding-bottom: 4px;
    border-bottom: 0;
  }
}

.shuffle-row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.shuffle-label {
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.5;
}

.range-input-toggle {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin: 0;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
  transition: color 0.15s ease;

  &__icon {
    width: 14px;
    height: 14px;
    transition: transform 0.18s ease;
  }

  &:hover,
  &.is-open {
    color: var(--green);
  }

  &.is-open &__icon {
    transform: rotate(180deg);
  }
}

.range-status {
  margin-top: 8px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.55;

  &.is-error {
    color: var(--red);
  }
}

.range-warning {
  margin-top: 2px;
  color: var(--red);
  font-size: 11.5px;
  line-height: 1.55;
}

.range-inputs {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-md);
  background: var(--paper);

  &__label {
    color: var(--ink-faint);
    font-size: 11.5px;
  }

  &__sep {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 12px;
  }
}

.quick-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  :deep(.base-button) {
    height: 34px;
    padding: 0 12px;
    font-size: 12px;
  }
}

.insufficient-dialog {
  width: min(380px, calc(100vw - 64px));
  color: var(--ink);
}

.insufficient-stats {
  display: flex;
  align-items: stretch;
  gap: 18px;
}

.insufficient-stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;

  &__label {
    color: var(--ink-faint);
    font-size: 11px;
    line-height: 1.5;
    letter-spacing: 0.1em;
  }

  &__value {
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 34px;
    line-height: 1.05;
    font-variant-numeric: lining-nums;

    &--muted {
      color: var(--ink-soft);
    }
  }
}

.insufficient-rule {
  width: 1px;
  background: var(--hairline);
}

.insufficient-note {
  margin: 14px 0 0;
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.6;
}

@media (max-width: 720px) {
  .shuffle-dialog,
  .insufficient-dialog {
    width: 100%;
  }

  .shuffle-intro {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }

  .shuffle-intro__stats {
    width: 100%;
    justify-content: flex-start;
    gap: 20px;
  }

  .intro-stat {
    align-items: flex-start;
  }

  .range-input-toggle {
    min-height: 40px;
    padding: 8px 2px;
  }

  .quick-buttons {
    gap: 8px;

    :deep(.base-button) {
      flex: 1 1 auto;
      min-height: 44px;
    }
  }
}
</style>
