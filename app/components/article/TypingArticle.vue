<script setup lang="ts">
import { BaseButton, Toast, VolumeIcon } from '@/base'
import { openWordCollectPicker } from '@/core/hooks/useWordCollectPicker.ts'
import { usePlayBeep, usePlayKeyboardAudio, usePlayWordAudio } from '@/core/hooks/sound'
import QuestionForm from './QuestionForm.vue'
import Space from './Space.vue'
import TypingWord from './TypingWord.vue'
import ClickableEnglishText from '@/components/word/ClickableEnglishText.vue'
import WordLookupPopover from '@/components/word/WordLookupPopover.vue'
import { lookupWord } from '@/core/hooks/useWordLookup.ts'
import { useBaseStore } from '@/core/stores/base'
import { usePracticeStore } from '@/core/stores/practice'
import { useRuntimeStore } from '@/core/stores/runtime'
import { useSettingStore } from '@/core/stores/setting'
import { getDefaultArticle, getDefaultWord } from '@/core/types'
import type { Article, ArticleWord, Sentence, Word } from '@/core/types'
import { _dateFormat, _nextTick, isMobile, msToHourMinute, total, debounce } from '@/core/utils'
import { emitter, EventKey, useEvents } from '@/core/utils/eventBus'
import ContextMenu from '@imengyu/vue3-context-menu'
import '@imengyu/vue3-context-menu/lib/vue3-context-menu.css'
import nlp from 'compromise/three'
import { nanoid } from 'nanoid'
import { inject, onMounted, onUnmounted, watch } from 'vue'

import { usePracticeArticlePersistence } from '@/core/composables/usePracticePersistence'
import { PracticeArticleWordType, ShortcutKey } from '@/core/types'
import type { PracticeArticleCache } from '@/core/utils/cache'

interface IProps {
  article: Article
  sectionIndex?: number
  sentenceIndex?: number
  wordIndex?: number
  stringIndex?: number
}

const props = withDefaults(defineProps<IProps>(), {
  article: () => getDefaultArticle(),
  sectionIndex: 0,
  sentenceIndex: 0,
  wordIndex: 0,
  stringIndex: 0,
})

const emit = defineEmits<{
  ignore: []
  wrong: [val: Word]
  play: [
    val: {
      sentence: Sentence
      handle: boolean
    },
  ]
  playArticleTextAudio: [
    val: {
      text: string
      start?: number
      end?: number
    },
  ]
  nextWord: [val: ArticleWord]
  complete: []
  next: []
  replay: []
}>()

let typeArticleRef = $ref<HTMLInputElement>()
let mobileInputRef = $ref<HTMLInputElement>()
let articleWrapperRef = $ref<HTMLInputElement>(null)
let sectionIndex = $ref(0)
let sentenceIndex = $ref(0)
let wordIndex = $ref(0)
let stringIndex = $ref(0)
let input = $ref('')
let wrong = $ref('')
//是否是输入空格
let isSpace = $ref(false)
let isEnd = $ref(false)
let hoverIndex = $ref({
  sectionIndex: -1,
  sentenceIndex: -1,
  wordIndex: -1,
})
let cursor = $ref({
  top: 0,
  left: 0,
})

const currentIndex = $computed(() => {
  return `${sectionIndex}${sentenceIndex}${wordIndex}`
})

const playBeep = usePlayBeep()
const playKeyboardAudio = usePlayKeyboardAudio()
const playWordAudio = usePlayWordAudio()

const store = useBaseStore()
const settingStore = useSettingStore()
const statStore = usePracticeStore()
const runtimeStore = useRuntimeStore()
const articlePersistence = usePracticeArticlePersistence()
const isMob = isMobile()

const savePracticeData = async () => {
  if (runtimeStore.globalLoading || isEnd) return
  runtimeStore.globalLoading = true
  try {
    await articlePersistence.save({
      practiceData: {
        sectionIndex,
        sentenceIndex,
        wordIndex,
      },
      statStoreData: statStore.$state,
    })
  } finally {
    runtimeStore.globalLoading = false
  }
}

const save = debounce(() => {
  void savePracticeData()
}, 1500)

watch([() => sectionIndex, () => sentenceIndex, () => wordIndex], ([a, b, c]) => {
  if (a !== 0 || b !== 0 || c !== 0) {
    save()
  }
})

