<script setup lang="ts">
import Empty from '@/components/Empty.vue'
import ArticleList from '@/components/list/ArticleList.vue'
import { useBaseStore } from '@/core/stores/base.ts'
import type { Article, Dict, Sentence, Statistics } from '@/core/types/types.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { BackIcon, BaseButton, BaseIcon, Switch, Toast, VolumeIcon } from '@/base'
import { useRoute, useRouter } from 'vue-router'
import EditBook from '@/components/article/EditBook.vue'
import { computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import {
  _dateFormat,
  _getDictDataByUrl,
  _nextTick,
  ensureCustomDictCopy,
  findOfficialSourceDict,
  msToHourMinute,
  resourceWrap,
  total,
  useNav,
} from '@/core/utils'
import { getDefaultArticle, getDefaultDict } from '@/core/types/func.ts'
import ArticleAudio from '@/components/article/ArticleAudio.vue'
import { MessageBox } from '@/core/utils/MessageBox.tsx'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useFetch } from '@vueuse/core'
import { DICT_LIST } from '@/core/config/env.ts'
import { useGetDict } from '@/core/hooks/dict.ts'
import { DictType, PracticeArticleWordType } from '@/core/types/enum.ts'
import { usePracticeWordPersistence } from '@/core/composables/usePracticePersistence.ts'
import { getPracticeArticleCacheLocal } from '@/core/utils/cache.ts'
import { genArticleSectionData, usePlayArticleTextAudio, usePlaySentenceAudio } from '@/core/hooks/article.ts'
import ClickableEnglishText from '@/components/word/ClickableEnglishText.vue'
import ClickableWord from '@/components/word/ClickableWord.vue'
import WordLookupPopover from '@/components/word/WordLookupPopover.vue'
import TypingSentence from '~/components/practice-sentences/TypingSentence.vue'

const { t } = useI18n()

const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const store = useBaseStore()
const router = useRouter()
const route = useRoute()
const { nav } = useNav()

const practice = usePracticeWordPersistence()
// useHead({
//   title: `${runtimeStore.editDict.name ?? ''}`,
// })

let isEdit = $ref(false)
let isAdd = $ref(false)
let showToc = $ref(false)
let studyLoading = $ref(false)
let _copyData: Dict | null = null // createCopy 生成的副本数据，作为 initialData 传给 EditBook
let articleRef = $ref<HTMLDivElement>()
let audioRef = $ref<HTMLAudioElement>()

let selectArticle: Article = $ref(getDefaultArticle({ id: -1 }))

function handleCheckedChange(val) {
  selectArticle = getDefaultArticle(val.item)
  if (!selectArticle?.sections?.length) {
    genArticleSectionData(selectArticle)
  }
}

async function startPractice() {
  let sbook = runtimeStore.editDict
  if (!sbook.articles.length) {
    return Toast.warning('没有文章可学习！')
  }

  studyLoading = true
  const cache = await getPracticeArticleCacheLocal()
  if (cache) {
    let currentArticle = store.sbook.articles[store.sbook.lastLearnIndex]
    let data: Partial<Statistics> & { title: string; articleId: number } = {
      articleId: Number(currentArticle?.id),
      title: currentArticle?.title,
      spend: cache?.statStoreData?.spend,
      startDate: cache?.statStoreData?.startDate,
      total: cache?.statStoreData?.total,
      wrong: cache?.statStoreData?.wrong,
    }
    store.sbook.statistics.push(data as any)
    await practice.clear()
  }
  await store.changeBook(sbook)
  studyLoading = false

  window.umami?.track('startStudyArticle', {
    name: sbook.name,
    custom: sbook.custom,
    complete: sbook.complete,
    s: `name:${sbook.name},index:${sbook.lastLearnIndex},title:${sbook.articles[sbook.lastLearnIndex].title}`,
  })
  nav('/practice-articles/' + sbook.id)
}

const showBookDetail = computed(() => {
  return !(isAdd || isEdit)
})

const { loading } = useGetDict()

