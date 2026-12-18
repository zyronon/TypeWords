<script setup lang="ts">
/**
 * WordMetaPanel — 只读元信息面板
 *
 * 从 TypeWord 拆出，负责纯展示（不承载输入逻辑）：
 * - 翻译区（TranslationList）
 * - 例句列表（TypingSentence）
 * - 短语列表
 * - 近义词 / 词源 / 关联词
 */
import type { Word } from '@/core/types/types.ts'
import { getDefaultWord } from '@/core/types/func.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import ClickableEnglishText from '@/components/word/ClickableEnglishText.vue'
import ClickableWord from '@/components/word/ClickableWord.vue'
import { Toast, VolumeIcon } from '@/base'
import { useI18n } from 'vue-i18n'
import TranslationList from '@/components/word/TranslationList.vue'
import TypingSentence from '~/components/practice-sentences/TypingSentence.vue'
import type { PracticeViewState } from '@/core/composables/practice-words/practice-flow-types.ts'
import { useEventsByWatch } from '@/core/utils/eventBus.ts'
import { SENTENCE_PLAY_SHORTCUT_KEYS, ShortcutKey } from '@/core'
import { WordPracticeType } from '@/core/types/enum.ts'
import { computed } from 'vue'
import { watch } from 'vue'
import { useRouter } from 'vue-router'
import { getBrowserKey, useTTsPlayAudio } from '@/core/hooks/sound.ts'

const { t: $t } = useI18n()

interface IProps {
  word: Word
  effective: PracticeViewState
}

const props = withDefaults(defineProps<IProps>(), {
  word: () => getDefaultWord(),
})

const emit = defineEmits<{
  complete: []
  wrong: []
}>()

const settingStore = useSettingStore()
const router = useRouter()
const ttsPlayAudio = useTTsPlayAudio()
let highlightedSentenceIndex = $ref(-1)
let ttsVoiceHintShown = false
const showDetails = computed(
  () =>
    props.effective.revealAll ||
    [WordPracticeType.FollowWrite, WordPracticeType.Spell].includes(props.effective.practiceType)
)
const showTranslation = computed(() => props.effective.revealAll || props.effective.isShowTranslate)
const showEtymology = computed(
  () =>
    props.effective.revealAll ||
    (props.effective.practiceType === WordPracticeType.FollowWrite &&
      !props.effective.isWordMasked &&
      props.effective.isShowTranslate)
)
let activeSentenceIndex = $ref(-1)
let sentenceRefMap = new Map()
function setRef(index, el) {
  if (el) {
    sentenceRefMap.set(index, el)
  }
}

useEventsByWatch(
  SENTENCE_PLAY_SHORTCUT_KEYS.map((key, index) => [key, () => noticePlaySentence(index)]),
  () => (props.word.sentences?.length ?? 0) > 0
)

function noticePlaySentence(index: number) {
  if (index < 0 || index >= props.word.sentences.length) return
  sentenceRefMap.get(index)?.play?.()
}

function playTtsWithGuide(text: string, onEnd?: () => void) {
  if (!ttsVoiceHintShown) {
    const hasVoice = settingStore.ttsVoiceMap?.some(v => v.key === getBrowserKey() && v.voice)
    if (!hasVoice) {
      ttsVoiceHintShown = true
      const ins = Toast.warning(
        '例句默认使用浏览器内置 TTS 发音，若无声请前往「设置 → 音效设置 → TTS 声色」选择可用声色',
        {
          duration: 10000,
          action: {
            text: '设置',
            onClick: () => {
              router.push('/setting?index=4')
              ins.close()
            },
          },
        }
      )
    }
  }
  ttsPlayAudio(text, {
    onEnd,
    volume: settingStore.sentenceSoundVolume / 100,
    rate: settingStore.sentenceSoundSpeed,
  })
}

function playSentence(index: number, options?: { highlight?: boolean }) {
  const text = props.word.sentences?.[index]?.c
  if (!text) return
  const wordKey = props.word.word
  const highlight = options?.highlight ?? false
  if (highlight) highlightedSentenceIndex = index
  playTtsWithGuide(text, () => {
    if (props.word.word === wordKey && highlight && highlightedSentenceIndex === index) {
      highlightedSentenceIndex = -1
    }
  })
}

watch(
  () => props.word.word,
  () => {
    highlightedSentenceIndex = -1
    sentenceRefMap = new Map<any, any>()
  }
)

function onCompleteSentence(text: string) {
  //简单比对，句子里面是否有当前单词，没有则为错
  if (!text.includes(props.word.word)) emit('wrong')
  if (activeSentenceIndex < props.word.sentences.length - 1) {
    activeSentenceIndex++
  } else {
    activeSentenceIndex = -1
    emit('complete')
  }
}

function startPracticeSentence() {
  activeSentenceIndex = 0
}

defineExpose({ startPracticeSentence, playSentence })
</script>

