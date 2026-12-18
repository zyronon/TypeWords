<script setup lang="ts">
import { BaseButton, BaseIcon, Dialog, Toast, Tooltip } from '@/base'
import ConflictNotice from '@/components/dialog/ConflictNotice.vue'
import ArticleList from '@/components/list/ArticleList.vue'
import Panel from '@/components/Panel.vue'
import PracticeLayout from '@/components/PracticeLayout.vue'
import SettingDialog from '@/components/setting/SettingDialog.vue'
import { DICT_LIST } from '@/core/config/env.ts'
import { genArticleSectionData, usePlayArticleTextAudio, usePlaySentenceAudio } from '@/core/hooks/article.ts'
import { useArticleOptions } from '@/core/hooks/dict.ts'
import { useOnKeyboardEventListener, useStartKeyboardEventListener } from '@/core/hooks/event.ts'
import { useDisableEventListener } from '@/core/hooks/event'
import useTheme from '@/core/hooks/theme.ts'
import ArticleAudio from '@/components/article/ArticleAudio.vue'
import EditSingleArticleModal from '@/components/article/EditSingleArticleModal.vue'
import TypingArticle from '@/components/article/TypingArticle.vue'
import { useBaseStore } from '@/core/stores/base.ts'
import { usePracticeStore } from '@/core/stores/practice.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { getDefaultArticle, getDefaultDict, getDefaultWord } from '@/core/types/func.ts'
import type { Article, ArticleItem, ArticleWord, Dict, Statistics, Word } from '@/core/types/types.ts'
import {
  _getDictDataByUrl,
  _nextTick,
  cloneDeep,
  ensureCustomDictCopy,
  msToMinute,
  resourceWrap,
  total,
} from '@/core/utils'
import { getPracticeArticleCacheLocal } from '@/core/utils/cache.ts'
import { usePracticeArticlePersistence } from '@/core/composables/usePracticePersistence'
import { emitter, EventKey, useEvents } from '@/core/utils/eventBus'
import { computed, onMounted, onUnmounted, provide, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { DictType, PracticeArticleWordType, ShortcutKey } from '@/core/types/enum.ts'

const store = useBaseStore()
const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const statStore = usePracticeStore()
const articlePersistence = usePracticeArticlePersistence()
const { toggleTheme } = useTheme()

let articleData = $ref({
  list: [],
  article: getDefaultArticle(),
})
let showEditArticle = $ref(false)
let typingArticleRef = $ref<any>()
let showConflictNotice = $ref(false)
let showResult = $ref(false)
let loading = $ref<boolean>(false)
let allWrongWords = new Set()
let editArticle = $ref<Article>(getDefaultArticle())
let audioRef = $ref<HTMLAudioElement>()
let timer = $ref<ReturnType<typeof setInterval> | number>(0)
let isFocus = true
let isTyped = $ref(false)
//用于解决 手动改文章时改了lastLearnIndex，同时又监听了store.sbook.lastLearnIndex，会冲突
let lock = false

function write() {
  // console.log('write')
  settingStore.dictation = true
  repeat()
}

//TODO 需要判断是否已忽略
//todo 使用场景是？
function repeat() {
  // console.log('repeat')
  getCurrentPractice()
}

function prev() {
  // console.log('next')
  if (store.sbook.lastLearnIndex === 0) {
    Toast.warning('已经在第一章了~')
  } else {
    store.sbook.lastLearnIndex--
    getCurrentPractice()
  }
}

const toggleShowTranslate = () => (settingStore.translate = !settingStore.translate)
const toggleDictation = () => (settingStore.dictation = !settingStore.dictation)
const togglePanel = () => (settingStore.showPanel = !settingStore.showPanel)
const skip = () => typingArticleRef?.nextSentence()
const collect = () => toggleArticleCollect(articleData.article)
const shortcutKeyEdit = () => edit()

function toggleConciseMode() {
  settingStore.showToolbar = !settingStore.showToolbar
  settingStore.showPanel = settingStore.showToolbar
}

function next() {
  articlePersistence.clear()
  if (store.sbook.lastLearnIndex >= articleData.list.length - 1) {
    store.sbook.complete = true
    store.sbook.lastLearnIndex = 0
    //todo 这里应该弹窗
  } else store.sbook.lastLearnIndex++
  getCurrentPractice()
}

const router = useRouter()
const route = useRoute()

async function init() {
  // console.log('load好了开始加载')
  let dict = getDefaultDict()
  let dictId = route.params.id
  if (dictId) {
    //先在自己的词典列表里面找，如果没有再在资源列表里面找
    dict = store.article.bookList.find(v => v.id == dictId)
    let r = await fetch(resourceWrap(DICT_LIST.ARTICLE.ALL))
    let book_list = await r.json()
    if (!dict) dict = book_list.find(v => v.id === dictId) as Dict
    if (dict && dict.id) {
      //如果是不是自定义词典，就请求数据
      if (!dict.custom) dict = await _getDictDataByUrl(dict, DictType.article)
      if (!dict.articles.length) {
        router.push('/articles')
        return Toast.warning('没有文章可学习！')
      }
      await store.changeBook(dict)
      articleData.list = cloneDeep(store.sbook.articles)
      getCurrentPractice()
      loading = false
      if (typeof window !== 'undefined' && window.innerWidth <= 768) {
        settingStore.showPanel = false
      }
    } else {
      router.push('/articles')
    }
  } else {
    router.push('/articles')
  }
}

const initAudio = () => {
  _nextTick(() => {
    if (import.meta.server || !audioRef) return
    audioRef.volume = settingStore.articleSoundVolume / 100
    audioRef.playbackRate = settingStore.articleSoundSpeed
  })
}

const handleVolumeUpdate = (volume: number) => {
  settingStore.articleSoundVolume = volume
}

const handleSpeedUpdate = (speed: number) => {
  settingStore.articleSoundSpeed = speed
}

watch(
  [() => store.load, () => loading],
  ([a, b]) => {
    if (a && b) init()
  },
  { immediate: true }
)

watch(
  () => settingStore.$state,
  n => {
    initAudio()
  },
  { immediate: true, deep: true }
)

//用于远程拉了新数据，被动更新当前文章
watch(
  () => store.sbook.lastLearnIndex,
  n => {
    if (lock) return
    getCurrentPractice()
  }
)

onActivated(() => {
  console.log('onActivated')
})
onMounted(() => {
  document.removeEventListener('visibilitychange', onvisibilitychange)
  document.addEventListener('visibilitychange', onvisibilitychange)

  console.log('onMounted')
  if (store.sbook?.articles?.length) {
    articleData.list = cloneDeep(store.sbook.articles)
    getCurrentPractice()
  } else {
    loading = true
  }
  if (route.query.guide) {
    showConflictNotice = false
  } else {
    showConflictNotice = true
  }
})

async function unmount() {
  document.removeEventListener('visibilitychange', onvisibilitychange)
  console.log('onUnmounted')
  const cache = await getPracticeArticleCacheLocal()
  //如果有缓存，则更新花费的时间；因为用户不输入不会保存数据
  if (cache) {
    if (runtimeStore.globalLoading) return
    runtimeStore.globalLoading = true
    cache.statStoreData.spend = statStore.spend
    await articlePersistence.save(cache)
    runtimeStore.globalLoading = false
  }
  timer && clearInterval(timer)
}

onUnmounted(unmount)

useStartKeyboardEventListener()
useDisableEventListener(() => loading)

const onvisibilitychange = async () => {
  isFocus = !document.hidden
  if (isFocus) {
    if (runtimeStore.globalLoading) return
    runtimeStore.globalLoading = true
    try {
      const cache = await articlePersistence.fetch()
      if (cache) {
        statStore.$patch(cache.statStoreData)
        typingArticleRef?.applyPracticeCache?.(cache)
      }
    } finally {
      runtimeStore.globalLoading = false
    }
  }
}

function setArticle(val: Article) {
  showResult = false
  statStore.wrong = 0
  statStore.total = 0
  statStore.startDate = Date.now()
  statStore.spend = 0
  allWrongWords = new Set()
  articleData.list[store.sbook.lastLearnIndex] = val
  articleData.article = val
  let ignoreSet = [store.allIgnoreWordsSet, store.knownWordsSet][settingStore.ignoreSimpleWord ? 0 : 1]
  articleData.article.sections.map((v, i) => {
    v.map(w => {
      w.words.map(s => {
        if (!ignoreSet.has(s.word.toLowerCase()) && s.type === PracticeArticleWordType.Word) {
          statStore.total++
        }
      })
    })
  })

  isTyped = false
  clearInterval(timer)
  timer = setInterval(() => {
    if (isFocus) {
      statStore.spend += 1000
    }
  }, 1000)

  _nextTick(typingArticleRef?.init)
}

async function complete() {
  clearInterval(timer)
  //todo 有空了改成实时保存
  let data: Partial<Statistics> & { title: string; articleId: number } = {
    articleId: Number(articleData.article.id),
    title: articleData.article.title,
    spend: statStore.spend,
    startDate: statStore.startDate,
    total: statStore.total,
    wrong: statStore.wrong,
  }

  let reportData = {
    name: store.sbook.name,
    index: store.sbook.lastLearnIndex,
    custom: store.sbook.custom,
    complete: store.sbook.complete,
    title: articleData.article.title,
    spend: Number(statStore.spend / 1000 / 60).toFixed(1),
    s: '',
  }
  reportData.s = `name:${store.sbook.name},title:${store.sbook.lastLearnIndex}.${data.title},spend:${Number(statStore.spend / 1000 / 60).toFixed(1)}`
  window.umami?.track('endStudyArticle', reportData)

  if (store.sbook.lastLearnIndex >= store.sbook.length - 1) {
    store.sbook.complete = true
  }
  store.sbook.statistics.push(data as any)

  showResult = true
  //重置
  statStore.wrong = 0
  statStore.startDate = Date.now()
}

function getCurrentPractice() {
  emitter.emit(EventKey.resetWord)
  let currentArticle = articleData.list[store.sbook.lastLearnIndex]
  let article = getDefaultArticle(currentArticle)
  if (article.sections.length) {
    setArticle(article)
  } else {
    genArticleSectionData(article)
    setArticle(article)
  }
}

function saveArticle(val: Article) {
  console.log('saveArticle', val, JSON.stringify(val?.lrcPosition))
  console.log('saveArticle', val.textTranslate)
  showEditArticle = false
  const nextBook = ensureCustomDictCopy(store.sbook)
  const rIndex = nextBook.articles.findIndex(v => v.id === val.id)
  if (rIndex > -1) {
    nextBook.articles[rIndex] = cloneDeep(val)
  }
  if (store.article.studyIndex > -1) {
    store.article.bookList[store.article.studyIndex] = getDefaultDict(nextBook)
  }
  setArticle(val)
}

function edit(val: Article = articleData.article) {
  editArticle = val
  showEditArticle = true
}

function wrong(word: Word) {
  let temp = word.word.toLowerCase()
  //过滤简单词
  if (settingStore.ignoreSimpleWord) {
    if (store.simpleWords.includes(temp)) return
  }
  if (!allWrongWords.has(temp)) {
    allWrongWords.add(temp)
    statStore.wrong++
  }

  if (!store.wrong.words.find((v: Word) => v.word.toLowerCase() === temp)) {
    store.wrong.words.push(getDefaultWord(word))
    store.wrong.length = store.wrong.words.length
  }
}

function nextWord(word: ArticleWord) {
  if (!store.allIgnoreWords.includes(word.word.toLowerCase()) && word.type === PracticeArticleWordType.Word) {
    statStore.inputWordNumber++
  }
}

async function changeArticle(val: ArticleItem) {
  if (lock) return
  lock = true
  await articlePersistence.clear()
  let rIndex = articleData.list.findIndex(v => v.id === val.item.id)
  if (rIndex > -1) {
    store.sbook.lastLearnIndex = rIndex
    getCurrentPractice()
  }
  initAudio()
  lock = false
}

const handlePlayNext = (nextArticle: Article) => {
  let rIndex = articleData.list.findIndex(v => v.id === nextArticle.id)
  if (rIndex > -1) {
    store.sbook.lastLearnIndex = rIndex
    getCurrentPractice()
  }
}

const { isArticleCollect, toggleArticleCollect } = useArticleOptions()

function play() {
  typingArticleRef?.play()
}

function show() {
  typingArticleRef?.showSentence()
}

function onKeyUp() {
  typingArticleRef?.hideSentence()
}

async function onKeyDown(e: KeyboardEvent) {}

useOnKeyboardEventListener(onKeyDown, onKeyUp)

useEvents([
  [EventKey.write, write],
  [EventKey.repeatStudy, repeat],
  [EventKey.continueStudy, next],

  [ShortcutKey.PreviousChapter, prev],
  [ShortcutKey.RepeatChapter, repeat],
  [ShortcutKey.DictationChapter, write],
  [ShortcutKey.ToggleShowTranslate, toggleShowTranslate],
  [ShortcutKey.ToggleDictation, toggleDictation],
  [ShortcutKey.ToggleTheme, toggleTheme],
  [ShortcutKey.ToggleConciseMode, toggleConciseMode],
  [ShortcutKey.TogglePanel, togglePanel],
  [ShortcutKey.NextChapter, next],
  [ShortcutKey.PlayWordPronunciation, play],
  [ShortcutKey.ShowWord, show],
  [ShortcutKey.Next, skip],
  [ShortcutKey.ToggleCollect, collect],
  [ShortcutKey.EditArticle, shortcutKeyEdit],
])

const { playSentenceAudio } = usePlaySentenceAudio()
const { playArticleTextAudio } = usePlayArticleTextAudio()

function play2(e) {
  _nextTick(() => {
    if (settingStore.articleSound || e.handle) {
      playSentenceAudio(e.sentence, audioRef)
    }
  })
}

function playArticleHeadAudio(e) {
  _nextTick(() => {
    playArticleTextAudio(e, audioRef)
  })
}

const currentPractice = computed(() => {
  if (store.sbook.statistics?.length) {
    return store.sbook.statistics.filter((v: any) => v.title === articleData.article.title)
  }
  return []
})

const accuracyRate = computed(() => {
  if (!statStore.total) return 100
  return Math.max(0, Math.round(((statStore.total - statStore.wrong) / statStore.total) * 100))
})

const bookProgressPercent = computed(() => {
  const totalCount = articleData.list.length || store.sbook.length || 0
  if (!totalCount) return 0
  return Math.min(100, Math.round(((store.sbook.lastLearnIndex + 1) / totalCount) * 100))
})

const hasNextArticle = computed(() => store.sbook.lastLearnIndex < articleData.list.length - 1)

function replayArticle() {
  showResult = false
  setArticle(articleData.article)
}

function nextFromResult() {
  showResult = false
  next()
}

function backToBook() {
  showResult = false
  router.push('/book/' + store.sbook.id)
}

provide('currentPractice', currentPractice)
</script>
<template>
  <PracticeLayout v-loading="loading" panelLeft="var(--article-panel-margin-left)" variant="words">
    <template v-slot:practice>
      <div class="practice-article">
        <header class="practice-top">
          <div class="practice-top__left">
            <button
              type="button"
              class="top-back"
              :aria-label="$t('back_to_book')"
              :title="$t('back_to_book')"
              @click="backToBook"
            >
              <IconFluentArrowLeft16Regular width="18" aria-hidden="true" />
            </button>
            <div class="practice-title">
              <span class="practice-title__eyebrow">{{ store.sbook.name }}</span>
              <span class="practice-title__name">{{ articleData.article.title || store.sbook.name }}</span>
            </div>
          </div>
          <div class="practice-top__meta">
            <span class="practice-count">{{ store.sbook.lastLearnIndex + 1 }}<i>/</i>{{ articleData.list.length }}</span>
          </div>
        </header>

        <div class="article-stage">
          <TypingArticle
            ref="typingArticleRef"
            @wrong="wrong"
            @next="next"
            @nextWord="nextWord"
            @play="play2"
            @play-article-text-audio="playArticleHeadAudio"
            @replay="setArticle(articleData.article)"
            @complete="complete"
            :article="articleData.article"
          />
        </div>
      </div>
    </template>

    <template v-slot:panel>
      <Panel>
        <template v-slot:title>
          <div class="panel-head">
            <span class="panel-name">{{ store.sbook.name }}</span>
            <span class="panel-count">{{ articleData.list.length }}</span>
          </div>
        </template>
        <div class="panel-page-item">
          <ArticleList
            :isActive="settingStore.showPanel"
            :static="false"
            :show-translate="settingStore.translate"
            @click="changeArticle"
            :active-id="articleData.article.id ?? ''"
            :list="articleData.list"
          />
        </div>
      </Panel>
    </template>

    <template v-slot:footer>
      <div class="article-footer" :class="{ 'is-collapsed': !settingStore.showToolbar }">
        <div v-if="settingStore.showToolbar" class="article-ledger">
          <div class="ledger-progress">
            <span class="ledger-status">{{ store.sbook.name }} · {{ articleData.article.title }}</span>
            <div class="ledger-track" role="progressbar" :aria-valuenow="bookProgressPercent" aria-valuemin="0" aria-valuemax="100">
              <i :style="{ width: bookProgressPercent + '%' }"></i>
            </div>
            <BaseIcon
              class="collapse-btn"
              :title="`${$t('collapse')}(${settingStore.shortcutKeyMap[ShortcutKey.ToggleToolbar]})`"
              @click="settingStore.showToolbar = false"
            >
              <IconFluentChevronDown20Regular aria-hidden="true" />
            </BaseIcon>
          </div>

          <div class="ledger-body">
            <div class="ledger-stats">
              <div class="ledger-stat">
                <div class="ledger-stat__value">
                  {{ currentPractice.length }}<small>次</small>
                </div>
                <div class="ledger-stat__label">
                  {{ $t('record') }} · {{ msToMinute(total(currentPractice, 'spend')) }} {{ $t('minutes') }}
                </div>
              </div>
              <div class="ledger-stat">
                <div class="ledger-stat__value">
                  {{ Math.floor(statStore.spend / 1000 / 60) }}<small>{{ $t('minutes') }}</small>
                </div>
                <div class="ledger-stat__label">{{ $t('time') }}</div>
              </div>
              <div class="ledger-stat">
                <div class="ledger-stat__value">
                  {{ statStore.total }}<small>{{ $t('word_unit') }}</small>
                </div>
                <div class="ledger-stat__label">{{ $t('total_words') }}</div>
              </div>
            </div>

            <div class="ledger-tools">
              <div class="toolbar-icons" id="toolbar-icons">
                <SettingDialog type="article" />
                <ArticleAudio
                  ref="audioRef"
                  class="footer-audio"
                  :article="articleData.article"
                  @update-speed="handleSpeedUpdate"
                  @update-volume="handleVolumeUpdate"
                />
                <BaseIcon :title="`下一句(${settingStore.shortcutKeyMap[ShortcutKey.Next]})`" @click="skip">
                  <IconFluentArrowRight16Regular aria-hidden="true" />
                </BaseIcon>
                <BaseIcon
                  :title="`播放当前句子(${settingStore.shortcutKeyMap[ShortcutKey.PlayWordPronunciation]})`"
                  @click="play"
                >
                  <IconFluentReplay20Regular aria-hidden="true" />
                </BaseIcon>
                <BaseIcon
                  :class="{ 'is-on': settingStore.dictation }"
                  @click="settingStore.dictation = !settingStore.dictation"
                  :title="`开关默写模式(${settingStore.shortcutKeyMap[ShortcutKey.ToggleDictation]})`"
                >
                  <IconFluentEyeOff16Regular v-if="settingStore.dictation" aria-hidden="true" />
                  <IconFluentEye16Regular v-else aria-hidden="true" />
                </BaseIcon>
                <BaseIcon
                  :class="{ 'is-on': settingStore.translate }"
                  :title="`开关释义显示(${settingStore.shortcutKeyMap[ShortcutKey.ToggleShowTranslate]})`"
                  @click="settingStore.translate = !settingStore.translate"
                >
                  <IconPhTranslate v-if="settingStore.translate" aria-hidden="true" />
                  <IconFluentTranslateOff16Regular v-else aria-hidden="true" />
                </BaseIcon>
                <BaseIcon
                  :class="{ 'is-on': settingStore.showPanel }"
                  @click="settingStore.showPanel = !settingStore.showPanel"
                  :title="`面板(${settingStore.shortcutKeyMap[ShortcutKey.TogglePanel]})`"
                >
                  <IconFluentTextListAbcUppercaseLtr20Regular aria-hidden="true" />
                </BaseIcon>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="footer-collapsed">
          <div class="ledger-track"><i :style="{ width: bookProgressPercent + '%' }"></i></div>
          <BaseIcon
            class="collapse-btn"
            :title="`${$t('expand')}(${settingStore.shortcutKeyMap[ShortcutKey.ToggleToolbar]})`"
            @click="settingStore.showToolbar = true"
          >
            <IconFluentChevronUp20Regular aria-hidden="true" />
          </BaseIcon>
        </div>
      </div>
    </template>
  </PracticeLayout>

  <EditSingleArticleModal v-model="showEditArticle" :article="editArticle" @save="saveArticle" />

  <Dialog v-model="showResult" :close-on-click-bg="false" :header="false" :keyboard="false" :show-close="false">
    <div class="result-sheet">
      <header class="result-head">
        <h2 class="result-title">{{ $t('article_complete') }}</h2>
        <p class="result-article">{{ articleData.article.title }}</p>
      </header>
      <div class="result-stats">
        <div class="result-stat">
          <span class="result-stat__label">{{ $t('study_duration') }}</span>
          <span class="result-stat__value">{{ msToMinute(statStore.spend) }}</span>
        </div>
        <div class="result-stat">
          <span class="result-stat__label">{{ $t('accuracy_rate') }}</span>
          <span class="result-stat__value">{{ accuracyRate }}<small>%</small></span>
        </div>
        <div class="result-stat">
          <span class="result-stat__label">{{ $t('total_words') }}</span>
          <span class="result-stat__value">{{ statStore.total }}</span>
        </div>
      </div>
      <div class="result-actions">
        <BaseButton type="info" @click="replayArticle">{{ $t('restart_practice') }}</BaseButton>
        <BaseButton v-if="hasNextArticle" type="primary" @click="nextFromResult">{{ $t('next_article') }}</BaseButton>
        <BaseButton v-else type="primary" @click="replayArticle">{{ $t('restart_practice') }}</BaseButton>
        <BaseButton type="info" @click="backToBook">{{ $t('back_to_book') }}</BaseButton>
      </div>
    </div>
  </Dialog>

  <ConflictNotice v-if="showConflictNotice" />
</template>

<style scoped lang="scss">
.practice-article {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  box-sizing: border-box;
  width: 100%;
  min-height: 100%;
  padding: 0 28px 188px;
  color: var(--ink);
}

.practice-top {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-sizing: border-box;
  min-height: 64px;
  margin: 0 -28px;
  padding: 10px 26px 10px 22px;
  background: color-mix(in srgb, var(--paper) 92%, transparent);
  backdrop-filter: blur(8px);
}

.practice-top__left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.top-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  cursor: pointer;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }
}

