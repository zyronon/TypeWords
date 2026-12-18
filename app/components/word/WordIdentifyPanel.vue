<script setup lang="ts">
/**
 * WordIdentifyPanel — 自测 / WordTest UI
 *
 * 从 TypeWord 拆出，负责：
 * - 自评三按钮（认识/不认识/已掌握）+ 快捷键绑定
 * - WordTest 四选项选择 + 快捷键绑定
 * - 选择结果展示
 */
import type { Question, Word } from '@/core/types/types.ts'
import { getDefaultWord } from '@/core/types/func.ts'
import { ShortcutKey } from '@/core/types/enum.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useEvents, useEventsByWatch } from '@/core/utils/eventBus.ts'
import { BaseButton, Switch, ToastComponent, Tooltip } from '@/base'
import TranslationList from '@/components/word/TranslationList.vue'
import { useI18n } from 'vue-i18n'
import { useBaseStore } from '@/core/stores/base.ts'

const { t: $t } = useI18n()

interface IProps {
  word: Word
  question?: Question | null
}

const props = withDefaults(defineProps<IProps>(), {
  word: () => getDefaultWord(),
})

const emit = defineEmits<{
  know: []
  mastered: []
  unknown: []
  correct: []
  wrong: []
  quickMark: []
  complete: []
}>()

const store = useBaseStore()
const settingStore = useSettingStore()
let completeSelect = $ref(false)
let selectIndex = $ref(-1)

function know() {
  emit('know')
}

function mastered() {
  emit('mastered')
}

function unknown() {
  emit('unknown')
}

let isCorrect = $computed(() => selectIndex === props.question?.correctIndex)

function select(e: KeyboardEvent | MouseEvent, index: number) {
  if (completeSelect) return
  completeSelect = true
  selectIndex = index
  if (isCorrect) {
    emit('correct')
  } else {
    emit('wrong')
  }
}

useEvents([
  [ShortcutKey.KnowWord, know],
  [ShortcutKey.UnknownWord, unknown],
  [ShortcutKey.MasteredWord, mastered],
])
useEventsByWatch(
  [
    [ShortcutKey.SelfTestingChooseA, (e: KeyboardEvent) => select(e, 0)],
    [ShortcutKey.SelfTestingChooseB, (e: KeyboardEvent) => select(e, 1)],
    [ShortcutKey.SelfTestingChooseC, (e: KeyboardEvent) => select(e, 2)],
    [ShortcutKey.SelfTestingChooseD, (e: KeyboardEvent) => select(e, 3)],
  ],
  () => settingStore.showWordQuestion
)

const text = $computed(() => {
  if (!completeSelect) return $t('choose_or_type')
  return isCorrect ? $t('press_space_continue') : $t('spell_the_word')
})
</script>

