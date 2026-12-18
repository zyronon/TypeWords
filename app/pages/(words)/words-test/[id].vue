<script setup lang="ts">
import { computed, onUnmounted, toRaw, watch } from 'vue'
import { BaseButton, BaseIcon, Dialog, Toast, VolumeIcon } from '@/base'
import { useRoute, useRouter } from 'vue-router'
import { useBaseStore } from '@/core/stores/base.ts'
import type { Dict, Question, TaskWords, Word } from '@/core/types/types.ts'
import { _getDictDataByUrl, shuffle, useNav } from '@/core/utils'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { usePlayBeep, usePlayCorrect, usePlayWordAudio } from '@/core/hooks/sound.ts'
import { useEvents } from '@/core/utils/eventBus'
import { useDisableEventListener, useStartKeyboardEventListener } from '@/core/hooks/event.ts'
import { ShortcutKey } from '@/core/types/enum'
import { useSettingStore } from '@/core/stores/setting.ts'
import { buildQuestion } from '@/core/utils/word-test'
import TranslationList from '@/components/word/TranslationList.vue'
import { useWordOptions } from '@/core/hooks/dict.ts'
import { closeWordCollectPicker, openWordCollectPicker } from '@/core/hooks/useWordCollectPicker.ts'

interface TestAnswer {
  word: Word
  selected: Word
  correct: boolean
}

const route = useRoute()
const router = useRouter()
const base = useBaseStore()
const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const playBeep = usePlayBeep()
const playCorrect = usePlayCorrect()
const playWordAudio = usePlayWordAudio()
const { isWordCollect, toggleWordCollect } = useWordOptions()
const { nav } = useNav()

let loading = $ref(false)
let dict = $ref<Dict>()
let question = $ref<Question | null>(null)
let index = $ref(0)
let submitted = $ref(false)
let selectedIndex = $ref(-1)
let finished = $ref(false)
let showExitConfirm = $ref(false)
let initFailed = $ref(false)
let answers = $ref<TestAnswer[]>([])
let allWords: Word[] = []
let testWords: Word[] = []
let initialized = false
let initRunning = false

const currentWord = computed(() => question?.candidates[question.correctIndex]?.word)
const correctCount = computed(() => answers.filter(answer => answer.correct).length)
const wrongAnswers = computed(() => answers.filter(answer => !answer.correct))
const accuracyRate = computed(() =>
  answers.length ? Math.round((correctCount.value / answers.length) * 100) : 100
)
const progressPercent = computed(() => {
  if (!testWords.length) return 0
  return Math.min(100, ((index + (submitted ? 1 : 0)) / testWords.length) * 100)
})
const shortcutKeys = computed(() => [
  settingStore.shortcutKeyMap[ShortcutKey.ChooseA],
  settingStore.shortcutKeyMap[ShortcutKey.ChooseB],
  settingStore.shortcutKeyMap[ShortcutKey.ChooseC],
  settingStore.shortcutKeyMap[ShortcutKey.ChooseD],
])
const nextShortcutKey = computed(() => settingStore.shortcutKeyMap[ShortcutKey.WordTestingNext])
const options = ['A', 'B', 'C', 'D']

function openCollectPicker(word: Word, event: MouseEvent) {
  openWordCollectPicker(word, event.currentTarget as HTMLElement, {
    excludeDictId: dict?.id,
  })
}

function buildCurrentQuestion() {
  const word = testWords[index]
  question = word ? buildQuestion(word, allWords) : null
}

function optionClass(optIndex: number) {
  const correctIndex = question?.correctIndex
  return {
    'is-correct': submitted && optIndex === correctIndex,
    'is-wrong': submitted && optIndex === selectedIndex && optIndex !== correctIndex,
    'is-muted': submitted && optIndex !== correctIndex && optIndex !== selectedIndex,
  }
}