.practice-title {
  display: flex;
  flex-direction: column;
  gap: 0;
  min-width: 0;
  line-height: 1.3;
}

.practice-title__eyebrow {
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 9.5px;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.practice-title__name {
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.practice-count {
  color: var(--ink-soft);
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  i {
    margin: 0 3px;
    color: var(--ink-faint);
    font-style: normal;
  }
}

.article-stage {
  width: 100%;
  max-width: 44rem;
  margin: 0 auto;
  padding-top: 4px;
}

.panel-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
}

.panel-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 400;
}

.article-footer {
  width: 100%;
  color: var(--ink);
}

.article-ledger {
  box-sizing: border-box;
  width: 100%;
  padding: 10px 14px 10px 18px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sheet);
}

.ledger-progress {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 28px;
}

.ledger-status {
  flex: 0 1 auto;
  max-width: 46%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.4;
  letter-spacing: 0.04em;
}

.ledger-track {
  flex: 1;
  min-width: 24px;
  height: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--paper-sunken);

  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--green);
    transition: width 0.3s ease;
  }
}

.collapse-btn {
  flex-shrink: 0;
  width: 28px !important;
  height: 28px !important;
  margin-right: -4px;

  :deep(svg) {
    width: 16px;
    height: 16px;
  }
}

.ledger-body {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-top: 4px;
}