function createCopy() {
  // 生成副本数据，不写入 store。经由 initialData 传给 EditBook，确认后才写入
  const copy = ensureCustomDictCopy(runtimeStore.editDict)
  copy.name = runtimeStore.editDict.name + ' (副本)'
  _copyData = copy
  isAdd = true
}

let articleResizeObserver: ResizeObserver | null = null

onMounted(() => {
  // id='new' 或 ?isAdd=true 均为新建场景（兼容从 /book/new 进入）
  if (route.query?.isAdd || route.params?.id === 'new') {
    isAdd = true
    runtimeStore.editDict = getDefaultDict()
  }
  window.addEventListener('resize', handleResize)
  if (typeof ResizeObserver !== 'undefined') {
    articleResizeObserver = new ResizeObserver(() => positionTranslations())
  }
  document.fonts?.ready?.then(() => positionTranslations())
})

onUnmounted(() => {
  window.removeEventListener('resize', handleResize)
  articleResizeObserver?.disconnect()
})

function handleResize() {
  if (displayMode === 'inline') {
    positionTranslations()
  }
}

function formClose() {
  if (isEdit) {
    isEdit = false
  } else if (isAdd) {
    if (_copyData) {
      // 创建副本场景：取消回到书籍详情
      _copyData = null
      isAdd = false
    } else {
      // 直接新建场景（/book/new）：取消返回上一页
      router.back()
    }
  } else {
    router.back()
  }
}

function handleSubmit() {
  _copyData = null
  isEdit = false
  isAdd = false
}

const { data: book_list } = useFetch(resourceWrap(DICT_LIST.ARTICLE.ALL)).json()

function reset() {
  MessageBox.confirm(
    '继续此操作会重置所有文章，并从官方书籍获取最新文章列表，学习记录不会被重置。确认恢复默认吗？',
    '恢复默认',
    async () => {
      let dict = findOfficialSourceDict(book_list.value ?? [], runtimeStore.editDict) as Dict
      if (dict && dict.id) {
        dict = await _getDictDataByUrl(dict, DictType.article)
        let rIndex = store.article.bookList.findIndex(v => v.id === runtimeStore.editDict.id)
        if (rIndex > -1) {
          let item = store.article.bookList[rIndex]
          item.articles = dict.articles
          item.length = dict.articles.length
          item.url = dict.url
          item.cover = dict.cover
          item.description = dict.description
          item.name = dict.name
          item.category = dict.category
          item.tags = dict.tags
          item.enName = dict.enName
          item.sourceId = String(dict.id)
          if (item.lastLearnIndex >= item.articles.length) {
            item.lastLearnIndex = Math.max(item.articles.length - 1, 0)
          }
          runtimeStore.editDict = item
          Toast.success('恢复成功')
          return
        }
      }
      Toast.error('恢复失败')
    },
    null,
    null,
    { t }
  )
}

const currentPractice = $computed(() => {
  if (runtimeStore.editDict.statistics?.length) {
    return runtimeStore.editDict.statistics.filter(v => v.title === selectArticle.title)
  }
  return []
})

const totalSpend = $computed(() => {
  if (runtimeStore.editDict.statistics?.length) {
    return msToHourMinute(total(runtimeStore.editDict.statistics, 'spend'))
  }
  return 0
})

function next() {
  if (!settingStore.articleAutoPlayNext) return
  startPlay = true
  let index = runtimeStore.editDict.articles.findIndex(v => v.id === selectArticle.id)
  if (index > -1) {
    //如果是最后一个
    if (index === runtimeStore.editDict.articles.length - 1) index = -1
    selectArticle = runtimeStore.editDict.articles[index + 1]
  }
}

const list = $computed(() => {
  return [
    getDefaultArticle({
      title: '介绍',
      id: -1,
    }),
  ].concat(runtimeStore.editDict.articles)
})

let showTranslate = $ref(true)
let startPlay = $ref(false)
let displayMode = $ref<'card' | 'inline' | 'line'>('inline')
let articleWrapperRef = $ref<HTMLElement>()

