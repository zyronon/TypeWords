<script setup lang="ts">
import { BaseButton, BaseIcon, BasePage, DeleteIcon, PopConfirm, Progress, Toast } from '@/base'
import Book from '@/components/Book.vue'
import { APP_NAME, DICT_LIST } from '@/core/config/env.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { getDefaultDict } from '@/core/types/func.ts'
import type { DictResource } from '@/core/types/types.ts'
import { _getDictDataByUrl, msToHourMinute, resourceWrap, total, useNav } from '@/core/utils'
import { useFetch } from '@vueuse/core'
import dayjs from 'dayjs'
import isBetween from 'dayjs/plugin/isBetween'
import isoWeek from 'dayjs/plugin/isoWeek'
import { watch } from 'vue'
import { useRouter } from 'vue-router'
import { DictType } from '@/core/types/enum.ts'
import { usePracticeArticlePersistence } from '@/core/composables/usePracticePersistence.ts'

dayjs.extend(isoWeek)
dayjs.extend(isBetween)

useSeoMeta({
  title: `英语文章跟打练习｜${APP_NAME}`,
  description: '在电脑上进行英语文章跟打、逐句精听和键盘输入练习，通过真实语境提升英语阅读、听力与拼写能力。',
  ogTitle: `英语文章跟打练习｜${APP_NAME}`,
  ogDescription: '使用英语文章跟打、逐句精听和键盘输入练习，在真实语境中提升英语能力。',
  twitterTitle: `英语文章跟打练习｜${APP_NAME}`,
  twitterDescription: '使用英语文章跟打、逐句精听和键盘输入练习，在真实语境中提升英语能力。',
})

const { nav } = useNav()
const base = useBaseStore()
const store = useBaseStore()
const settingStore = useSettingStore()
const router = useRouter()
const runtimeStore = useRuntimeStore()
let isSaveData = $ref(false)
let loading = $ref(true)
const articlePersistence = usePracticeArticlePersistence()

watch(
  [() => store.load, () => runtimeStore.globalLoading],
  ([a, b]) => {
    if (a && !b) {
      init()
    }
  },
  { immediate: true }
)

async function onvisibilitychange() {
  if (!document.hidden) {
    //当页面可见时，检查是否需要从远程拉取数据
    const d = await articlePersistence.load()
    if (d) {
      isSaveData = true
    }
  }
}

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onvisibilitychange)
})

async function init() {
  document.removeEventListener('visibilitychange', onvisibilitychange)
  document.addEventListener('visibilitychange', onvisibilitychange)
  let studyIndex = store.article.studyIndex
  if (studyIndex >= 1) {
    if (!store.sbook.custom && !store.sbook.articles.length) {
      let dictList = await fetch(resourceWrap(DICT_LIST.ARTICLE.ALL)).then(r => r.json())
      let dict = await _getDictDataByUrl(store.sbook, DictType.article)
      let r = dictList.find(v => [v.enName, v.id].includes(store.sbook.id))
      if (r) {
        store.article.bookList[studyIndex].articles = dict.articles
        store.article.bookList[studyIndex].id = r.id
        store.article.bookList[studyIndex].enName = r.enName
        store.article.bookList[studyIndex].cover = r.cover
        store.article.bookList[studyIndex].category = r.category
        store.article.bookList[studyIndex].tags = r.tags
        store.article.bookList[studyIndex].url = r.url
        store.article.bookList[studyIndex].description = r.description
        store.article.bookList[studyIndex].name = r.name
      } else {
        store.article.bookList[studyIndex] = dict
      }
      store.article.bookList[studyIndex].length = dict.articles.length
      let s = store.article.bookList[studyIndex]
      if (s.lastLearnIndex > s.length) {
        store.article.bookList[studyIndex].lastLearnIndex = s.length
        store.article.bookList[studyIndex].complete = true
        //todo 后续加上
        // await resetCacheData()
      }
    }
  }
  const d = await articlePersistence.load()
  if (d) {
    isSaveData = true
  }
  loading = false
}