async function init() {
  if (initialized || initRunning) return
  initRunning = true
  try {
    let dictId: any = route.params.id
    let d = base.word.bookList.find(v => v.id === dictId)
    if (!d) d = base.sdict
    if (!d?.id) {
      await router.push('/words')
      return
    }
    if (!d.words.length && runtimeStore.editDict?.id === d.id) {
      loading = true
      try {
        const r = await _getDictDataByUrl(runtimeStore.editDict)
        d = r
      } finally {
        loading = false
      }
    }
    dict = d
    if (!dict.words.length) {
      initFailed = true
      Toast.warning('没有单词可测试！')
      return
    }
    if (runtimeStore.routeData?.taskWords) {
      const currentStudy: TaskWords = runtimeStore.routeData.taskWords
      if (currentStudy.review.length) {
        testWords = toRaw(currentStudy.review).slice()
      }
    }
    if (!testWords.length) {
      testWords = shuffle(toRaw(dict.words))
    }
    allWords = toRaw(dict.words).slice()
    index = 0
    answers = []
    finished = false
    submitted = false
    selectedIndex = -1
    buildCurrentQuestion()
    initialized = true
    if (settingStore.wordSound) playCurrentWord(false)
    Toast.info('按快捷键进行选择,例如按快捷键[' + shortcutKeys.value[0] + ']选择A', { duration: 3000 })
  } finally {
    initRunning = false
  }
}

async function retryInit() {
  initialized = false
  initFailed = false
  await init()
}

function select(i: number) {
  const q = question
  if (!q || submitted || finished) return
  const chosen = q.candidates[i]
  const correctWord = q.candidates[q.correctIndex]?.word
  if (!chosen || !correctWord) return
  selectedIndex = i
  submitted = true
  const isCorrect = i === q.correctIndex
  answers.push({ word: correctWord, selected: chosen.word, correct: isCorrect })
  if (isCorrect) {
    playCorrect()
  } else {
    playBeep()
    const temp = correctWord.word.toLowerCase()
    if (!base.wrong.words.find((v: Word) => v.word.toLowerCase() === temp)) {
      base.wrong.words.push(correctWord)
      base.wrong.length = base.wrong.words.length
    }
  }
}

function onOptionClick(i: number) {
  if (finished) return
  if (submitted) {
    const opt = question?.candidates[i]
    if (opt) playWordAudio(opt.word.word)
    return
  }
  select(i)
}

function playCurrentWord(handle = true) {
  if (!question) return
  const word = question.candidates[question.correctIndex]?.word.word
  if (word) playWordAudio(word, handle)
}

function next() {
  if (finished || !submitted) return
  closeWordCollectPicker()
  if (index + 1 >= testWords.length) {
    finished = true
    submitted = false
    selectedIndex = -1
    return
  }
  submitted = false
  selectedIndex = -1
  index++
  buildCurrentQuestion()
  if (settingStore.wordSound) playCurrentWord(false)
}

function restart() {
  closeWordCollectPicker()
  finished = false
  submitted = false
  selectedIndex = -1
  answers = []
  index = 0
  testWords = shuffle(testWords.slice())
  buildCurrentQuestion()
  if (settingStore.wordSound) playCurrentWord(false)
}

function backToWords() {
  closeWordCollectPicker()
  nav('/words')
}

function end() {
  closeWordCollectPicker()
  router.back()
}

function requestExit() {
  closeWordCollectPicker()
  if (index > 0 || submitted || answers.length > 0) {
    showExitConfirm = true
  } else {
    end()
  }
}

useDisableEventListener(() => showExitConfirm)
useStartKeyboardEventListener()

useEvents([
  [ShortcutKey.ChooseA, () => select(0)],
  [ShortcutKey.ChooseB, () => select(1)],
  [ShortcutKey.ChooseC, () => select(2)],
  [ShortcutKey.ChooseD, () => select(3)],
  [ShortcutKey.WordTestingNext, () => next()],
  [ShortcutKey.PlayWordPronunciation, () => playCurrentWord()],
])

watch(
  () => base.load,
  loaded => {
    if (loaded) void init()
  },
  { immediate: true }
)

onUnmounted(closeWordCollectPicker)
</script>