const handleVolumeUpdate = (volume: number) => {
  settingStore.articleSoundVolume = volume
}

const handleSpeedUpdate = (speed: number) => {
  settingStore.articleSoundSpeed = speed
}

const { playArticleTextAudio } = usePlayArticleTextAudio()

function playArticleTitleAudio() {
  playArticleTextAudio({ text: selectArticle.title }, audioRef)
}

function playArticleQuestionAudio() {
  if (!selectArticle?.question?.text) return
  playArticleTextAudio(
    {
      text: selectArticle.question.text,
      start: selectArticle.question.start,
      end: selectArticle.question.end,
    },
    audioRef
  )
}

function playArticleQuoteAudio() {
  if (!selectArticle?.quote?.text) return
  playArticleTextAudio(
    {
      text: selectArticle.quote.text,
      start: selectArticle.quote.start,
      end: selectArticle.quote.end,
    },
    audioRef
  )
}

// 计算段落数量
const paragraphCount = $computed(() => {
  if (!selectArticle.text) return 0
  return selectArticle.text.split('\n\n').filter(p => p.trim()).length
})

// 判断是否应该在段落下显示译文（card 模式且段落数 > 1）
const shouldShowInlineTranslation = $computed(() => {
  return displayMode === 'card' && paragraphCount > 1
})

// 定位翻译到原文下方
function positionTranslations() {
  if (loading.value || selectArticle.id === -1) return
  _nextTick(() => {
    requestAnimationFrame(() => {
    if (!articleWrapperRef) return
    const articleRect = articleWrapperRef.getBoundingClientRect()
    selectArticle.textTranslate.split('\n\n').forEach((paragraph, paraIndex) => {
      paragraph.split('\n').forEach((sentence, sentIndex) => {
        const location = `${paraIndex}-${sentIndex}`
        const sentenceClassName = `.word-${location}-0`
        const sentenceEl = articleWrapperRef?.querySelector(sentenceClassName)
        const translateClassName = `.translate-${location}`
        const translateEl = articleWrapperRef?.querySelector(translateClassName) as HTMLDivElement

        if (sentenceEl && translateEl && sentence) {
          const sentenceRect = sentenceEl.getBoundingClientRect()
          translateEl.style.opacity = '1'
          translateEl.style.top = sentenceRect.top - articleRect.top + 24 + 'px'
          const spaceEl = translateEl.firstElementChild as HTMLElement
          if (spaceEl) {
            spaceEl.style.width = sentenceRect.left - articleRect.left + 'px'
          }
        }
      })
    })
    })
  })
}

// 监听显示模式和文章变化，重新定位翻译
watch([() => displayMode, () => selectArticle.id, () => showTranslate], () => {
  if (displayMode !== 'card') {
    positionTranslations()
  }
})

watch(
  () => selectArticle.id,
  () => {
    showToc = false
    _nextTick(() => {
      articleRef?.scrollTo(0, 0)
    })
  }
)

watch(
  articleWrapperRef,
  (el, prev) => {
    if (prev) articleResizeObserver?.unobserve(prev)
    if (el) {
      articleResizeObserver?.observe(el)
      positionTranslations()
    }
  },
  { flush: 'post' }
)

watch(
  loading,
  value => {
    if (!value) nextTick(() => positionTranslations())
  },
  { immediate: true }
)

const { playSentenceAudio } = usePlaySentenceAudio()

function play(sentence: Sentence, onEnd: () => void) {
  playSentenceAudio(sentence, audioRef, onEnd)
}
</script>