function startStudy() {
  // console.log(store.sbook.articles[1])
  // genArticleSectionData(cloneDeep(store.sbook.articles[1]))
  // return
  if (base.sbook.id) {
    if (!base.sbook.articles.length) {
      return Toast.warning('没有文章可学习！')
    }
    window.umami?.track('startStudyArticle', {
      name: base.sbook.name,
      custom: base.sbook.custom,
      complete: base.sbook.complete,
      s: `name:${base.sbook.name},index:${base.sbook.lastLearnIndex},title:${base.sbook.articles[base.sbook.lastLearnIndex].title}`,
    })
    nav('/practice-articles/' + store.sbook.id)
  } else {
    window.umami?.track('no-book')
    Toast.warning('请先选择一本书籍')
  }
}

let isMultiple = $ref(false)
let selectIds = $ref([])

function handleBatchDel() {
  selectIds.forEach(id => {
    let r = base.article.bookList.findIndex(v => v.id === id)
    if (r !== -1) {
      if (base.article.studyIndex === r) {
        base.article.studyIndex = -1
      }
      if (base.article.studyIndex > r) {
        base.article.studyIndex--
      }
      base.article.bookList.splice(r, 1)
    }
  })
  selectIds = []
  Toast.success('删除成功！')
}

function toggleSelect(item) {
  let rIndex = selectIds.findIndex(v => v === item.id)
  if (rIndex > -1) {
    selectIds.splice(rIndex, 1)
  } else {
    selectIds.push(item.id)
  }
}

async function goBookDetail(val: DictResource) {
  runtimeStore.editDict = getDefaultDict(val)
  // nav('book',{id: val.id})
  nav('/book/' + val.id)
}

const totalSpend = $computed(() => {
  if (base.sbook.statistics?.length) {
    return msToHourMinute(total(base.sbook.statistics, 'spend'))
  }
  return 0
})
const todayTotalSpend = $computed(() => {
  if (base.sbook.statistics?.length) {
    return msToHourMinute(
      total(
        base.sbook.statistics.filter(v => dayjs(v.startDate).isSame(dayjs(), 'day')),
        'spend'
      )
    )
  }
  return 0
})

const totalDay = $computed(() => {
  if (base.sbook.statistics?.length) {
    return new Set(base.sbook.statistics.map(v => dayjs(v.startDate).format('YYYY-MM-DD'))).size
  }
  return 0
})

const weekList = $computed(() => {
  const list = Array(7).fill(false)

  // 获取本周的起止时间
  const startOfWeek = dayjs().startOf('isoWeek') // 周一
  const endOfWeek = dayjs().endOf('isoWeek') // 周日

  store.sbook.statistics?.forEach(item => {
    const date = dayjs(item.startDate)
    if (date.isBetween(startOfWeek, endOfWeek, null, '[]')) {
      let idx = date.day()
      // dayjs().day() 0=周日, 1=周一, ..., 6=周六
      // 需要转换为 0=周一, ..., 6=周日
      if (idx === 0) {
        idx = 6 // 周日放到最后
      } else {
        idx = idx - 1 // 其余前移一位
      }
      list[idx] = true
    }
  })
  return list
})

const { data: recommendBookList, isFetching } = useFetch(resourceWrap(DICT_LIST.ARTICLE.RECOMMENDED)).json()
</script>