<template>
  <div class="words-test">
    <div class="test-shell">
      <template v-if="!finished">
        <header class="test-top">
          <button type="button" class="test-exit" @click="requestExit">
            <IconFluentDismiss16Regular width="15" aria-hidden="true" />
            <span>{{ $t('exit_test') }}</span>
          </button>
          <div class="test-progress">
            <span class="test-progress__count">{{ index + 1 }} / {{ testWords.length }}</span>
            <span class="test-progress__track" aria-hidden="true">
              <i :style="{ width: progressPercent + '%' }"></i>
            </span>
          </div>
        </header>

        <main v-if="question" class="test-main">
          <section class="test-question">
            <p class="test-eyebrow">{{ $t('select_meaning') }}</p>
            <div class="test-word-row">
              <h1 class="test-word">{{ currentWord?.word }}</h1>
              <VolumeIcon
                class="test-icon"
                :title="`发音(${settingStore.shortcutKeyMap[ShortcutKey.PlayWordPronunciation]})`"
                :cb="playCurrentWord"
              />
              <BaseIcon
                v-if="currentWord"
                class="test-icon"
                :class="{ 'is-on': isWordCollect(currentWord) }"
                :title="isWordCollect(currentWord) ? $t('uncollect') : $t('collect')"
                @click.stop="toggleWordCollect(currentWord)"
              >
                <IconFluentStar20Filled v-if="isWordCollect(currentWord)" aria-hidden="true" />
                <IconFluentStar20Regular v-else aria-hidden="true" />
              </BaseIcon>
              <BaseIcon
                v-if="currentWord"
                class="test-icon"
                :title="$t('collect_to_dict')"
                @click.stop="openCollectPicker(currentWord, $event)"
              >
                <IconFluentStarAdd16Regular aria-hidden="true" />
              </BaseIcon>
            </div>
          </section>

          <div class="options" role="group" :aria-label="$t('select_meaning')">
            <div
              v-for="(opt, i) in question.candidates"
              :key="i"
              class="option"
              :class="optionClass(i)"
              role="button"
              tabindex="0"
              :aria-label="`${options[i]} · ${opt.word.trans.map(t => t.cn).join('；')}`"
              @click="onOptionClick(i)"
              @keydown.enter.prevent="onOptionClick(i)"
              @keydown.space.prevent="onOptionClick(i)"
            >
              <span class="option-key">
                <span class="keycap">{{ options[i] }}</span>
                <kbd v-if="shortcutKeys[i]" class="key-hint">{{ shortcutKeys[i] }}</kbd>
              </span>

              <span class="option-content">
                <TranslationList :word="opt.word" :show-full="false" />
                <span v-if="submitted" class="option-word-row">
                  <span class="option-word">{{ opt.word.word }}</span>
                  <VolumeIcon
                    class="option-icon"
                    :title="$t('word_pronunciation')"
                    :cb="() => playWordAudio(opt.word.word)"
                    @click.stop
                  />
                  <BaseIcon
                    class="option-icon"
                    :class="{ 'is-on': isWordCollect(opt.word) }"
                    :title="isWordCollect(opt.word) ? $t('uncollect') : $t('collect')"
                    @click.stop="toggleWordCollect(opt.word)"
                  >
                    <IconFluentStar16Filled v-if="isWordCollect(opt.word)" aria-hidden="true" />
                    <IconFluentStar16Regular v-else aria-hidden="true" />
                  </BaseIcon>
                  <BaseIcon
                    class="option-icon"
                    :title="$t('collect_to_dict')"
                    @click.stop="openCollectPicker(opt.word, $event)"
                  >
                    <IconFluentStarAdd16Regular aria-hidden="true" />
                  </BaseIcon>
                </span>
              </span>

              <span
                v-if="submitted && i === question.correctIndex"
                class="option-state is-correct"
                aria-hidden="true"
              >
                <IconFluentCheckmark16Regular width="16" />
              </span>
              <span
                v-else-if="submitted && i === selectedIndex"
                class="option-state is-wrong"
                aria-hidden="true"
              >
                <IconFluentDismiss16Regular width="16" />
              </span>
            </div>
          </div>

          <div
            v-if="submitted"
            class="feedback"
            :class="selectedIndex === question.correctIndex ? 'is-correct' : 'is-wrong'"
            role="status"
            aria-live="polite"
          >
            <span class="feedback__icon" aria-hidden="true">
              <IconFluentCheckmark16Regular v-if="selectedIndex === question.correctIndex" width="15" />
              <IconFluentDismiss16Regular v-else width="15" />
            </span>
            <span class="feedback__text">
              {{ selectedIndex === question.correctIndex ? $t('answer_correct') : $t('answer_wrong') }}
              <template v-if="selectedIndex !== question.correctIndex && currentWord">
                · {{ $t('correct_answer') }}：
                <b>{{ currentWord.word }}</b>
              </template>
            </span>
          </div>

          <footer class="test-actions">
            <BaseButton
              type="primary"
              size="large"
              :disabled="!submitted"
              :keyboard="nextShortcutKey ? `${$t('shortcut')}(${nextShortcutKey})` : ''"
              @click="next"
            >
              {{ index + 1 >= testWords.length ? $t('view_result') : $t('continue_test') }}
              <span v-if="nextShortcutKey" class="action-shortcut">{{ nextShortcutKey }}</span>
            </BaseButton>
          </footer>
        </main>

        <div v-else class="test-empty">
          <template v-if="loading || !initFailed">
            <IconEosIconsLoading width="24" aria-hidden="true" />
            <span>{{ $t('loading') }}</span>
          </template>
          <template v-else>
            <p class="test-empty__title">暂无测试题目</p>
            <BaseButton type="info" @click="retryInit">重试</BaseButton>
          </template>
        </div>
      </template>

      <section v-else class="test-result" aria-live="polite">
        <header class="result-head">
          <div class="result-score" :aria-label="`${$t('correct_answers')} ${correctCount} / ${answers.length}`">
            <span class="result-score__big">{{ correctCount }}</span>
            <span class="result-score__slash">/</span>
            <span class="result-score__total">{{ answers.length }}</span>
          </div>
          <h1 class="result-title">{{ $t('test_complete') }}</h1>
          <p class="result-sub">{{ $t('accuracy_rate') }} · {{ accuracyRate }}%</p>
        </header>

        <div class="result-stats">
          <div class="result-stat">
            <span class="result-stat__value is-correct">{{ correctCount }}</span>
            <span class="result-stat__label">{{ $t('correct_answers') }}</span>
          </div>
          <div class="result-stat">
            <span class="result-stat__value is-wrong">{{ wrongAnswers.length }}</span>
            <span class="result-stat__label">{{ $t('wrong_answers') }}</span>
          </div>
          <div class="result-stat">
            <span class="result-stat__value">{{ accuracyRate }}<small>%</small></span>
            <span class="result-stat__label">{{ $t('accuracy_rate') }}</span>
          </div>
        </div>

        <footer class="result-actions">
          <BaseButton type="primary" size="large" @click="restart">
            <IconFluentArrowClockwise20Regular width="17" aria-hidden="true" />
            {{ $t('retry_test') }}
          </BaseButton>
          <BaseButton type="info" size="large" @click="backToWords">
            {{ $t('back_to_words') }}
          </BaseButton>
        </footer>

        <section class="wrong-section">
          <div class="section-head">
            <h2>{{ $t('test_wrong_list') }}</h2>
            <span class="section-count">{{ wrongAnswers.length }}</span>
          </div>
          <p v-if="!wrongAnswers.length" class="no-wrong">{{ $t('no_wrong_words') }}</p>
          <div v-else class="wrong-list">
            <div v-for="(item, i) in wrongAnswers" :key="`${item.word.word}-${i}`" class="wrong-row">
              <div class="wrong-main">
                <div class="wrong-word">{{ item.word.word }}</div>
                <div class="wrong-trans">
                  <TranslationList :word="item.word" :show-full="true" :pos-space="false" />
                </div>
                <div v-if="item.selected.word !== item.word.word" class="wrong-selected">
                  <span class="wrong-selected__label">{{ $t('your_answer') }}</span>
                  <span class="wrong-selected__word">{{ item.selected.word }}</span>
                </div>
              </div>
              <div class="wrong-actions">
                <VolumeIcon
                  class="wrong-icon"
                  :title="$t('word_pronunciation')"
                  :cb="() => playWordAudio(item.word.word)"
                />
                <BaseIcon
                  class="wrong-icon"
                  :class="{ 'is-on': isWordCollect(item.word) }"
                  :title="isWordCollect(item.word) ? $t('uncollect') : $t('collect')"
                  @click.stop="toggleWordCollect(item.word)"
                >
                  <IconFluentStar16Filled v-if="isWordCollect(item.word)" aria-hidden="true" />
                  <IconFluentStar16Regular v-else aria-hidden="true" />
                </BaseIcon>
              </div>
            </div>
          </div>
        </section>

     </section>
    </div>

    <Dialog
      v-model="showExitConfirm"
      :title="$t('exit_test')"
      :content="$t('exit_test_confirm')"
      :confirm-button-text="$t('exit_action')"
      :cancel-button-text="$t('continue_test')"
      footer
      padding
      :show-close="false"
      :on-confirm="() => true"
      @ok="end"
    />
  </div>