watch([() => sectionIndex, () => sentenceIndex, () => wordIndex, () => stringIndex], ([a, b, c]) => {
  checkCursorPosition(a, b, c)
})

// watch(() => props.article.id, init, {immediate: true})

watch(
  () => settingStore.translate,
  () => {
    checkTranslateLocation().then(() => checkCursorPosition())
  }
)

watch(
  () => isEnd,
  n => {
    if (n) {
      _nextTick(() => {
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: 'smooth',
        })
      })
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }
)

async function init() {
  if (!props.article.id) return
  isSpace = isEnd = false
  const d = await articlePersistence.load()
  if (d) {
    sectionIndex = d.practiceData.sectionIndex
    sentenceIndex = d.practiceData.sentenceIndex
    wordIndex = d.practiceData.wordIndex
    jump(sectionIndex, sentenceIndex, wordIndex)
    statStore.$patch(d.statStoreData)
  } else {
    wrong = input = ''
    sectionIndex = 0
    sentenceIndex = 0
    wordIndex = 0
    stringIndex = 0
    //todo 这在直接修改不太合理
    props.article.sections.map(v => {
      v.map(w => {
        w.words.map(s => {
          s.input = ''
        })
      })
    })
    window.scrollTo({ top: 0 })
  }
  _nextTick(() => {
    emit('play', { sentence: props.article.sections[sectionIndex][sentenceIndex], handle: false })
    if (isNameWord()) next()
  })
  checkTranslateLocation().then(() => checkCursorPosition())
  focusMobileInput()
}

function checkCursorPosition(a = sectionIndex, b = sentenceIndex, c = wordIndex) {
  // console.log('checkCursorPosition')
  _nextTick(() => {
    // 选中目标元素
    const currentWord = document.querySelector(
      `.section:nth-of-type(${a + 1}) .sentence:nth-of-type(${b + 1}) .word:nth-of-type(${c + 1})`
    )
    if (currentWord) {
      // 在 currentWord 内找 .word-end
      const end = currentWord.querySelector('.word-end')
      if (end) {
        // 获取 articleWrapper 的位置
        const articleRect = articleWrapperRef.getBoundingClientRect()
        const endRect = end.getBoundingClientRect()
        // 判断元素是否在视口内
        const isInViewport = endRect.top >= 0 && endRect.top <= window.innerHeight
        if (isInViewport) {
          // 如果在视口内且位置大于屏幕的0.7高度，就滚动屏幕的1/3
          if (endRect.y > window.innerHeight * 0.7) {
            window.scrollTo({
              top: document.documentElement.scrollTop + window.innerHeight * 0.3,
              behavior: 'smooth',
            })
          }
        } else {
          // 如果不在视口内，滚动到屏幕中间
          window.scrollTo({
            top: document.documentElement.scrollTop + endRect.top - window.innerHeight / 2,
            behavior: 'smooth',
          })
        }
        // 计算相对位置
        cursor = {
          top: endRect.top - articleRect.top,
          left: endRect.left - articleRect.left,
        }
      }
    }
  })
}

function checkTranslateLocation() {
  return Promise.resolve()
}

function focusMobileInput() {
  if (!isMob) return
  mobileInputRef?.focus()
}

function processMobileCharacter(char: string) {
  if (!char) return
  const code = char === ' ' ? 'Space' : char === '\n' ? 'Enter' : `Key${char.toUpperCase()}`
  const fakeEvent = {
    key: char,
    code,
    preventDefault() {},
    stopPropagation() {},
  } as unknown as KeyboardEvent
  onTyping(fakeEvent)
}

function handleMobileInput(event: Event) {
  if (!isMob) return
  const target = event.target as HTMLInputElement
  const value = target?.value ?? ''
  if (!value) return
  for (const char of value) {
    processMobileCharacter(char)
  }
  target.value = ''
}

function handleMobileBeforeInput(event: InputEvent) {
  if (!isMob) return
  if (event.inputType === 'deleteContentBackward') {
    event.preventDefault()
    del()
  }
}

const normalize = (s: string) => s.toLowerCase().trim()
const namePatterns = $computed(() => {
  return Array.from(
    new Set(
      (props.article?.nameList ?? [])
        .map(normalize)
        .filter(Boolean)
        .map(s => s.split(/\s+/).filter(Boolean))
        .flat()
        .concat(['Mr', 'Mrs', 'Ms', 'Dr', 'Miss'].map(normalize))
    )
  )
})

