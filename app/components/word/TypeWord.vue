<script setup lang="ts">
/**
 * 单词练习外壳组件
 * 此组件负责：
 * - 布局容器编排（组合 WordTypingCore / WordIdentifyPanel / WordMetaPanel）
 * - effective 显示策略计算
 * - 笔记 / 收藏 / 操作按钮
 * - 提示 Toast（按空格 / 按删除）
 * - defineExpose 透传
 *
 * 子组件：
 * - WordTypingCore：纯键入引擎
 * - WordIdentifyPanel：自测 / WordTest UI
 * - WordMetaPanel：音标 / 翻译 / 例句 / 短语 / 词源
 */
import type { Question, Word } from '@/core/types/types.ts'
import { getDefaultWord } from '@/core/types/func.ts'
import { ShortcutKey, WordPlayTrigger, WordPracticeType } from '@/core/types/enum.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { usePlayWordAudio } from '@/core/hooks/sound.ts'
import { useInjectedDisplayPolicy } from '@/core/composables/practice-words/usePracticeDisplayPolicy.ts'
import { EventKey, useEvents } from '@/core/utils/eventBus.ts'
import { computed, ref, watch } from 'vue'
import WordLookupPopover from '@/components/word/WordLookupPopover.vue'
import { BaseButton, BaseIcon, Textarea, Toast, ToastComponent, Tooltip, VolumeIcon } from '@/base'
import { useI18n } from 'vue-i18n'
import { useWordOptions } from '@/core/hooks/dict.ts'
import { openWordCollectPicker } from '@/core/hooks/useWordCollectPicker.ts'
import WordTypingCore from './WordTypingCore.vue'
import WordIdentifyPanel from './WordIdentifyPanel.vue'
import WordMetaPanel from './WordMetaPanel.vue'
import { useOnKeyboardEventListener } from '@/core/hooks/event.ts'
import { _nextTick, throttle } from '@/core'
import { usePracticeTypeWordController } from '@/core/composables/practice-words/usePracticeTypeWordController.ts'

const { t: $t } = useI18n()

interface IProps {
  word: Word
  question?: Question | null
  /** 当前 Cursor 解析出的真实练习类型。 */
  practiceType: WordPracticeType
  /** 当前练习阶段标识，用于重置“显示单词”计错状态。 */
  phaseKey: string
}

const props = withDefaults(defineProps<IProps>(), {
  word: () => getDefaultWord(),
})

const emit = defineEmits<{
  complete: []
  wrong: [source?: 'identifyTyping']
  know: []
  mastered: []
  skip: []
  toggleSimple: []
  quickMark: []
}>()

const settingStore = useSettingStore()
const store = useBaseStore()

// ============ 音频 ============
const playWordAudio = usePlayWordAudio()

const volumeIconRef: any = $ref()
let isTypingWord = $ref(true)

const typingCoreRef = $ref<InstanceType<typeof WordTypingCore>>()
const wordMetaPanelRef = $ref<InstanceType<typeof WordMetaPanel>>()

const typeWordController = usePracticeTypeWordController({
  getWord: () => props.word,
  getPracticeType: () => props.practiceType,
  getPhaseKey: () => props.phaseKey,
  getIsWordMasked: () => effective.value.isWordMasked,
  getAutoPlayFirstSentence: () => settingStore.autoPlayFirstSentence,
  onWrong: source => emit('wrong', source),
  playWordAudio: (word, manual, onEnd) =>
    playWordAudio(word, manual, onEnd, () => {
      volumeIconRef?.animate(true)
    }),
  playFirstSentence: () => wordMetaPanelRef?.playSentence(0, { highlight: true }),
})
let { showFullWord, showWordResult } = $(typeWordController)

const localReveal = computed(() => ({
  showFullWord,
  showWordResult,
}))
const effective = useInjectedDisplayPolicy(localReveal)

function playWord(trigger: WordPlayTrigger) {
  if (trigger === WordPlayTrigger.Manual || settingStore.wordSound) typeWordController.playWord(trigger)
}

function onTypingCoreComplete() {
  if (
    [WordPracticeType.FollowWrite, WordPracticeType.Spell].includes(props.practiceType) &&
    settingStore.practiceSentence &&
    props.word.sentences.length
  ) {
    isTypingWord = false
    return wordMetaPanelRef.startPracticeSentence()
  }
  emit('complete')
}

function onTypingCoreWrong() {
  if (props.practiceType === WordPracticeType.Identify) {
    emit('wrong', 'identifyTyping')
    return
  }
  emit('wrong')
}