.ledger-stats {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  min-width: 0;
}

.ledger-stat {
  min-width: 0;

  &__value {
    display: flex;
    align-items: baseline;
    gap: 3px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 22px;
    line-height: 1.1;
    font-variant-numeric: lining-nums;
    white-space: nowrap;

    small {
      color: var(--ink-faint);
      font-family: var(--font-ui);
      font-size: 10.5px;
      font-weight: 400;
    }
  }

  &__label {
    margin-top: 2px;
    color: var(--ink-faint);
    font-size: 10px;
    line-height: 1.5;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}

.ledger-tools {
  display: flex;
  justify-content: flex-end;
  flex: 1;
  min-width: 0;
}

.toolbar-icons {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 2px;

  :deep(.icon-wrapper) {
    width: 36px;
    height: 36px;
  }

  :deep(.is-on) {
    color: var(--green);
  }
}

.footer-audio {
  :deep(.audio) {
    transform: scale(0.86);
    transform-origin: center;
  }
}

.footer-collapsed {
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: min(420px, 100%);
  margin: 0 auto;
  padding: 8px 8px 8px 16px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sheet);
}

.footer-collapsed .ledger-track {
  flex: 1;
}

.result-sheet {
  box-sizing: border-box;
  width: min(560px, calc(100vw - 84px));
  padding: 12px 10px 4px;
  color: var(--ink);
}