const isNameWord = () => {
  let currentSection = props.article.sections[sectionIndex]
  let currentSentence = currentSection[sentenceIndex]
  let w: ArticleWord = currentSentence.words[wordIndex]
  return w?.type === PracticeArticleWordType.Word && namePatterns.length > 0 && namePatterns.includes(normalize(w.word))
}

let isTyping = false
//专用锁，因为这个方法父级要调用
let lock = false

async function nextSentence() {
  if (lock || isEnd) return
  checkTranslateLocation()
  lock = true
  let currentSection = props.article.sections[sectionIndex]
  let currentSentence = currentSection[sentenceIndex]
  //这里把未输入的单词补全，因为删除时会用到input
  currentSentence.words.forEach((word, i) => {
    word.input = word.input + word.word.slice(word.input?.length ?? 0)
  })

  //todo 计得把略过的单词加上统计里面去
  // if (!store.allIgnoreWords.includes(currentWord.word.toLowerCase()) && currentWord.type === PracticeArticleWordType.Word) {
  //   statisticsStore.inputNumber++
  // }
  isSpace = false
  input = wrong = ''
  stringIndex = 0
  wordIndex = 0
  sentenceIndex++
  if (!currentSection[sentenceIndex]) {
    sentenceIndex = 0
    sectionIndex++
    if (!props.article.sections[sectionIndex]) {
      console.log('打完了')
      runtimeStore.globalLoading = true
      await articlePersistence.clear()
      runtimeStore.globalLoading = false
      isEnd = true
      emit('complete')
    } else {
      if (isNameWord()) next()
      emit('play', { sentence: props.article.sections[sectionIndex][0], handle: false })
    }
  } else {
    if (isNameWord()) next()
    emit('play', { sentence: currentSection[sentenceIndex], handle: false })
  }
  lock = false
  focusMobileInput()
}

const next = () => {
  isSpace = false
  input = wrong = ''
  stringIndex = 0

  let currentSection = props.article.sections[sectionIndex]
  let currentSentence = currentSection[sentenceIndex]
  let currentWord: ArticleWord = currentSentence.words[wordIndex]

  // 检查下一个单词是否存在
  if (wordIndex + 1 < currentSentence.words.length) {
    wordIndex++
    currentWord = currentSentence.words[wordIndex]
    //这里把未输入的单词补全，因为删除时会用到input
    currentSentence.words.slice(0, wordIndex).forEach((word, i) => {
      word.input = word.input + word.word.slice(word.input?.length ?? 0)
    })
    if (
      [PracticeArticleWordType.Symbol, PracticeArticleWordType.Number].includes(currentWord.type) &&
      settingStore.ignoreSymbol
    ) {
      next()
    } else if (isNameWord()) {
      next()
    } else {
      emit('nextWord', currentWord)
    }
  } else {
    nextSentence()
  }
}

function onTyping(e: KeyboardEvent) {
  if (e.code === 'Backspace') return del()
  // debugger
  if (!props.article.sections.length) return
  if (isTyping || isEnd) return
  isTyping = true
  // console.log('keyDown', e.key, e.code, e.keyCode)
  try {
    let currentSection = props.article.sections[sectionIndex]
    let currentSentence = currentSection[sentenceIndex]
    let currentWord: ArticleWord = currentSentence.words[wordIndex]
    wrong = ''

    if (isSpace) {
      if (e.code === 'Space') {
        next()
      } else {
        // 如果在第一个单词的最后一位上， 不按空格的直接输入下一个字母的话
        next()
        isTyping = false
        onTyping(e)
        // wrong = ' '
        // playBeep()
        // setTimeout(() => {
        //   wrong = ''
        //   wrong = input = ''
        // }, 500)
      }
    } else {
      // if (isNameWord(currentWord)) {
      //   isSpace = false
      //   next()
      //   isTyping = false
      //   return onTyping(e)
      // }
      let letter = e.key
      let key = currentWord.word[stringIndex]
      // console.log('key', key,)

      let isRight = false
      if (settingStore.ignoreCase) {
        isRight = key.toLowerCase() === letter.toLowerCase()
      } else {
        isRight = key === letter
      }
      if (!isRight) {
        if (currentWord.type === PracticeArticleWordType.Word) {
          emit('wrong', currentWord)
        }
        playBeep()
      }

      input += letter
      currentWord.input = input
      stringIndex++
      //单词输入完毕
      if (!currentWord.word[stringIndex]) {
        input = ''
        if (currentWord.nextSpace) {
          isSpace = true
        } else {
          next()
        }
      }
    }
    playKeyboardAudio()
    e.preventDefault()
  } catch (e) {
    //todo 上报
    articlePersistence.clear()
    init()
  } finally {
    isTyping = false
  }
}