<template>
  <BasePage>
    <div class="articles-page">
      <div v-if="loading" class="articles-skeleton" aria-busy="true" aria-live="polite">
        <span class="sr-only">{{ $t('loading') }}</span>
        <div class="skeleton-desk">
          <div class="skeleton-current">
            <i class="sk sk--eyebrow"></i>
            <i class="sk sk--title"></i>
            <i class="sk sk--meta"></i>
            <i class="sk sk--metric"></i>
            <i class="sk sk--track"></i>
          </div>
          <div class="skeleton-sheet">
            <i class="sk sk--eyebrow"></i>
            <i class="sk sk--week"></i>
            <i class="sk sk--button"></i>
          </div>
        </div>
        <div class="skeleton-ledger"><i class="sk sk--ledger"></i></div>
        <div class="skeleton-shelf"><i v-for="n in 5" :key="n" class="sk sk--book"></i></div>
      </div>

      <template v-else>
        <section class="desk" :aria-label="$t('today_reading')">
          <div class="current" :class="{ 'is-empty': !base.sbook.id }">
            <div class="eyebrow">
              <span>{{ base.sbook.id ? $t('reading_now') : $t('start_learning') }}</span>
              <span v-if="base.sbook.id && (base.sbook.category || base.sbook.custom)" class="cat">
                {{ base.sbook.category || $t('custom') }}
              </span>
            </div>

            <template v-if="base.sbook.id">
              <div class="current-book">
                <Book
                  :is-add="false"
                  quantifier="篇"
                  :item="base.sbook"
                  :show-progress="false"
                  @click="goBookDetail(base.sbook as any)"
                />
                <div class="current-info">
                  <h1 class="book-title">
                    <button type="button" class="book-title-btn" @click="goBookDetail(base.sbook as any)">
                      {{ base.sbook.name }}
                    </button>
                  </h1>
                  <div class="book-count">
                    {{ base.sbook.lastLearnIndex || 0 }} / {{ base.sbook.length || base.sbook.articles?.length || 0 }} 篇
                  </div>
                  <p v-if="base.sbook.description" class="book-desc">{{ base.sbook.description }}</p>
                  <div class="book-links">
                    <NuxtLink to="/book-list" class="text-link">{{ $t('change_book') }}</NuxtLink>
                  </div>
                </div>
              </div>
              <div class="progress-wrap">
                <div class="progress-line">
                  <span class="percent" aria-hidden="true">{{ base.currentBookProgress }}<sup>%</sup></span>
                </div>
                <div
                  class="progress-track"
                  role="progressbar"
                  :aria-valuenow="base.currentBookProgress"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-label="base.sbook.name"
                >
                  <span class="progress-fill" :style="{ width: `${base.currentBookProgress}%` }"></span>
                </div>
              </div>
            </template>

            <template v-else>
              <h1 class="book-title book-title--empty">{{ $t('select_book_title') }}</h1>
              <div class="empty-action">
                <BaseButton type="primary" size="large" @click="router.push('/book-list')">
                  <IconFluentArrowRight16Regular class="btn-icon" aria-hidden="true" />
                  <span>{{ $t('select_book') }}</span>
                </BaseButton>
              </div>
            </template>
          </div>

          <aside class="today" :class="{ 'is-disabled': !base.sbook.id }" :aria-label="$t('today_reading')">
            <div class="note-head">
              <span>{{ isSaveData ? $t('last_reading') : $t('today_reading') }}</span>
              <span class="goal">{{ todayTotalSpend }}</span>
            </div>

            <div class="week-record">
              <div class="week-record__head">
                <span>{{ $t('this_week_record') }}</span>
                <span class="week-count">{{ weekList.filter(Boolean).length }} / 7</span>
              </div>
              <div class="week-days" role="img" :aria-label="$t('this_week_record')">
                <span
                  v-for="(done, i) in weekList"
                  :key="i"
                  class="week-day"
                  :class="{ 'is-done': done }"
                  :title="`${i + 1}`"
                >
                  <i aria-hidden="true"></i>{{ i + 1 }}
                </span>
              </div>
            </div>

            <div class="today-primary">
              <BaseButton
                type="primary"
                size="large"
                class="today-main"
                :disabled="!base.sbook.id"
                :loading="studyLoading"
                @click="startStudy"
              >
                <span>{{ isSaveData ? $t('continue_learning') : $t('start_learning') }}</span>
                <IconFluentArrowRight16Regular class="btn-icon" aria-hidden="true" />
              </BaseButton>
            </div>

            <div class="today-meta">
              <span><b>{{ todayTotalSpend }}</b>{{ $t('today_study_time') }}</span>
              <span><b>{{ totalDay }}</b>{{ $t('total_study_days') }}</span>
            </div>
          </aside>
        </section>

        <section class="ledger" :aria-label="$t('study_record')">
          <div class="ledger-stats">
            <div class="stat">
              <div class="value">{{ todayTotalSpend }}</div>
              <div class="label">{{ $t('today_study_time') }}</div>
            </div>
            <div class="stat">
              <div class="value">{{ totalDay }}<small>{{ $t('days_unit') }}</small></div>
              <div class="label">{{ $t('total_study_days') }}</div>
            </div>
            <div class="stat">
              <div class="value">{{ totalSpend }}</div>
              <div class="label">{{ $t('total_study_time') }}</div>
            </div>
          </div>
          <div class="ledger-week">
            <div class="week-bars" role="img" :aria-label="$t('this_week_record')">
              <div v-for="(done, i) in weekList" :key="i" class="day" :class="{ 'has-study': done }">
                <span class="bar"></span>
                <span class="d">{{ i + 1 }}</span>
              </div>
            </div>
          </div>
        </section>

        <section class="shelf-section" aria-labelledby="bookshelf-title">
          <div class="section-head">
            <h2 id="bookshelf-title" class="section-title">{{ $t('my_books') }}</h2>
            <div class="section-actions">
              <template v-if="base.article.bookList.length > 1">
                <button
                  type="button"
                  class="section-action"
                  :class="{ 'is-active': isMultiple }"
                  :aria-pressed="isMultiple"
                  @click="((isMultiple = !isMultiple), (selectIds = []))"
                >
                  {{ isMultiple ? $t('cancel') : $t('manage_books') }}
                </button>
                <PopConfirm v-if="isMultiple && selectIds.length" :title="$t('delete_selected_books')" @confirm="handleBatchDel">
                  <button type="button" class="shelf-delete">
                    <DeleteIcon aria-hidden="true" />
                    <span>{{ $t('delete') }}</span>
                    <i>{{ selectIds.length }}</i>
                  </button>
                </PopConfirm>
              </template>
              <button type="button" class="section-action" @click="nav('/book/new', { isAdd: true })">
                {{ $t('create_personal_book') }}
              </button>
              <NuxtLink to="/book-list" class="section-action">{{ $t('discover_more') }}</NuxtLink>
            </div>
          </div>

          <div class="shelf" :class="{ 'is-managing': isMultiple }">
            <Book
              v-for="(item, j) in base.article.bookList"
              :key="item.id ?? j"
              :is-add="false"
              :is-user="true"
              quantifier="篇"
              :item="item"
              :checked="selectIds.includes(item.id)"
              :selected="isMultiple && selectIds.includes(item.id)"
              :show-checkbox="isMultiple && j >= 1"
              @check="() => toggleSelect(item)"
              @click="goBookDetail(item as any)"
            />
            <Book :is-add="true" :add-label="$t('new_book')" @click="router.push('/book-list')" />
          </div>
        </section>
      </template>
    </div>
  </BasePage>