<template>
  <div class="word-meta">
    <!-- 释义 -->
    <section v-if="word?.trans?.length" class="meta-section meta-section--translation" v-opacity:noAnim="showTranslation">
      <div class="translate">
        <TranslationList :word="word" :showFull="!effective.isWordMasked" />
      </div>
    </section>

    <!-- 例句 -->
    <section v-if="word?.sentences?.length" class="meta-section" v-opacity="showDetails">
      <div class="meta-label">{{ $t('example_sentences') }}</div>
      <div class="meta-body sentence-list">
        <div
          v-for="(i, j) in word.sentences"
          :key="i.c"
          class="sentence-typing"
          :class="{
            'sentence-highlight': highlightedSentenceIndex === j || activeSentenceIndex === j,
          }"
        >
          <TypingSentence
            :ref="el => setRef(j, el)"
            :key="i.c"
            :index="j"
            :sentence="i"
            :isHighlightWordsMask="effective.isWordMasked"
            :showSentenceTranslation="showTranslation"
            :active="activeSentenceIndex === j"
            :highlight-words="[word.word.toLowerCase()]"
            @complete="onCompleteSentence"
            @play="playSentence(j, { highlight: true })"
          />
        </div>
      </div>
    </section>

    <!-- 短语 -->
    <section v-if="word?.phrases?.length" class="meta-section" v-opacity="showDetails">
      <div class="meta-label">{{ $t('phrases') }}</div>
      <div class="meta-body meta-stack">
        <div v-for="(item, index) in word.phrases" :key="index" class="phrase-row">
          <div class="phrase-main">
            <ClickableEnglishText class="en" :text="item.c" :word="word.word" :dictation="effective.isWordMasked" />
            <VolumeIcon
              class="inline-volume"
              :simple="true"
              :title="$t('word_pronunciation')"
              @click.stop="() => playTtsWithGuide(item.c)"
            />
          </div>
          <div class="meta-translation" v-opacity="showTranslation">{{ item.cn }}</div>
        </div>
      </div>
    </section>

    <!-- 近义词 -->
    <section v-if="word?.synos?.length" class="meta-section" v-opacity="showDetails">
      <div class="meta-label">{{ $t('synonyms') }}</div>
      <div class="meta-body meta-stack">
        <div v-for="(item, index) in word.synos" :key="index" class="syno-row">
          <span class="pos en">{{ item.pos }}</span>
          <div class="syno-body">
            <div class="meta-translation" v-opacity="showTranslation">{{ item.cn }}</div>
            <div class="syno-words">
              <template v-for="(i, j) in item.ws" :key="j">
                <ClickableWord class="en" :word="i" />
                <span v-if="j !== item.ws.length - 1" class="slash">/</span>
              </template>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 词源 / 关联词 -->
    <template v-if="settingStore.showEtymologyAndRelWords">
      <section v-if="word?.etymology?.length" class="meta-section" v-opacity="showEtymology">
        <div class="meta-label">{{ $t('etymology') }}</div>
        <div class="meta-body meta-stack">
          <div v-for="(item, index) in word.etymology" :key="index" class="etymology-row">
            <div class="etymology-term">{{ item.t }}</div>
            <div class="etymology-desc">{{ item.d }}</div>
          </div>
        </div>
      </section>

      <section v-if="word?.relWords?.root" class="meta-section" v-opacity="showEtymology">
        <div class="meta-label">{{ $t('related_words') }}</div>
        <div class="meta-body meta-stack">
          <div class="root-row">
            <span class="root-label">{{ $t('word_root') }}</span>
            <ClickableWord class="en" :word="word.relWords.root" />
          </div>
          <div v-for="(item, index) in word.relWords.rels" :key="index" class="syno-row">
            <div class="pos">{{ item.pos }}</div>
            <div class="syno-body">
              <div v-for="(itemj, j) in item.words" :key="j" class="rel-word-row">
                <ClickableWord class="en" :word="itemj.c" />
                <div class="meta-translation">{{ itemj.cn }}</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped lang="scss">
.word-meta {
  width: 100%;
  color: var(--ink);
}

.meta-section {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  padding: 16px 0;
  border-top: 1px solid var(--hairline-soft);

  &:first-child {
    border-top: 0;
    padding-top: 8px;
  }

  &--translation {
    justify-content: center;
    padding: 14px 0 16px;

    .translate {
      width: 100%;
    }
  }
}

.meta-label {
  flex: 0 0 84px;
  padding-top: 2px;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.7;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.meta-body {
  flex: 1;
  min-width: 0;
}

.meta-stack {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.meta-translation {
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 13.5px;
  line-height: 1.7;
}

.sentence-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.sentence-typing {
  margin: 0 -8px;
  padding: 2px 8px;
  border-radius: var(--radius-md);
  background: transparent;
  transition:
    background-color 0.2s ease,
    box-shadow 0.2s ease;
}

.sentence-highlight {
  background: var(--green-wash);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--green) 22%, transparent);
}

.phrase-row {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.phrase-main {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 15px;
  line-height: 1.5;
}

.inline-volume {
  flex-shrink: 0;
  width: 28px !important;
  height: 28px !important;
  margin-left: -4px;
  color: var(--ink-faint);

  :deep(svg) {
    width: 15px;
    height: 15px;
  }

  &:hover {
    color: var(--green);
  }
}

.syno-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.pos {
  flex: 0 0 34px;
  min-width: 0;
  padding: 0;
  color: var(--green);
  font-family: var(--font-en);
  font-size: 13px;
  font-style: italic;
  line-height: 1.7;
}

.syno-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.syno-words {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 15px;
  line-height: 1.6;
}

.slash {
  color: var(--ink-faint);
}

.etymology-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.etymology-term {
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 15px;
  font-weight: 500;
}

.etymology-desc {
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 13.5px;
  line-height: 1.7;
}

.root-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 15px;
}

.root-label {
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 11px;
  letter-spacing: 0.04em;
}

.rel-word-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
}

@media (max-width: 720px) {
  .meta-section {
    flex-direction: column;
    gap: 6px;
    padding: 14px 0;
  }

  .meta-label {
    flex-basis: auto;
    padding-top: 0;
  }

  .meta-section--translation {
    align-items: center;
  }

  .pos {
    flex-basis: 30px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .sentence-typing {
    transition-duration: 0.01ms;
  }
}
</style>