function play() {
  let currentSection = props.article.sections[sectionIndex]
  emit('play', { sentence: currentSection[sentenceIndex], handle: true })
}

function playArticleTitleAudio() {
  emit('playArticleTextAudio', { text: props.article?.title ?? '' })
}

function playArticleQuestionAudio() {
  if (!props.article?.question?.text) return
  emit('playArticleTextAudio', {
    text: props.article.question.text,
    start: props.article.question.start,
    end: props.article.question.end,
  })
}

function playArticleQuoteAudio() {
  if (!props.article?.quote?.text) return
  emit('playArticleTextAudio', {
    text: props.article.quote.text,
    start: props.article.quote.start,
    end: props.article.quote.end,
  })
}

function del() {
  if (wrong) {
    wrong = ''
  } else {
    if (isEnd) return
    if (isSpace) {
      isSpace = false
    }
    let endSentence = false
    let endWord = false
    let endString = false
    if (stringIndex === 0) {
      if (wordIndex === 0) {
        if (sentenceIndex === 0) {
          if (sectionIndex === 0) {
            return
          } else {
            endSentence = endString = endWord = true
            sectionIndex--
          }
        } else {
          endString = endWord = true
          sentenceIndex--
        }
      } else {
        endString = true
        wordIndex--
      }
    } else stringIndex--
    let currentSection = props.article.sections[sectionIndex]
    if (endSentence) sentenceIndex = currentSection.length - 1
    let currentSentence = currentSection[sentenceIndex]
    if (endWord) wordIndex = currentSentence.words.length - 1
    let currentWord: ArticleWord = currentSentence.words[wordIndex]
    if (endString) {
      checkTranslateLocation()
      if (currentWord.nextSpace) {
        isSpace = true
        stringIndex = currentWord.word.length
      } else {
        stringIndex = currentWord.word.length - 1
      }
    }
    input = currentWord.input = currentWord.input.slice(0, stringIndex)
    checkCursorPosition()
    focusMobileInput()
  }
}

function onArticleWordClick(e: MouseEvent, wordText: string) {
  lookupWord(e, wordText, playWordAudio)
}

function showSentence(i1: number = sectionIndex, i2: number = sentenceIndex, i3: number = wordIndex) {
  hoverIndex = { sectionIndex: i1, sentenceIndex: i2, wordIndex: i3 }
}

function hideSentence() {
  hoverIndex = { sectionIndex: -1, sentenceIndex: -1, wordIndex: -1 }
}

function jump(i, j, w, sentence?) {
  sectionIndex = i
  sentenceIndex = j
  //todo 这里有可能是符号，要处理下
  wordIndex = w
  stringIndex = 0
  input = wrong = ''
  isEnd = isSpace = false
  props.article.sections.map((v, i) => {
    v.map((w, j) => {
      w.words.map((v, k) => {
        if (i <= sectionIndex && j <= sentenceIndex && k < wordIndex) {
          v.input = v.word
        } else {
          v.input = ''
        }
      })
    })
  })
  if (sentence) {
    emit('play', { sentence: sentence, handle: false })
  }
}

function applyPracticeCache(cache: PracticeArticleCache) {
  if (!cache?.practiceData) return
  const { sectionIndex: i = 0, sentenceIndex: j = 0, wordIndex: w = 0 } = cache.practiceData
  statStore.$patch(cache.statStoreData ?? {})
  jump(i, j, w)
  _nextTick(() => {
    const sentence = props.article.sections?.[sectionIndex]?.[sentenceIndex]
    if (sentence) {
      emit('play', { sentence, handle: false })
    }
    checkTranslateLocation().then(() => checkCursorPosition())
    focusMobileInput()
  })
}