</template>

<style scoped lang="scss">
.words-test {
  box-sizing: border-box;
  width: 100%;
  min-height: 100vh;
  padding: 40px 24px 72px;
  background: var(--paper);
  color: var(--ink);
}

.test-shell {
  width: 100%;
  max-width: 780px;
  margin: 0 auto;
}

.test-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 40px;
}

.test-exit {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 36px;
  margin-left: -8px;
  padding: 4px 10px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  font-size: 12.5px;
  line-height: 1.4;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }
}

.test-progress {
  display: flex;
  align-items: center;
  gap: 12px;
}

.test-progress__count {
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 12.5px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.test-progress__track {
  display: block;
  width: 112px;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--paper-sunken);

  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--green);
    transition: width 0.25s ease;
  }
}

.test-main {
  display: flex;
  flex-direction: column;
}

.test-question {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.test-eyebrow {
  margin: 0 0 10px;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.5;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.test-word-row {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px;
  max-width: 100%;
}

.test-word {
  margin: 0 6px 0 0;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: clamp(40px, 7vw, 56px);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: 0.015em;
  overflow-wrap: anywhere;
}

.test-icon {
  width: 38px !important;
  height: 38px !important;
  color: var(--ink-faint);

  :deep(svg) {
    width: 18px;
    height: 18px;
  }

  &:hover {
    color: var(--ink);
  }

  &.is-on {
    color: var(--green);
  }
}

.options {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 30px;
}

.option {
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  min-height: 64px;
  padding: 10px 14px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-lg);
  background: transparent;
  color: var(--ink);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    opacity 0.15s ease;

  &:hover {
    background: var(--paper-raised);
    border-color: var(--hairline);
  }

  &.is-correct {
    background: var(--green-wash);
    border-color: color-mix(in srgb, var(--green) 35%, transparent);

    &:hover {
      background: var(--green-wash);
      border-color: color-mix(in srgb, var(--green) 45%, transparent);
    }
  }

  &.is-wrong {
    background: var(--red-wash);
    border-color: color-mix(in srgb, var(--red) 35%, transparent);

    &:hover {
      background: var(--red-wash);
      border-color: color-mix(in srgb, var(--red) 45%, transparent);
    }
  }

  &.is-muted {
    opacity: 0.6;
  }
}

.option-key {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  flex: 0 0 28px;
  padding-top: 1px;
}

.keycap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--hairline);
  border-radius: 5px;
  background: var(--paper-raised);
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
}