.result-head {
  padding: 4px 0 18px;
  text-align: center;
}

.result-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 25px;
  font-weight: 600;
  line-height: 1.35;
}

.result-article {
  margin: 6px 0 0;
  color: var(--ink-faint);
  font-family: var(--font-en);
  font-size: 14px;
  line-height: 1.5;
}

.result-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: 18px;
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
  padding: 14px 8px;
  border-left: 1px solid var(--hairline-soft);

  &:first-child {
    border-left: 0;
  }

  &__label {
    color: var(--ink-faint);
    font-size: 10.5px;
  }

  &__value {
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 25px;
    font-weight: 500;
    line-height: 1.2;

    small {
      margin-left: 2px;
      color: var(--ink-faint);
      font-family: var(--font-ui);
      font-size: 11px;
    }
  }
}

.result-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid var(--hairline-soft);
}

@media (max-width: 1100px) {
  .ledger-status {
    display: none;
  }

  .ledger-body {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .ledger-tools {
    justify-content: center;
    padding-top: 6px;
    border-top: 1px solid var(--hairline-soft);
  }
}

@media (max-width: 768px) {
  .practice-article {
    padding: 0 16px 218px;
  }

  .practice-top {
    min-height: 56px;
    margin: 0 -16px;
    padding: 6px 14px 6px 10px;
  }

  .top-back {
    width: 44px;
    height: 44px;
  }

  .article-stage {
    padding-top: 0;
  }

  .article-ledger {
    padding: 8px 12px 10px;
  }

  .ledger-stats {
    justify-content: space-between;
    gap: 12px;
  }

  .ledger-stat__value {
    font-size: 20px;
  }

  .ledger-stat__label {
    font-size: 9.5px;
  }

  .toolbar-icons {
    display: grid;
    grid-template-columns: repeat(3, 44px);
    gap: 4px 10px;

    :deep(.icon-wrapper) {
      width: 44px;
      height: 44px;
    }
  }

  .collapse-btn {
    width: 40px !important;
    height: 40px !important;
  }

  .result-sheet {
    width: 100%;
    padding: 0;
  }

  .result-actions {
    flex-direction: column;
    align-items: stretch;

    :deep(.base-button) {
      width: 100%;
      min-height: 44px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .ledger-track i,
  .top-back {
    transition-duration: 0.01ms;
  }
}
</style>