function onContextMenu(e: MouseEvent, sentence: Sentence, i, j, w) {
  const selectedText = window.getSelection().toString()
  console.log(selectedText)
  //prevent the browser's default menu
  e.preventDefault()
  //show your menu
  ContextMenu.showContextMenu({
    x: e.x,
    y: e.y,
    items: [
      {
        label: $t('collect_word'),
        onClick: () => {
          let word = props.article.sections[i][j].words[w]
          let text = word.word
          let doc = nlp(text)
          // 优先判断是不是动词
          if (doc.verbs().found) {
            text = doc.verbs().toInfinitive().text()
          }
          // 如果是名词（复数 → 单数）
          if (doc.nouns().found) {
            text = doc.nouns().toSingular().text()
          }
          if (!text.length) text = word.word
          setTimeout(() => {
            openWordCollectPicker(getDefaultWord({ word: text, id: nanoid() }), { x: e.x, y: e.y })
          },300)
        },
      },
      {
        label: $t('copy'),
        children: [
          {
            label: $t('copy_sentence'),
            onClick: () => {
              navigator.clipboard.writeText(sentence.text).then(r => {
                Toast.success($t('copied'))
              })
            },
          },
          {
            label: $t('copy_word'),
            onClick: () => {
              let word = props.article.sections[i][j].words[w]
              navigator.clipboard.writeText(word.word).then(r => {
                Toast.success($t('copied'))
              })
            },
          },
        ],
      },
      {
        label: $t('start_from_here'),
        onClick: () => {
          jump(i, j, w + 1, sentence)
        },
      },
      {
        label: $t('play_sentence'),
        onClick: () => {
          emit('play', { sentence: sentence, handle: true })
        },
      },
      {
        label: $t('grammar_analysis'),
        onClick: () => {
          navigator.clipboard.writeText(sentence.text).then(r => {
            Toast.success($t('copied_open_grammar'))
            setTimeout(() => {
              window.open('https://enpuz.com/')
            }, 1000)
          })
        },
      },
      {
        label: $t('youdao_translate'),
        children: [
          {
            label: $t('translate_word'),
            onClick: () => {
              let word = props.article.sections[i][j].words[w]
              window.open(`https://www.youdao.com/result?word=${word.word}&lang=en`, '_blank')
            },
          },
          {
            label: $t('translate_sentence'),
            onClick: () => {
              window.open(`https://www.youdao.com/result?word=${sentence.text}&lang=en`, '_blank')
            },
          },
        ],
      },
    ],
  })
}

onMounted(() => {
  emitter.on(EventKey.resetWord, () => {
    wrong = input = ''
  })
  emitter.on(EventKey.onTyping, onTyping)
  if (isMob) {
    focusMobileInput()
  }
})

onUnmounted(() => {
  emitter.off(EventKey.resetWord)
  emitter.off(EventKey.onTyping, onTyping)
})

useEvents([
  [ShortcutKey.ChooseA, onTyping],
  [ShortcutKey.ChooseB, onTyping],
  [ShortcutKey.ChooseC, onTyping],
  [ShortcutKey.ChooseD, onTyping],
])

defineExpose({
  showSentence,
  play,
  del,
  hideSentence,
  nextSentence,
  init,
  applyPracticeCache,
  getIndex: () => {
    return {
      sectionIndex,
      sentenceIndex,
      wordIndex,
      stringIndex,
    }
  },
})

function isCurrent(i: number, j: number, w: number) {
  return `${i}${j}${w}` === currentIndex
}

let showQuestions = $ref(false)

const currentPractice = inject('currentPractice', [])
</script>