<template>
  <div class="identify">
    <div class="identify__head">
      <p class="identify__hint">{{ text }}</p>
      <div class="identify__tools">
        <Tooltip>
          <span class="help-btn" role="img" aria-label="自测说明">
            <IconFluentQuestionCircle20Regular width="18" />
          </span>
          <template #reference>
            <div class="help-pop">
              <ul>
                <li>直接拼写：直接输入单词；开始输入后，该词会自动标记为 <b>“不认识”</b></li>
                <li>
                  快速标记：{{
                    `${$t('shortcut')}(${settingStore.shortcutKeyMap[ShortcutKey.KnowWord]}/${settingStore.shortcutKeyMap[ShortcutKey.UnknownWord]}/${settingStore.shortcutKeyMap[ShortcutKey.MasteredWord]})`
                  }}
                  分别标记为“我认识 / 不认识 / 已掌握”
                </li>
                <li>
                  选择答案：按{{
                    `${$t('shortcut')}(${settingStore.shortcutKeyMap[ShortcutKey.SelfTestingChooseA]}/${settingStore.shortcutKeyMap[ShortcutKey.SelfTestingChooseB]}/${settingStore.shortcutKeyMap[ShortcutKey.SelfTestingChooseC]}/${settingStore.shortcutKeyMap[ShortcutKey.SelfTestingChooseD]})`
                  }}，或点击 A～D
                </li>
                <li>批量标记：点击右侧按钮，可一次标记多个单词</li>
              </ul>
              <div class="help-foot">提示：快捷键可在设置中修改</div>
            </div>
          </template>
        </Tooltip>
        <Tooltip :title="`${settingStore.showWordQuestion ? '关闭' : '开启'}答案选项`">
          <Switch type="info" v-model="settingStore.showWordQuestion" aria-label="显示答案选项" />
        </Tooltip>
        <Tooltip title="批量标记">
          <button type="button" class="quick-mark-btn" aria-label="批量标记" @click="emit('quickMark')">
            <IconFluentMultiselectRtl20Regular width="18" aria-hidden="true" />
          </button>
        </Tooltip>
      </div>
    </div>

    <div class="self-actions">
      <BaseButton
        type="info"
        size="large"
        :keyboard="`${$t('shortcut')}(${settingStore.shortcutKeyMap[ShortcutKey.KnowWord]})`"
        @click="know"
      >
        {{ $t('i_know') }}
      </BaseButton>
      <BaseButton
        type="info"
        size="large"
        :keyboard="`${$t('shortcut')}(${settingStore.shortcutKeyMap[ShortcutKey.UnknownWord]})`"
        @click="unknown"
      >
        {{ $t('i_dont_know') }}
      </BaseButton>
      <BaseButton
        type="info"
        size="large"
        :keyboard="`${$t('shortcut')}(${settingStore.shortcutKeyMap[ShortcutKey.MasteredWord]})`"
        @click="mastered"
      >
        {{ $t('mastered') }}
      </BaseButton>
    </div>

    <div class="usage-tip" v-if="settingStore.showUsageTips">
      <ToastComponent
        :duration="0"
        :anim="false"
        :shadow="false"
        :message="text"
        :showClose="store.sdict.statistics.length > 2"
        @close="settingStore.showUsageTips = false"
      />
    </div>

    <div v-if="settingStore.showWordQuestion" class="question-list" role="group" aria-label="答案选项">
      <div
        v-for="(value, index) in question?.candidates"
        :key="index"
        class="question"
        :class="{
          'question-correct': completeSelect && index === question?.correctIndex,
          'question-wrong': completeSelect && index !== question?.correctIndex && index === selectIndex,
        }"
        role="button"
        tabindex="0"
        :aria-pressed="completeSelect && selectIndex === index"
        @click="(e: MouseEvent) => select(e, index)"
        @keydown.enter.prevent="(e: KeyboardEvent) => select(e, index)"
        @keydown.space.prevent="(e: KeyboardEvent) => select(e, index)"
      >
        <div class="question-lead">
          <span class="keycap">{{ ['A', 'B', 'C', 'D'][index] }}</span>
          <kbd class="key-hint">{{
            settingStore.shortcutKeyMap[
              [ShortcutKey.SelfTestingChooseA, ShortcutKey.SelfTestingChooseB, ShortcutKey.SelfTestingChooseC, ShortcutKey.SelfTestingChooseD][
                index
              ]
            ]
          }}</kbd>
        </div>
        <div class="question-body">
          <TranslationList :word="value.word" :showFull="completeSelect" />
          <div class="question-word" v-if="completeSelect">
            {{ value.word.word }}
          </div>
        </div>
        <span v-if="completeSelect && index === question?.correctIndex" class="question-mark is-correct" aria-hidden="true">
          <IconFluentCheckmark16Regular width="16" />
        </span>
        <span
          v-else-if="completeSelect && index === selectIndex"
          class="question-mark is-wrong"
          aria-hidden="true"
        >
          <IconFluentDismiss16Regular width="16" />
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.identify {
  width: 100%;
  margin-top: 8px;
}

.identify__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 36px;
  margin-bottom: 10px;
}

.identify__hint {
  margin: 0;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.5;
  letter-spacing: 0.02em;
}

.identify__tools {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.help-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--radius-md);
  color: var(--ink-faint);
  cursor: help;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }
}

.help-pop {
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.65;

  ul {
    margin: 0;
    padding-left: 16px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  b {
    color: var(--ink);
    font-weight: 600;
  }
}

.help-foot {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--hairline-soft);
  color: var(--ink-faint);
  font-size: 11px;
}

.quick-mark-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-soft);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--green);
  }
}

.self-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  width: 100%;

  :deep(.base-button) {
    width: 100%;
  }
}

.usage-tip {
  display: flex;
  justify-content: center;
  margin-top: 8px;
}

.question-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  margin-top: 16px;
}

.question {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  box-sizing: border-box;
  width: 100%;
  min-height: 54px;
  padding: 10px 12px;
  border: 1px solid transparent;
  border-radius: var(--radius-lg);
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;

  &:hover {
    background: var(--paper-raised);
    border-color: var(--hairline-soft);
  }
}

.question-lead {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  padding-top: 1px;
}

.keycap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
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
  font-size: 9.5px;
  line-height: 1.3;
}

.question-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.question-word {
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 20px;
  font-weight: 500;
  line-height: 1.3;
}

.question-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  margin-top: 2px;
  border-radius: 999px;

  &.is-correct {
    background: var(--green-wash);
    color: var(--green);
  }

  &.is-wrong {
    background: var(--red-wash);
    color: var(--red);
  }
}

.question-correct {
  background: var(--green-wash);
  border-color: color-mix(in srgb, var(--green) 28%, transparent);

  &:hover {
    background: var(--green-wash);
    border-color: color-mix(in srgb, var(--green) 35%, transparent);
  }

  .question-word {
    color: var(--green);
  }
}

.question-wrong {
  background: var(--red-wash);
  border-color: color-mix(in srgb, var(--red) 28%, transparent);

  &:hover {
    background: var(--red-wash);
    border-color: color-mix(in srgb, var(--red) 35%, transparent);
  }
}

@media (max-width: 720px) {
  .help-btn,
  .quick-mark-btn {
    width: 44px;
    height: 44px;
  }

  .self-actions {
    gap: 8px;

    :deep(.base-button) {
      padding: 0 8px;
      font-size: 13px;
    }
  }

  .question {
    padding: 10px 8px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .question,
  .help-btn,
  .quick-mark-btn {
    transition-duration: 0.01ms;
  }
}
</style>