<template>
  <div class="book-reader-page" v-loading="loading">
    <div v-if="showBookDetail" class="reader-shell">
      <header class="reader-header">
        <div class="reader-header__lead">
          <button type="button" class="reader-back" :title="$t('back')" :aria-label="$t('back')" @click="router.back()">
            <IconFluentArrowLeft20Regular width="18" aria-hidden="true" />
          </button>
          <div class="reader-header__titles">
            <span class="reader-eyebrow">{{ $t('book_detail') }}</span>
            <h1 class="reader-title">{{ runtimeStore.editDict.name }}</h1>
          </div>
        </div>
        <div class="reader-actions">
          <BaseButton
            v-if="runtimeStore.editDict.custom && runtimeStore.editDict.url"
            type="text"
            class="action-quiet"
            @click="reset"
          >
            {{ $t('restore_default') }}
          </BaseButton>
          <BaseButton v-if="!runtimeStore.editDict.custom" type="info" @click="createCopy">
            {{ $t('create_copy') }}
          </BaseButton>
          <BaseButton v-if="runtimeStore.editDict.custom" type="info" @click="isEdit = true">
            {{ $t('edit') }}
          </BaseButton>
          <BaseButton type="primary" :loading="studyLoading || loading" @click="startPractice">
            <IconFluentArrowRight16Regular width="16" class="btn-icon" aria-hidden="true" />
            {{ $t('learn') }}
          </BaseButton>
        </div>
      </header>

      <div class="reader-body">
        <div v-if="showToc" class="toc-backdrop" @click="showToc = false"></div>
        <aside class="toc-pane" :class="{ 'is-open': showToc }" :aria-label="$t('contents')">
          <div class="toc-pane__head">
            <span class="toc-pane__title">{{ $t('contents') }}</span>
            <span class="toc-pane__count">{{ list.length }}</span>
            <span class="toc-close-wrap">
              <BaseIcon class="toc-close" :title="$t('close')" @click="showToc = false">
                <IconFluentDismiss16Regular aria-hidden="true" />
              </BaseIcon>
            </span>
          </div>
          <ArticleList
            v-if="list.length"
            :show-desc="true"
            :show-translate="showTranslate"
            @click="handleCheckedChange"
            :list="list"
            :active-id="selectArticle.id"
          />
          <Empty v-else />
        </aside>

        <main class="reading-pane" :aria-label="selectArticle.title">
          <button type="button" class="toc-trigger" @click="showToc = true">
            <IconFluentTextListAbcUppercaseLtr20Regular width="16" aria-hidden="true" />
            <span>{{ $t('contents') }}</span>
            <span class="toc-trigger__count">{{ list.length }}</span>
          </button>

          <template v-if="selectArticle.id">
            <template v-if="selectArticle.id === -1">
              <div class="book-intro">
                <NuxtImg :src="runtimeStore.editDict?.cover" class="book-intro__cover" v-if="runtimeStore.editDict?.cover" alt="" />
                <div class="book-intro__text">
                  <span class="reader-eyebrow">{{ $t('introduction') }}</span>
                  <h2 class="book-intro__title">{{ runtimeStore.editDict.name }}</h2>
                  <p class="book-intro__desc">{{ runtimeStore.editDict.description }}</p>
                  <div class="book-intro__meta" v-if="totalSpend">
                    {{ $t('total_study_time') }} · {{ totalSpend }}
                  </div>
                </div>
              </div>
            </template>

            <template v-else>
              <div class="article-scroll" ref="articleRef">
                <article class="article-head">
                  <span class="reader-eyebrow">{{ selectArticle.id }} / {{ runtimeStore.editDict.articles?.length || 0 }}</span>
                  <div class="article-title-row">
                    <h2 class="article-title">
                      <ClickableEnglishText
                        :text="selectArticle.title"
                        word=""
                        :dictation="false"
                        :high-light="false"
                      />
                    </h2>
                    <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleTitleAudio" />
                  </div>
                  <p class="article-title-translate" v-if="showTranslate">{{ selectArticle.titleTranslate }}</p>

                  <div v-if="selectArticle?.question?.text" class="article-question">
                    <div class="article-question__label">{{ $t('question') }}</div>
                    <div class="article-question__text">
                      <ClickableEnglishText
                        :text="selectArticle?.question?.text"
                        word=""
                        :dictation="false"
                        :high-light="false"
                      />
                      <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleQuestionAudio" />
                    </div>
                    <div class="article-question__translate" v-if="showTranslate && selectArticle?.question?.translate">
                      {{ selectArticle.question.translate }}
                    </div>
                  </div>
                </article>

                <div
                  class="article-content"
                  :class="[showTranslate && displayMode !== 'card' && 'is-tall']"
                  ref="articleWrapperRef"
                >
                  <article>
                    <div class="article-section" v-for="(sections, i) in selectArticle.sections" :key="i">
                      <TypingSentenceItem
                        :class="displayMode === 'line' && 'is-line'"
                        v-for="(sentence, j) in sections"
                        :key="`${selectArticle.id}-${i}-${j}`"
                        :index="`${i}-${j}`"
                        :sentence="sentence"
                        :active="false"
                        :play="play"
                        :show-play-button="true"
                      />

                      <div v-if="showTranslate && selectArticle.textTranslate" class="reader-flow-trans">
                        <template v-if="paragraphCount === 1">{{ selectArticle.textTranslate }}</template>
                        <template v-else>{{ selectArticle.textTranslate.split('\n\n')[i] }}</template>
                      </div>
                    </div>

                    <div class="article-quote" v-if="selectArticle?.quote?.text">
                      <div class="article-quote__text">
                        <ClickableEnglishText
                          :text="selectArticle.quote.text"
                          word=""
                          :dictation="false"
                          :high-light="false"
                        />
                        <VolumeIcon :simple="true" :title="$t('play')" :cb="playArticleQuoteAudio" />
                      </div>
                      <div class="article-quote__translate" v-if="showTranslate && selectArticle?.quote?.translate">
                        {{ selectArticle?.quote?.translate }}
                      </div>
                    </div>
                  </article>

                </div>

                <section v-if="currentPractice.length" class="study-record">
                  <div class="study-record__head">
                    <h3>{{ $t('study_record') }}</h3>
                    <span>{{ $t('total_study_time') }} · {{ msToHourMinute(total(currentPractice, 'spend')) }}</span>
                  </div>
                  <div class="study-record__row" v-for="(i, idx) in currentPractice" :key="idx">
                    <span>{{ _dateFormat(i.startDate) }}</span>
                    <span>{{ msToHourMinute(i.spend) }}</span>
                  </div>
                </section>
              </div>

              <div class="reader-toolbar">
                <div class="reader-toolbar__audio">
                  <template v-if="selectArticle.audioSrc || selectArticle.audioFileId">
                    <ArticleAudio
                      ref="audioRef"
                      :article="selectArticle"
                      @update-speed="handleSpeedUpdate"
                      @update-volume="handleVolumeUpdate"
                      :autoplay="settingStore.articleAutoPlayNext && startPlay"
                      @ended="next"
                    />
                    <label class="autoplay-toggle">
                      <span>{{ $t('play_next_after_end') }}</span>
                      <Switch v-model="settingStore.articleAutoPlayNext" />
                    </label>
                  </template>
                </div>
                <div class="reader-toolbar__controls">
                  <BaseIcon :title="$t('toggle_translation')" :active="showTranslate" @click="showTranslate = !showTranslate">
                    <IconPhTranslate v-if="showTranslate" aria-hidden="true" />
                    <IconFluentTranslateOff16Regular v-else aria-hidden="true" />
                  </BaseIcon>
                  <BaseIcon
                    :title="$t('line_by_line')"
                    :active="displayMode === 'inline'"
                    @click="displayMode = 'inline'"
                  >
                    <IconFluentTextPositionThrough20Regular aria-hidden="true" />
                  </BaseIcon>
                  <BaseIcon :title="$t('single_line')" :active="displayMode === 'line'" @click="displayMode = 'line'">
                    <IconFluentTextAlignLeft16Regular aria-hidden="true" />
                  </BaseIcon>
                  <BaseIcon :title="$t('comparison')" :active="displayMode === 'card'" @click="displayMode = 'card'">
                    <IconFluentAlignSpaceFitVertical20Regular aria-hidden="true" />
                  </BaseIcon>
                </div>
              </div>
            </template>
          </template>
          <Empty v-else />
        </main>
      </div>
    </div>

    <div v-else class="edit-shell">
      <header class="reader-header">
        <div class="reader-header__lead">
          <button type="button" class="reader-back" :title="$t('back')" :aria-label="$t('back')" @click="formClose">
            <IconFluentArrowLeft20Regular width="18" aria-hidden="true" />
          </button>
          <div class="reader-header__titles">
            <span class="reader-eyebrow">{{ $t('my_books') }}</span>
            <h1 class="reader-title">{{ isAdd ? $t('create_book') : $t('edit_book') }}</h1>
          </div>
        </div>
      </header>
      <div class="edit-card">
        <EditBook
          :is-add="isAdd"
          :is-book="true"
          :initial-data="_copyData"
          @close="formClose"
          @submit="handleSubmit"
        />
      </div>
    </div>
  </div>
  <WordLookupPopover />