function onSentencePracticeComplete() {
  isTypingWord = true
  emit('complete')
}

// ============ 单词操作 ============
function checkIsWrong() {
  if (effective.value.isWordMasked) {
    if (!showWordResult && !typingCoreRef?.isWordRight()) {
      emit('wrong')
    }
  }
}

function onVolumeIconClick() {
  checkIsWrong()
  playWord(WordPlayTrigger.Manual)
}

function play() {
  volumeIconRef?.play()
}

function showWord() {
  typeWordController.showWord()
}

function hideWord() {
  typeWordController.hideWord()
}

const wordWrapRef = useTemplateRef('word-wrap')
function onMouseEnter() {
  if (props.practiceType === WordPracticeType.Identify) return
  //解决：默写情况下，单词显示为下划线，而下划线的宽度比字母的宽度更宽，导致hover上去，单词立马显示，导致整个div的宽度变窄，这样又会立马触发mouseleave
  let rect = wordWrapRef.value.getBoundingClientRect()
  wordWrapRef.value.style.minWidth = rect.width + 'px'
  _nextTick(showWord)
}

// ============ 笔记 ============

let editingNote = $ref(false)
let noteInputValue = $ref('')

function editNote() {
  editingNote = !editingNote
  if (editingNote) {
    noteInputValue = store.noteData[props.word.word] ?? ''
  } else {
    noteInputValue = ''
  }
}

function saveNote() {
  if (noteInputValue.trim()) {
    store.noteData[props.word.word] = noteInputValue
  } else {
    delete store.noteData[props.word.word]
  }
  editingNote = false
}

function cancelNote() {
  editingNote = false
  noteInputValue = ''
}

function deleteNote() {
  delete store.noteData[props.word.word]
  editingNote = false
  noteInputValue = ''
}

// ============ 自测/WordTest 事件处理 ============
let showNotice = false

function onIdentifyKnow() {
  if (!showWordResult) {
    showWordResult = true
    onAnswerCorrect()
    if (!showNotice) {
      Toast.info($t('know_word_tip'), { duration: 5000 })
      showNotice = true
    }
  }
}

function onAnswerWrong() {
  typingCoreRef?.setWordTestResult?.(false, props.word.word)
  emit('wrong')
  playWord(WordPlayTrigger.Typo)
}

function onAnswerCorrect() {
  typingCoreRef?.setWordTestResult?.(true, props.word.word)
  emit('know')
}

function onIdentifyUnknown() {
  if (!showWordResult) {
    showWordResult = true
    emit('wrong')
    playWord(WordPlayTrigger.Typo)
  }
}

function onIdentifyMastered() {
  emit('mastered')
}

// ============ 提示 Toast ============

const notice = $computed(() => {
  let text = ''
  let show = false
  if (props.practiceType === WordPracticeType.Identify) {
    if (showWordResult) {
      text = typingCoreRef?.isWordRight() ? '按空格键继续' : '请拼写单词'
      show = true
    }
  } else if (props.practiceType === WordPracticeType.Listen) {
    if (showWordResult) {
      text = '按空格键继续'
      show = true
    }
  } else if (props.practiceType === WordPracticeType.Dictation) {
    text = showWordResult
      ? typingCoreRef?.isWordRight()
        ? '按空格键继续'
        : $t('press_delete_reinput')
      : '按空格键完成默写'
    show = true
  } else {
    text = '输入完成后按空格键继续'
    show = true
  }
  return { show, text }
})

// ============ 重置：单词切换时 reset identify / note 状态 ============

watch([() => props.word, () => props.phaseKey], onResetWord)

// keyup 时隐藏单词
useOnKeyboardEventListener(
  () => {},
  () => {
    hideWord()
  }
)

function onResetWord() {
  isTypingWord = true
  typeWordController.reset()
  editingNote = false
  noteInputValue = ''
  if (wordWrapRef.value) wordWrapRef.value.style.minWidth = 'unset'
}

// ============ 收藏 / 简词 ============

const { isWordCollect, toggleWordCollect, isWordSimple, toggleWordSimple } = useWordOptions()
const collectAnchorRef = ref<HTMLElement | null>(null)

function openCollectPicker(e: MouseEvent) {
  e?.stopPropagation?.()
  openWordCollectPicker(props.word, e.currentTarget as HTMLElement, {
    excludeDictId: store.sdict.id ? String(store.sdict.id) : undefined,
  })
}