</template>

<style scoped lang="scss">
.articles-page {
  width: 100%;
  min-width: 0;
  color: var(--ink);
}

.btn-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.desk {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(300px, 0.9fr);
  gap: clamp(28px, 4vw, 52px);
  align-items: start;
  padding-top: 36px;
}

.current {
  position: relative;
  min-width: 0;
  padding: 4px 0 4px 24px;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 4px;
    bottom: 4px;
    width: 2px;
    border-radius: 2px;
    background: var(--hairline);
  }

  &:not(.is-empty)::before {
    background: var(--green-muted);
  }
}

.eyebrow {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-bottom: 16px;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.16em;

  .cat {
    font-family: var(--font-mono);
    font-size: 10.5px;
    letter-spacing: 0.06em;
    opacity: 0.85;
  }
}

.current-book {
  display: flex;
  align-items: flex-start;
  gap: 22px;

  :deep(.book-item) {
    flex: 0 0 118px;
    width: 118px;
  }

  :deep(.book-cover) {
    height: 164px;
  }
}

.current-info {
  flex: 1;
  min-width: 0;
  padding-top: 2px;
}

.book-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 36px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.01em;
  color: var(--ink);
  overflow-wrap: anywhere;

  &--empty {
    padding-top: 8px;
  }
}

.book-title-btn {
  display: inline;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  text-align: left;
  cursor: pointer;
  transition: color 0.18s ease;

  &:hover {
    color: var(--green);
  }
}