<template>
  <div class="typing-article" ref="typeArticleRef" @click="focusMobileInput">
    <input
      v-if="isMob"
      ref="mobileInputRef"
      class="mobile-input"
      type="text"
      inputmode="text"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="none"
      @beforeinput="handleMobileBeforeInput"
      @input="handleMobileInput"
    />

    <header class="article-head">
      <div class="article-title-row">
        <h2 class="article-title">
          <ClickableEnglishText
            :text="props.article?.title ?? ''"
            word=""
            :dictation="false"
            :high-light="false"
          />
        </h2>
        <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleTitleAudio" />
      </div>
      <p class="article-title-translate" v-if="settingStore.translate">{{ props.article?.titleTranslate }}</p>

      <div class="article-question" v-if="props.article?.question?.text">
        <div class="article-question__label">{{ $t('question') }}</div>
        <div class="article-question__text">
          <ClickableEnglishText
            :text="props.article?.question?.text"
            word=""
            :dictation="false"
            :high-light="false"
          />
          <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleQuestionAudio" />
        </div>
        <div class="article-question__translate" v-if="settingStore.translate">
          {{ props.article?.question?.translate }}
        </div>
      </div>
    </header>

    <div
      id="article-content"
      class="article-content"
      :class="[settingStore.translate && 'tall', settingStore.dictation && 'dictation']"
      ref="articleWrapperRef"
    >
      <article>
        <div class="section" v-for="(section, indexI) in props.article.sections" :key="indexI">
          <span class="sentence" v-for="(sentence, indexJ) in section" :key="indexJ">
            <span
              v-for="(word, indexW) in sentence.words"
              :key="indexW"
              @contextmenu="e => onContextMenu(e, sentence, indexI, indexJ, indexW)"
              class="word"
              :class="[
                sectionIndex > indexI
                  ? 'wrote'
                  : sectionIndex >= indexI && sentenceIndex > indexJ
                    ? 'wrote'
                    : sectionIndex >= indexI && sentenceIndex >= indexJ && wordIndex > indexW
                      ? 'wrote'
                      : sectionIndex >= indexI &&
                          sentenceIndex >= indexJ &&
                          wordIndex >= indexW &&
                          stringIndex >= word.word.length
                        ? 'wrote'
                        : '',
                indexW === 0 && `word${indexI}-${indexJ}`,
              ]"
            >
              <span
                class="word-wrap"
                @mouseenter="showSentence(indexI, indexJ, indexW)"
                @mouseleave="hideSentence"
                :class="[
                  hoverIndex.sectionIndex === indexI &&
                    hoverIndex.sentenceIndex === indexJ &&
                    hoverIndex.wordIndex === indexW &&
                    'hover-show',
                  word.type === PracticeArticleWordType.Number && 'font-family',
                ]"
                @click.stop="onArticleWordClick($event, word.word)"
              >
                <TypingWord :word="word" :is-typing="true" v-if="isCurrent(indexI, indexJ, indexW) && !isSpace" />
                <TypingWord :word="word" :is-typing="false" v-else />
                <span class="border-bottom" v-if="settingStore.dictation"></span>
              </span>
              <Space
                v-if="word.nextSpace"
                class="word-end"
                :is-wrong="false"
                :is-wait="isCurrent(indexI, indexJ, indexW) && isSpace"
                :is-shake="isCurrent(indexI, indexJ, indexW) && isSpace && wrong !== ''"
              />
            </span>
          </span>
          <div class="section-translation" v-if="settingStore.translate">
            <span v-for="(sentence, si) in section" :key="si">{{ sentence.translate }}</span>
          </div>
        </div>

        <div class="article-quote" v-if="props.article?.quote?.text">
          <div class="article-quote__text">
            <ClickableEnglishText
              :text="props.article.quote.text"
              word=""
              :dictation="false"
              :high-light="false"
            />
            <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleQuoteAudio" />
          </div>
          <div class="article-quote__translate" v-if="settingStore.translate && props.article.quote.translate">
            {{ props.article.quote.translate }}
          </div>
        </div>
      </article>

      <div class="cursor" v-if="!isEnd" :style="{ top: cursor.top + 'px', left: cursor.left + 'px' }"></div>
    </div>

    <WordLookupPopover />
  </div>
</template>