const isCollect = $computed(() => isWordCollect(props.word))
const isSimple = $computed(() => isWordSimple(props.word))
const showNote = $computed(() => {
  if (editingNote) return true
  if (store.noteData[props.word.word]?.trim()) {
    return settingStore.alwaysShowNote ? true : props.practiceType === WordPracticeType.FollowWrite || showWordResult
  }
  return false
})

function collect() {
  toggleWordCollect(props.word)
}

useEvents([
  [EventKey.resetWord, onResetWord],
  //当默写时，执行 show 会标记为错误，并更新卡片
  [ShortcutKey.ShowWord, throttle(showWord, 300)],
  [ShortcutKey.ToggleCollect, collect],
  [ShortcutKey.CollectToDict, () => openCollectPicker({ currentTarget: collectAnchorRef.value } as any)],
  [ShortcutKey.PlayWordPronunciation, play],
])
</script>

<template>
  <div class="typing-word" v-if="word.word.length">
    <div class="typing-word__inner">
      <!-- 音标 + 发音 -->
      <div class="phonetic-row">
        <div
          class="phonetic"
          :class="effective.isWordMasked && 'word-shadow'"
          v-if="settingStore.soundType === 'uk' && word.phonetic0"
        >
          / {{ word.phonetic0 }} /
        </div>
        <div
          class="phonetic"
          :class="effective.isWordMasked && 'word-shadow'"
          v-if="settingStore.soundType === 'us' && word.phonetic1"
        >
          / {{ word.phonetic1 }} /
        </div>
        <VolumeIcon
          class="volume-btn"
          :title="`发音(${settingStore.shortcutKeyMap[ShortcutKey.PlayWordPronunciation]})`"
          ref="volumeIconRef"
          :cb="onVolumeIconClick"
        />
      </div>

      <!-- 单词键入区 -->
      <Tooltip :title="`快捷键(${settingStore.shortcutKeyMap[ShortcutKey.ShowWord]})显示单词信息`">
        <div
          id="word-wrap"
          ref="word-wrap"
          class="word"
          :style="{ fontSize: settingStore.fontSize.wordForeignFontSize + 'px' }"
          @mouseenter="onMouseEnter"
          @mouseleave="hideWord"
        >
          <WordTypingCore
            ref="typingCoreRef"
            :word="word"
            :active="isTypingWord && !editingNote"
            :practiceType="practiceType"
            :isWordMasked="effective.isWordMasked"
            v-model:showWordResult="showWordResult"
            :showFullWord="showFullWord"
            :wordFontSize="settingStore.fontSize.wordForeignFontSize"
            @play="playWord"
            @complete="onTypingCoreComplete"
            @wrong="onTypingCoreWrong"
          />
        </div>
      </Tooltip>

      <!-- 操作行 -->
      <div class="action-row">
        <BaseIcon
          class="action-btn"
          :class="{ 'is-on': isSimple }"
          @click="emit('toggleSimple')"
          :title="
            (!isSimple ? $t('mark_mastered') : $t('unmark_mastered')) +
            `(${settingStore.shortcutKeyMap[ShortcutKey.ToggleSimple]})`
          "
        >
          <IconFluentCheckmarkCircle20Regular v-if="!isSimple" aria-hidden="true" />
          <IconFluentCheckmarkCircle20Filled v-else aria-hidden="true" />
        </BaseIcon>
        <BaseIcon
          class="action-btn"
          :class="{ 'is-on': editingNote }"
          @click="editNote"
          :title="editingNote ? '完成编辑笔记' : '编辑笔记'"
        >
          <IconFluentClipboardTextEdit20Regular aria-hidden="true" />
        </BaseIcon>
        <BaseIcon
          class="action-btn"
          :class="{ 'is-on': isCollect }"
          @click="collect"
          :title="
            (!isCollect ? $t('collect') : $t('uncollect')) +
            `(${settingStore.shortcutKeyMap[ShortcutKey.ToggleCollect]})`
          "
        >
          <IconFluentStar20Regular v-if="!isCollect" aria-hidden="true" />
          <IconFluentStar20Filled v-else aria-hidden="true" />
        </BaseIcon>
        <span ref="collectAnchorRef" class="inline-flex">
          <BaseIcon
            class="action-btn word-collect-anchor"
            @click="openCollectPicker"
            :title="`${$t('collect_to_dict')}(${settingStore.shortcutKeyMap[ShortcutKey.CollectToDict]})`"
          >
            <IconFluentStarAdd16Regular aria-hidden="true" />
          </BaseIcon>
        </span>
        <BaseIcon
          class="action-btn"
          @click.stop="emit('skip')"
          :title="`${$t('skip_word')}(${settingStore.shortcutKeyMap[ShortcutKey.Next]})`"
        >
          <IconFluentArrowBounce20Regular class="transform-rotate-180" aria-hidden="true" />
        </BaseIcon>
      </div>

      <!-- 笔记 -->
      <div v-if="showNote" class="note-card">
        <div class="note-head">{{ $t('note') }}</div>
        <template v-if="editingNote">
          <Textarea
            autofocus
            v-model="noteInputValue"
            placeholder="记录这个单词的个人笔记"
            :autosize="{ minRows: 3, maxRows: 8 }"
            class="note-textarea"
          />
          <div class="note-actions">
            <BaseButton v-if="store.noteData[word.word]" size="small" type="text" class="note-delete" @click="deleteNote">
              {{ $t('delete') }}
            </BaseButton>
            <span class="note-actions__spacer"></span>
            <BaseButton size="small" type="info" @click="cancelNote">{{ $t('cancel') }}</BaseButton>
            <BaseButton size="small" type="primary" @click="saveNote">{{ $t('save') }}</BaseButton>
          </div>
        </template>
        <div v-else class="note-content">{{ store.noteData[word.word] }}</div>
      </div>

      <!-- 提示 -->
      <div class="usage-tip" v-if="notice.show && settingStore.showUsageTips">
        <ToastComponent
          :duration="0"
          confirm
          :anim="false"
          :shadow="false"
          :message="notice.text"
          :showClose="store.sdict.statistics.length > 2"
          @close="settingStore.showUsageTips = false"
        />
      </div>

      <!-- 自测 -->
      <WordIdentifyPanel
        v-if="!showWordResult && !showFullWord && practiceType === WordPracticeType.Identify"
        :key="word.word"
        :word="word"
        :question="question"
        @know="onIdentifyKnow"
        @unknown="onIdentifyUnknown"
        @mastered="onIdentifyMastered"
        @wrong="onAnswerWrong"
        @correct="onAnswerCorrect"
        @complete="emit('complete')"
        @quickMark="emit('quickMark')"
      />

      <!-- 翻译 / 例句 / 短语 / 词源 -->
      <WordMetaPanel
        ref="wordMetaPanelRef"
        :word="word"
        @complete="onSentencePracticeComplete"
        :effective="effective"
        @wrong="emit('wrong')"
      />
    </div>
    <WordLookupPopover />
  </div>