</template>

<style scoped lang="scss">
.book-reader-page {
  box-sizing: border-box;
  width: 100%;
  min-height: 100vh;
  padding: 22px 32px 32px;
  color: var(--ink);
}

.reader-shell,
.edit-shell {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  max-width: 1280px;
  min-height: calc(100vh - 54px);
  margin: 0 auto;
}

.reader-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 24px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--hairline);
}

.reader-header__lead {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.reader-back {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  margin-left: -8px;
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

.reader-header__titles {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.reader-eyebrow {
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 10px;
  font-weight: 500;
  line-height: 1.5;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.reader-title {
  margin: 0;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 25px;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.reader-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.action-quiet {
  color: var(--ink-faint) !important;
  font-size: 12.5px;
}

.btn-icon {
  width: 16px;
  height: 16px;
}

.reader-body {
  display: grid;
  grid-template-columns: minmax(250px, 300px) minmax(0, 1fr);
  gap: 28px;
  flex: 1;
  min-height: 0;
  padding-top: 22px;
}

.toc-pane {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 0;
  max-height: calc(100vh - 150px);
  padding: 12px 10px 10px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sheet);
}

.toc-pane__head {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px 10px;
  border-bottom: 1px solid var(--hairline-soft);
  margin-bottom: 10px;
}

.toc-pane__title {
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}

.toc-pane__count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
}

.toc-close-wrap {
  display: none;
  margin-left: auto;
}

.toc-backdrop {
  display: none;
}

.reading-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.toc-trigger {
  display: none;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  min-height: 36px;
  margin-bottom: 14px;
  padding: 6px 12px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  background: var(--paper-raised);
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.4;
  cursor: pointer;

  &__count {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 10.5px;
  }
}

.article-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 4px 8px 80px 2px;
  scrollbar-width: thin;
}

.article-head {
  padding-bottom: 14px;
}

.article-title-row {
  display: flex;
  align-items: flex-start;
  gap: 4px;
  margin-top: 6px;
}

.article-title {
  margin: 0;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 32px;
  font-weight: 500;
  line-height: 1.3;
  letter-spacing: 0;
}

.article-title-translate {
  margin: 6px 0 0;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 17px;
  line-height: 1.6;
}

.article-question {
  margin-top: 18px;
  padding: 12px 14px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-lg);
  background: var(--paper-raised);
}

.article-question__label {
  margin-bottom: 4px;
  color: var(--ink-faint);
  font-size: 10px;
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
  font-size: 18px;
  line-height: 1.55;
}

.article-question__translate {
  margin-top: 4px;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.65;
}

.article-content {
  position: relative;
  font-size: 20px;
  line-height: 1;
  color: var(--ink);

  &.is-tall {
    line-height: 2.1;
  }

  article {
    font-family: var(--font-en);
  }
}

.article-section {
  margin-bottom: 22px;
}

.article-quote {
  margin-top: 20px;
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
  font-size: 20px;
  font-style: italic;
  line-height: 1.5;
}

.article-quote__translate {
  margin-top: 4px;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.65;
}

.reader-flow-trans {
  margin: 10px 0 0;
  padding: 8px 12px;
  border-radius: var(--radius-md);
  background: color-mix(in srgb, var(--paper-sunken) 55%, transparent);
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.75;
  text-align: left;
}

.translate {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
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
  }
}