<style scoped lang="scss">
.typing-article {
  width: 100%;
  max-width: 100%;
  font-size: 20px;
  line-height: 1.9;
  color: var(--ink);

  .mobile-input {
    position: absolute;
    width: 0;
    height: 0;
    opacity: 0;
    pointer-events: none;
  }

  .article-head {
    padding: 10px 0 18px;
    border-bottom: 1px solid var(--hairline-soft);
    margin-bottom: 20px;
    text-align: center;
  }

  .article-title-row {
    display: flex;
    align-items: flex-start;
    justify-content: center;
    gap: 4px;
  }

  .article-title {
    margin: 0;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 30px;
    font-weight: 500;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .article-title-translate {
    margin: 6px 0 0;
    color: var(--ink-soft);
    font-family: var(--font-serif);
    font-size: 16px;
    line-height: 1.6;
  }

  .article-question {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    margin-top: 14px;
    padding: 10px 14px;
    border: 1px solid var(--hairline-soft);
    border-radius: var(--radius-lg);
    background: var(--paper-raised);
    text-align: left;
    max-width: 100%;
  }

  .article-question__label {
    margin-bottom: 2px;
    color: var(--ink-faint);
    font-size: 9.5px;
    font-weight: 500;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }

  .article-question__text {
    display: flex;
    align-items: flex-start;
    gap: 4px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 17px;
    line-height: 1.55;
  }

  .article-question__translate {
    margin-top: 3px;
    color: var(--ink-soft);
    font-family: var(--font-serif);
    font-size: 13.5px;
    line-height: 1.65;
  }

  .article-content {
    position: relative;

    :deep(.word-space.wait.is-idle) {
      opacity: 1;
      width: 0.28rem;
      border-bottom-color: transparent;

      &::before,
      &::after {
        opacity: 0;
      }
    }

    :deep(.word-space.wait.is-wait) {
      opacity: 1;
      width: 0.55rem;
      border-bottom-color: var(--green);

      &::before,
      &::after {
        opacity: 1;
      }
    }
  }

  .wrote {
    color: var(--ink-faint);
  }

  .dictation .border-bottom {
    display: inline-block !important;
  }

  .tall article {
    line-height: 2.1;
  }

  article {
    font-family: var(--font-en);
    word-break: keep-all;
    word-wrap: break-word;
    white-space: pre-wrap;
    color: var(--ink);

    .wrote,
    .hover-show {
      :deep(.hide) {
        opacity: 1 !important;
      }

      .border-bottom {
        display: none !important;
      }
    }

    .hover-show {
      border-radius: 4px;
      background: var(--green-wash);
    }

    .section {
      margin-bottom: 22px;

      .word {
        display: inline-block;

        .word-wrap {
          position: relative;
          cursor: pointer;
          transition: background-color 0.15s ease;
        }

        .border-bottom {
          position: absolute;
          left: 0;
          top: 0;
          width: 100%;
          height: 100%;
          border-bottom: 1px solid var(--ink-faint);
          transform: translateY(-0.12rem);
          display: none;
        }
      }
    }
  }

  .section-translation {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin-top: 8px;
    padding: 8px 12px;
    border-radius: var(--radius-md);
    background: color-mix(in srgb, var(--paper-sunken) 55%, transparent);
    color: var(--ink-soft);
    font-family: var(--font-serif);
    font-size: 14px;
    line-height: 1.75;
    text-align: left;
  }

  .article-quote {
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--hairline-soft);
    text-align: right;
  }

  .article-quote__text {
    display: inline-flex;
    align-items: flex-start;
    justify-content: flex-end;
    gap: 4px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 19px;
    font-style: italic;
    line-height: 1.5;
  }

  .article-quote__translate {
    margin-top: 4px;
    color: var(--ink-soft);
    font-family: var(--font-serif);
    font-size: 13.5px;
    line-height: 1.65;
  }

  .translate {
    pointer-events: none;
    position: absolute;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    color: var(--ink-faint);
    font-family: var(--font-serif);
    font-size: 14px;
    line-height: 3.4;
    letter-spacing: 0.02em;

    .row {
      position: absolute;
      left: 0;
      width: 100%;
      opacity: 0;
      transition: all 0.25s ease;

      .space {
        display: inline-block;
        width: 8px;
        transition: all 0.25s ease;
      }
    }
  }

  .cursor {
    position: absolute;
    left: 0;
    top: 0;
    height: 1.5em;
    border-left: 2px solid var(--green);
    animation: article-cursor 1s infinite steps(1, start);
  }

}

@keyframes article-cursor {
  50% {
    border-left-color: transparent;
  }
}

@media (max-width: 768px) {
  .typing-article {
    font-size: 18px;

    .article-head {
      padding-top: 4px;
      text-align: left;
    }

    .article-title-row {
      justify-content: flex-start;
    }

    .article-title {
      font-size: 23px;
    }

    .article-title-translate {
      font-size: 14px;
    }

    .article-question {
      display: flex;
    }

    .tall article {
      line-height: 1.95;
    }

    .translate {
      display: none;
    }

    .section {
      margin-bottom: 18px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .typing-article {
    .cursor {
      animation: none;
    }

    .translate .row,
    .word-wrap {
      transition-duration: 0.01ms;
    }
  }
}
</style>