</template>

<style scoped lang="scss">
.typing-word {
  position: relative;
  width: 100%;
  flex: 1;
  color: var(--ink);
  word-break: break-word;
}

.typing-word__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  min-width: 0;
}

.phonetic-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 36px;
  color: var(--ink-faint);
}

.phonetic {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.6;
  letter-spacing: 0.01em;
}

.volume-btn {
  width: 36px !important;
  height: 36px !important;
  color: var(--ink-faint);

  :deep(svg) {
    width: 17px;
    height: 17px;
  }

  &:hover {
    color: var(--green);
  }
}

.word {
  display: inline-flex;
  justify-content: center;
  max-width: 100%;
  margin: 4px 0 6px;
  font-family: var(--font-en);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: 0.015em;
  text-align: center;
}

.action-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  margin-top: 2px;
  padding: 2px;
}

.action-btn {
  width: 36px !important;
  height: 36px !important;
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
    background: var(--green-wash);
  }
}

.note-card {
  box-sizing: border-box;
  width: 100%;
  margin-top: 16px;
  padding: 12px 16px 14px;
  text-align: left;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sheet);
}

.note-head {
  margin-bottom: 6px;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.5;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.note-content {
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.75;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.note-textarea {
  :deep(textarea) {
    background: var(--paper);
    font-family: var(--font-serif);
    font-size: 14px;
    line-height: 1.75;
  }
}

.note-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.note-actions__spacer {
  flex: 1;
}

.note-delete {
  color: var(--red) !important;
}

.usage-tip {
  display: flex;
  justify-content: center;
  margin-top: 10px;
}

@media (max-width: 720px) {
  .phonetic {
    font-size: 12px;
  }

  .action-btn {
    width: 44px !important;
    height: 44px !important;
  }

  .volume-btn {
    width: 44px !important;
    height: 44px !important;
  }

  .note-card {
    padding: 12px 14px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .action-btn {
    transition-duration: 0.01ms;
  }
}
</style>