.key-hint {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 9px;
  line-height: 1.3;
}

.option-content {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  text-align: left;
  font-size: 15px;
}

.option-word-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  margin-top: 6px;
  padding-top: 5px;
  border-top: 1px solid color-mix(in srgb, var(--ink) 8%, transparent);
  line-height: 1.4;
}

.option-word {
  margin-right: 2px;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 16px;
  font-weight: 500;
}

.option-icon {
  width: 30px !important;
  height: 30px !important;
  color: var(--ink-faint);

  :deep(svg) {
    width: 15px;
    height: 15px;
  }

  &:hover {
    color: var(--ink);
  }

  &.is-on {
    background: transparent;
    color: var(--green);
  }
}

.option-state {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 999px;

  &.is-correct {
    background: color-mix(in srgb, var(--green) 16%, transparent);
    color: var(--green);
  }

  &.is-wrong {
    background: color-mix(in srgb, var(--red) 16%, transparent);
    color: var(--red);
  }
}

.is-correct .keycap {
  border-color: color-mix(in srgb, var(--green) 38%, transparent);
  background: var(--paper-raised);
  color: var(--green);
}

.is-wrong .keycap {
  border-color: color-mix(in srgb, var(--red) 38%, transparent);
  background: var(--paper-raised);
  color: var(--red);
}

.feedback {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 14px;
  padding: 9px 12px;
  border-radius: var(--radius-md);
  font-size: 13px;
  line-height: 1.5;

  &.is-correct {
    background: var(--green-wash);
    color: var(--green);
  }

  &.is-wrong {
    background: var(--red-wash);
    color: var(--red);
  }

  &__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 22px;
    height: 22px;
    border-radius: 999px;
    background: color-mix(in srgb, currentColor 14%, transparent);
  }

  &__text {
    min-width: 0;

    b {
      font-family: var(--font-en);
      font-weight: 600;
    }
  }
}

.test-actions {
  display: flex;
  justify-content: center;
  margin-top: 24px;

  :deep(.base-button) {
    min-width: 210px;
  }
}