.space {
  display: inline-block;
  width: 8px;
}

.book-intro {
  display: flex;
  align-items: flex-start;
  gap: 24px;
  padding: 12px 0;
}

.book-intro__cover {
  width: 128px;
  border-radius: 4px 10px 10px 4px;
}

.book-intro__title {
  margin: 4px 0 10px;
  font-family: var(--font-serif);
  font-size: 30px;
  font-weight: 600;
  line-height: 1.3;
}

.book-intro__desc {
  margin: 0;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 15px;
  line-height: 1.8;
}

.book-intro__meta {
  margin-top: 16px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.study-record {
  margin-top: 28px;
  padding-top: 18px;
  border-top: 1px solid var(--hairline);
}

.study-record__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;

  h3 {
    margin: 0;
    font-family: var(--font-serif);
    font-size: 16px;
    font-weight: 600;
  }

  span {
    color: var(--ink-faint);
    font-size: 11.5px;
  }
}

.study-record__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-top: 1px solid var(--hairline-soft);
  color: var(--ink-soft);
  font-size: 12.5px;
  line-height: 1.5;

  span:first-child {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 11px;
  }
}

.reader-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 16px;
  box-sizing: border-box;
  margin-top: 12px;
  padding: 10px 12px 10px 16px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper-raised);
  box-shadow: var(--shadow-sheet);
}