.book-count {
  margin-top: 6px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.5;
}

.book-desc {
  margin: 12px 0 0;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.7;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.book-links {
  margin-top: 12px;
}

.text-link {
  display: inline;
  padding: 0;
  border: 0;
  border-bottom: 1px solid transparent;
  background: transparent;
  color: var(--green);
  font-size: 12px;
  line-height: 1.5;
  text-decoration: none;
  cursor: pointer;
  transition: border-color 0.15s ease;

  &:hover {
    border-bottom-color: var(--green);
  }
}

.progress-wrap {
  max-width: 420px;
  margin-top: 26px;
}

.progress-line {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
}

.percent {
  font-family: var(--font-en);
  font-size: 54px;
  line-height: 0.95;
  letter-spacing: -0.02em;
  color: var(--ink);
  font-variant-numeric: lining-nums;

  sup {
    margin-left: 2px;
    font-size: 20px;
    color: var(--ink-faint);
  }
}

.progress-track {
  position: relative;
  height: 4px;
  margin-top: 14px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--paper-sunken);
}

.progress-fill {
  position: absolute;
  inset: 0 auto 0 0;
  display: block;
  border-radius: inherit;
  background: var(--green);
  transition: width 0.3s ease;
}

.empty-action {
  margin-top: 24px;
}

.today {
  box-sizing: border-box;
  padding: 22px 24px 20px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sheet);

  &.is-disabled {
    background: var(--paper);
    border-style: dashed;
    box-shadow: none;
  }
}

.note-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.14em;

  .goal {
    font-family: var(--font-mono);
    font-size: 11px;
    letter-spacing: 0.02em;
  }
}

.week-record {
  margin-bottom: 20px;
}

.week-record__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
  color: var(--ink-soft);
  font-size: 12.5px;
  line-height: 1.5;
}

.week-count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
}

.week-days {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}

.week-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 5px 0 4px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-md);
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 9.5px;
  line-height: 1.2;

  i {
    width: 5px;
    height: 5px;
    border-radius: 999px;
    background: var(--hairline);
  }

  &.is-done {
    background: var(--green-wash);
    border-color: color-mix(in srgb, var(--green) 24%, transparent);
    color: var(--green);

    i {
      background: var(--green);
    }
  }
}

.today-primary :deep(.base-button) {
  width: 100%;
  height: 44px;
  font-size: 14px;
}

.today-meta {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;

  b {
    margin-right: 6px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 16px;
    font-weight: 500;
  }
}

.ledger {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(240px, 0.92fr);
  margin-top: 40px;
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
}

.ledger-stats {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  padding: 20px 26px 20px 0;
}

.stat {
  min-width: 0;

  .value {
    display: flex;
    align-items: baseline;
    gap: 3px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 25px;
    line-height: 1.1;
    font-variant-numeric: lining-nums;
    white-space: nowrap;

    small {
      color: var(--ink-faint);
      font-family: var(--font-ui);
      font-size: 11px;
      font-weight: 400;
    }
  }

  .label {
    margin-top: 7px;
    color: var(--ink-faint);
    font-size: 11.5px;
    line-height: 1.5;
    white-space: nowrap;
  }
}

.ledger-week {
  display: flex;
  align-items: center;
  padding: 16px 0 16px 26px;
  border-left: 1px solid var(--hairline-soft);
}

.week-bars {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  align-items: end;
  gap: 10px;
  width: 100%;
  height: 54px;
}