.action-shortcut {
  margin-left: 4px;
  padding: 2px 5px;
  border: 1px solid color-mix(in srgb, var(--on-green) 28%, transparent);
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 10px;
  line-height: 1.2;
  opacity: 0.82;
}

.test-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 80px 0;
  color: var(--ink-faint);
  text-align: center;

  &__title {
    margin: 0;
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 18px;
  }
}

/* ───────── Result sheet ───────── */
.test-result {
  box-sizing: border-box;
  width: 100%;
  padding: 32px 34px 28px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  background: var(--paper-raised);
  box-shadow: var(--shadow-sheet);
}

.result-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
}

.result-score {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-top: 2px;
  font-family: var(--font-en);
  line-height: 1;
  font-variant-numeric: lining-nums;

  &__big {
    color: var(--green);
    font-size: 64px;
    font-weight: 500;
  }

  &__slash {
    color: var(--ink-faint);
    font-size: 26px;
  }

  &__total {
    color: var(--ink-soft);
    font-size: 28px;
  }
}

.result-title {
  margin: 10px 0 0;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.35;
}

.result-sub {
  margin: 2px 0 0;
  color: var(--ink-faint);
  font-size: 12.5px;
  line-height: 1.5;
}

.result-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin: 22px 0 18px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper);
  overflow: hidden;
}

.result-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 13px 8px;
  border-left: 1px solid var(--hairline-soft);

  &:first-child {
    border-left: 0;
  }

  &__value {
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 24px;
    font-weight: 500;
    line-height: 1.2;
    font-variant-numeric: lining-nums;

    small {
      margin-left: 2px;
      color: var(--ink-faint);
      font-family: var(--font-ui);
      font-size: 11px;
    }

    &.is-correct {
      color: var(--green);
    }

    &.is-wrong {
      color: var(--red);
    }
  }

  &__label {
    color: var(--ink-faint);
    font-size: 10.5px;
    line-height: 1.5;
  }
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 4px;

  h2 {
    margin: 0;
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.5;
  }
}

.section-count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
}

.no-wrong {
  margin: 0;
  padding: 12px 0 4px;
  border-top: 1px solid var(--hairline-soft);
  color: var(--ink-faint);
  font-family: var(--font-serif);
  font-size: 13.5px;
}

.wrong-list {
  display: flex;
  flex-direction: column;
}

.wrong-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--hairline-soft);
}

.wrong-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.wrong-word {
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 19px;
  font-weight: 500;
  line-height: 1.35;
}

.wrong-trans {
  font-size: 13px;
}

.wrong-selected {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;

  &__label {
    flex-shrink: 0;
  }

  &__word {
    color: var(--ink-soft);
    font-family: var(--font-en);
    font-size: 13px;
  }
}

.wrong-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.wrong-icon {
  width: 34px !important;
  height: 34px !important;
  color: var(--ink-faint);

  :deep(svg) {
    width: 16px;
    height: 16px;
  }

  &:hover {
    color: var(--ink);
  }

  &.is-on {
    color: var(--green);
  }
}

.result-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 18px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--hairline-soft);

  :deep(.base-button) {
    min-width: 160px;
  }
}

@media (max-width: 720px) {
  .words-test {
    min-height: calc(100dvh - 58px);
    padding: 16px 16px 36px;
  }

  .test-top {
    margin-bottom: 28px;
  }

  .test-exit {
    min-height: 44px;
    padding: 8px 10px;
  }

  .test-progress__track {
    width: 84px;
  }

  .test-icon {
    width: 44px !important;
    height: 44px !important;
  }

  .test-word {
    margin-right: 2px;
  }

  .options {
    margin-top: 22px;
  }

  .option {
    min-height: 60px;
    padding: 10px 10px;
    gap: 8px;
  }

  .option-icon {
    width: 38px !important;
    height: 38px !important;
  }

  .test-actions {
    :deep(.base-button) {
      width: 100%;
      min-width: 0;
      min-height: 46px;
    }
  }

  .test-result {
    padding: 22px 18px 20px;
  }

  .result-score__big {
    font-size: 54px;
  }

  .result-title {
    font-size: 21px;
  }

  .wrong-icon {
    width: 42px !important;
    height: 42px !important;
  }

  .result-actions {
    flex-direction: column;
    align-items: stretch;

    :deep(.base-button) {
      width: 100%;
      min-width: 0;
      min-height: 46px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .test-exit,
  .option,
  .test-progress__track i {
    transition-duration: 0.01ms;
  }
}
</style>