.reader-toolbar__audio {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  min-width: 0;
}

.reader-toolbar__controls {
  display: flex;
  align-items: center;
  gap: 2px;
}

.autoplay-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
}

.edit-card {
  box-sizing: border-box;
  width: min(560px, 100%);
  margin: 26px auto 0;
  padding: 24px 26px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper-raised);
  box-shadow: var(--shadow-sheet);
}

@media (max-width: 1080px) {
  .book-reader-page {
    padding: 18px 24px 28px;
  }

  .reader-body {
    grid-template-columns: minmax(230px, 260px) minmax(0, 1fr);
    gap: 20px;
  }
}

@media (max-width: 900px) {
  .book-reader-page {
    min-height: calc(100dvh - 58px);
    padding: 14px 16px 28px;
  }

  .reader-shell,
  .edit-shell {
    min-height: calc(100dvh - 100px);
  }

  .reader-actions {
    width: 100%;
  }

  .reader-actions :deep(.base-button) {
    min-height: 44px;
  }

  .reader-body {
    display: block;
    padding-top: 16px;
  }

  .toc-pane {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    z-index: 1002;
    width: min(22rem, 88vw);
    max-height: none;
    border-radius: var(--radius-lg) 0 0 var(--radius-lg);
    transform: translateX(102%);
    transition: transform 0.22s ease;
    box-shadow: var(--shadow-dialog);

    &.is-open {
      transform: translateX(0);
    }
  }

  .toc-close-wrap {
    display: inline-flex;
  }

  .toc-backdrop {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 1001;
    background: var(--backdrop);
  }

  .toc-trigger {
    display: inline-flex;
  }

  .article-scroll {
    overflow: visible;
    padding: 4px 0 90px;
  }

  .article-title {
    font-size: 27px;
  }

  .article-content {
    font-size: 18px;
  }

  .reader-toolbar {
    position: sticky;
    bottom: 10px;
    z-index: 30;
  }

  .reader-toolbar__controls :deep(.icon-wrapper) {
    width: 44px;
    height: 44px;
  }

  .reader-back {
    width: 44px;
    height: 44px;
  }

  .edit-card {
    padding: 18px 16px;
    margin-top: 18px;
  }
}

@media (max-width: 480px) {
  .reader-title {
    font-size: 21px;
  }

  .article-title-row {
    align-items: center;
  }

  .article-title {
    font-size: 24px;
  }

  .book-intro {
    flex-direction: column;
  }
}

@media (prefers-reduced-motion: reduce) {
  .reader-back,
  .toc-pane,
  .translate .row {
    transition-duration: 0.01ms;
  }
}
</style>