.day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  height: 100%;

  .bar {
    display: block;
    width: 100%;
    max-width: 14px;
    height: 12px;
    border-radius: 2px 2px 1px 1px;
    background: var(--paper-sunken);
  }

  .d {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 9.5px;
    line-height: 1;
  }

  &.has-study {
    .bar {
      height: 34px;
      background: var(--green-muted);
    }

    .d {
      color: var(--green);
    }
  }
}

.shelf-section {
  margin-top: 36px;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 20px;
  margin-bottom: 16px;
}

.section-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 19px;
  font-weight: 600;
  line-height: 1.4;
}

.section-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 18px;
}

.section-action {
  display: inline-flex;
  align-items: center;
  min-height: 28px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.4;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s ease;

  &:hover,
  &.is-active {
    color: var(--green);
  }

  &.is-active {
    font-weight: 500;
  }
}

.shelf-delete {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--red);
  font-size: 12.5px;
  cursor: pointer;

  svg {
    width: 15px;
    height: 15px;
  }

  i {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--red-wash);
    font-family: var(--font-mono);
    font-size: 10px;
    font-style: normal;
  }

  &:hover {
    border-color: var(--red);
    background: var(--red-wash);
  }
}

.shelf {
  display: flex;
  align-items: flex-end;
  gap: 22px;
  padding: 4px 4px 16px;
  overflow-x: auto;
  overflow-y: hidden;
  border-bottom: 1px solid var(--hairline);
  scrollbar-width: thin;

  &.is-managing :deep(.book-item:not(.is-checkable)) {
    opacity: 0.5;
  }
}

/* skeleton */
.sk {
  display: block;
  border-radius: var(--radius-sm);
  background: var(--paper-sunken);
}

.skeleton-desk {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(300px, 0.9fr);
  gap: 48px;
  padding-top: 36px;
}

.skeleton-current,
.skeleton-sheet {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.skeleton-sheet {
  padding: 24px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-lg);
}

.sk--eyebrow { width: 90px; height: 11px; }
.sk--title { width: 58%; height: 38px; }
.sk--meta { width: 150px; height: 12px; }
.sk--metric { width: 120px; height: 52px; margin-top: 18px; }
.sk--track { width: 100%; max-width: 420px; height: 4px; }
.sk--week { width: 100%; height: 42px; }
.sk--button { width: 100%; height: 44px; margin-top: 8px; }
.skeleton-ledger {
  margin-top: 40px;
  padding: 22px 0;
  border-top: 1px solid var(--hairline-soft);
  border-bottom: 1px solid var(--hairline-soft);
}
.sk--ledger { width: 72%; height: 42px; }
.skeleton-shelf {
  display: flex;
  gap: 22px;
  margin-top: 36px;
}
.sk--book { flex: 0 0 128px; width: 128px; height: 176px; }

@media (max-width: 900px) {
  .desk,
  .skeleton-desk {
    grid-template-columns: minmax(0, 1fr);
    gap: 26px;
  }

  .ledger {
    grid-template-columns: minmax(0, 1fr);
  }

  .ledger-stats {
    padding-right: 0;
  }

  .ledger-week {
    padding-left: 0;
    border-left: 0;
    border-top: 1px solid var(--hairline-soft);
  }
}

@media (max-width: 720px) {
  .desk {
    padding-top: 18px;
    gap: 22px;
  }

  .current {
    padding-left: 16px;
  }

  .current-book {
    gap: 16px;

    :deep(.book-item) {
      flex-basis: 100px;
      width: 100px;
    }

    :deep(.book-cover) {
      height: 142px;
    }
  }

  .book-title {
    font-size: 27px;
  }

  .book-desc {
    -webkit-line-clamp: 2;
  }

  .percent {
    font-size: 46px;
  }

  .today {
    padding: 18px 16px 16px;
  }

  .today-primary :deep(.base-button),
  .section-action,
  .shelf-delete {
    min-height: 44px;
  }

  .section-actions {
    gap: 4px 14px;
  }

  .shelf {
    gap: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .progress-fill,
  .text-link {
    transition-duration: 0.01ms;
  }
}
</style>
