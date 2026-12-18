<script setup lang="ts">
import { useBaseStore } from '@/core/stores/base.ts'
import { useRouter } from 'vue-router'
import {
  BaseButton,
  BaseIcon,
  Calendar,
  DeleteIcon,
  Dialog,
  PopConfirm,
  Switch,
  Toast,
  Tooltip,
} from '@/base'
import {
  _getDictDataByUrl,
  _nextTick,
  debounce,
  getShufflePracticeWords,
  isMobile,
  loadJsLib,
  msToHourMinute,
  resourceWrap,
  type ShufflePracticeSetting,
  total,
  useNav,
} from '@/core/utils'
import BasePage from '@/base/BasePage.vue'
import type { DictResource, Statistics } from '@/core/types/types.ts'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import Book from '@/components/Book.vue'
import { getDefaultDict } from '@/core/types/func.ts'
import PracticeSettingDialog from '@/components/word/PracticeSettingDialog.vue'
import ChangeLastPracticeIndexDialog from '@/components/word/ChangeLastPracticeIndexDialog.vue'
import { useSettingStore } from '@/core/stores/setting.ts'
import {
  APP_NAME,
  DICT_LIST,
  LIB_JS_URL,
  Old_Host,
  Origin,
  TourConfig,
  WordPracticeModeNameMap,
  WordPracticeModeUrlMap,
} from '@/core/config/env.ts'
import PracticeWordListDialog from '@/components/word/PracticeWordListDialog.vue'
import ShufflePracticeSettingDialog from '@/components/word/ShufflePracticeSettingDialog.vue'
import { flushStatToStore } from '@/core/composables/usePracticePersistence'
import { useDataSyncPersistence } from '@/core/composables/useDataSyncPersistence'
import { WordPracticeMode } from '@/core/types/enum.ts'
import {
  type PracticeWordCache,
  UnsupportedPracticeCacheVersionError,
  usePracticeWordPersistence,
} from '@/core/composables/practice-words/practice-word-session.ts'
import dayjs from 'dayjs'
import { getActiveCustomFlowId, getUserFlow } from '@/core/composables/practice-words/practice-flow-runtime.ts'
import { createStudyTask } from '@/core/composables/practice-words/study-task.ts'
import { useI18n } from 'vue-i18n'

const store = useBaseStore()
const settingStore = useSettingStore()
const wordPersistence = usePracticeWordPersistence()
const dataSync = useDataSyncPersistence()
const router = useRouter()
const { nav } = useNav()
const runtimeStore = useRuntimeStore()
const { t, locale } = useI18n()
let loading = $ref(true)
let isSaveData = $ref(false)
let unsupportedCacheVersion = false

const localeTag = computed(() => {
  const map: Record<string, string> = { zh: 'zh-CN', tw: 'zh-TW' }
  return map[locale.value] || locale.value || 'en-US'
})
const numberFormatter = computed(() => {
  try {
    return new Intl.NumberFormat(localeTag.value)
  } catch {
    return new Intl.NumberFormat('en-US')
  }
})
function formatNumber(value: number) {
  return numberFormatter.value.format(Number(value) || 0)
}

async function loadPracticeCache() {
  try {
    return await wordPersistence.load()
  } catch (error) {
    if (!(error instanceof UnsupportedPracticeCacheVersionError)) throw error
    unsupportedCacheVersion = true
    Toast.error('练习缓存来自更高版本，请升级后再继续')
    return null
  }
}

const shouldShowDialogPracticeMode = [WordPracticeMode.Shuffle, WordPracticeMode.ShuffleWordsTest]

useSeoMeta({
  title: `在线背单词与英语打字练习｜${APP_NAME}`,
  description: '在电脑上选择 CET-4、CET-6、考研、GRE、IELTS 等词库，通过键盘跟打、拼写和科学间隔复习高效背单词。',
  ogTitle: `在线背单词与英语打字练习｜${APP_NAME}`,
  ogDescription: '在电脑上用键盘打字背单词，支持 50+ 词库和科学间隔复习。',
  twitterTitle: `在线背单词与英语打字练习｜${APP_NAME}`,
  twitterDescription: '在电脑上用键盘打字背单词，支持 50+ 词库和科学间隔复习。',
})

let practiceData = $ref<PracticeWordCache>({
  taskWords: {
    new: [],
    review: [],
  },
} as any)
let dueReviewCount = $ref(0)

function refreshStudyTask() {
  const result = createStudyTask()
  practiceData.taskWords = result.taskWords
  dueReviewCount = result.dueReviewCount
  return result
}

function toggleAutoAddRandomReview(enabled: boolean) {
  settingStore.autoAddRandomReviewWhenNoDue = enabled
  const result = refreshStudyTask()
  if (!enabled) return
  if (result.randomReviewCount > 0) {
    Toast.success(`已将 ${result.randomReviewCount} 个随机复习词加入本次学习`)
  } else {
    Toast.warning('暂无单词可以复习，先学习一些新词后再来看看吧')
  }
}

const effectiveReviewRatio = $computed(() => {
  const dict = store.sdict
  const isEnd = dict.length !== 1 && dict.lastLearnIndex >= dict.length - 1
  return isEnd ? settingStore.wordReviewRatio || 1 : settingStore.wordReviewRatio
})

const reviewWordLimit = $computed(() => {
  return Math.max(0, Math.floor(store.sdict.perDayStudyNumber * effectiveReviewRatio))
})

const reviewWordTip = $computed(() => {
  const dailyGoal = store.sdict.perDayStudyNumber
  const actualCount = practiceData?.taskWords?.review?.length ?? 0
  const rule = `复习词来自记忆曲线中今天及以前到期的已学单词，并会排除本组新词、已掌握词和已忽略词。“${effectiveReviewRatio} 倍”只决定数量上限：每日新词目标 ${dailyGoal} × ${effectiveReviewRatio}，本组最多安排 ${reviewWordLimit} 个。\n`

  if (isSaveData) {
    return `${rule}当前是已生成的未完成任务，共安排 ${actualCount} 个复习词；\n实际数量取决于任务生成时符合条件的到期词，不会用未到期词补足。`
  }
  if (reviewWordLimit === 0) {
    return `${rule}当前数量上限为 0，因此本组不安排复习词。`
  }
  if (dueReviewCount === 0 && actualCount > 0) {
    return `${rule}当前没有到期复习词，已按“加入随机复习”设置从已学单词中随机加入 ${actualCount} 个。`
  }
  if (actualCount < reviewWordLimit) {
    return `${rule}当前只有 ${actualCount} 个符合条件的到期词，因此本组安排 ${actualCount} 个，不会用未到期词补足。`
  }
  return `${rule}当前本组安排 ${actualCount} 个，已达到数量上限。`
})

async function resetCacheData() {
  if (unsupportedCacheVersion) return
  isSaveData && flushStatToStore(practiceData.statStoreData)
  isSaveData = false
  practiceData.practiceData = null
  practiceData.statStoreData = null
  practiceData.sessionSnapshot = undefined
  await wordPersistence.clear()
}

// runtimeStore.globalLoading练习界面，退出时会调用一个保存，可能会卡住。当调用完成再init
//  immediate: true 比 onUmMounted 先执行，只能延时执行
watch(
  [() => store.load, () => runtimeStore.globalLoading],
  debounce(([a, b]) => {
    if (a && !b) {
      init()
      _nextTick(async () => {
        const Shepherd = await loadJsLib('Shepherd', LIB_JS_URL.SHEPHERD)
        const tour = new Shepherd.Tour(TourConfig)
        tour.on('cancel', () => {
          localStorage.setItem('tour-guide', '1')
        })
        tour.addStep({
          id: 'step1',
          text: '点击这里选择一本词典开始学习',
          attachTo: {
            element: '#step1',
            on: 'bottom',
          },
          buttons: [
            {
              text: `下一步（1/${TourConfig.total}）`,
              action() {
                tour.next()
                router.push('/dict-list')
              },
            },
          ],
        })
        const r = localStorage.getItem('tour-guide')
        if (settingStore.first && !r && !isMobile()) tour.start()
      }, 500)
    }
  }),
  { immediate: true }
)

async function onvisibilitychange() {
  if (!document.hidden) {
    //当页面可见时，检查是否需要从缓存恢复
    const d = await loadPracticeCache()
    if (d) {
      practiceData = d
      isSaveData = true
    }
  }
}

async function init() {
  document.removeEventListener('visibilitychange', onvisibilitychange)
  document.addEventListener('visibilitychange', onvisibilitychange)

  let studyIndex = store.word.studyIndex
  if (studyIndex >= 3) {
    if (!store.sdict.custom && !store.sdict.words.length) {
      let dictList = await fetch(resourceWrap(DICT_LIST.WORD.ALL)).then(r => r.json())
      let dict = await _getDictDataByUrl(store.sdict)
      let r = dictList.find(v => [v.enName, v.id].includes(store.sdict.id))
      if (r) {
        store.word.bookList[studyIndex].words = dict.words
        store.word.bookList[studyIndex].id = r.id
        store.word.bookList[studyIndex].enName = r.enName
        store.word.bookList[studyIndex].cover = r.cover
        store.word.bookList[studyIndex].category = r.category
        store.word.bookList[studyIndex].tags = r.tags
        store.word.bookList[studyIndex].url = r.url
        store.word.bookList[studyIndex].description = r.description
        store.word.bookList[studyIndex].name = r.name
      } else {
        store.word.bookList[studyIndex] = dict
      }
      store.word.bookList[studyIndex].length = dict.words.length
      let s = store.word.bookList[studyIndex]
      if (s.lastLearnIndex > s.length) {
        store.word.bookList[studyIndex].lastLearnIndex = s.length
        store.word.bookList[studyIndex].complete = true
        await resetCacheData()
      }
    }
  }

  if (!practiceData?.taskWords.new.length && store.sdict.words.length) {
    const d = await loadPracticeCache()
    if (d) {
      practiceData = d
      isSaveData = true
    } else if (!unsupportedCacheVersion) {
      refreshStudyTask()
    }
  }
  loading = false
}

async function startPractice(practiceMode: WordPracticeMode, resetCache: boolean = false): Promise<void> {
  if (unsupportedCacheVersion) {
    Toast.error('当前客户端无法读取这份练习缓存，请升级后再继续')
    return
  }
  if (practiceMode === WordPracticeMode.Custom) {
    const activeCustomFlowId = getActiveCustomFlowId()
    if (!activeCustomFlowId || !getUserFlow(activeCustomFlowId)) {
      Toast.warning('请先创建并激活一个自定义流程')
      router.push('/practice-flow-editor')
      return
    }
  }
  if (resetCache) await resetCacheData()

  if (shouldShowDialogPracticeMode.includes(practiceMode) && !isSaveData) {
    editingWordPracticeMode = practiceMode
    showShufflePracticeSettingDialog = true
    return
  }

  if (store.sdict.id) {
    if (!store.sdict.words.length) {
      Toast.warning('没有单词可学习！')
      return
    }

    settingStore.wordPracticeMode = practiceMode

    window.umami?.track('startStudyWord', {
      name: store.sdict.name,
      index: String(store.sdict.lastLearnIndex),
      perDayStudyNumber: String(store.sdict.perDayStudyNumber),
      custom: store.sdict.custom,
      complete: store.sdict.complete,
      wordPracticeMode: String(settingStore.wordPracticeMode),
    })
    //把是否是第一次设置为false
    if (settingStore.first) settingStore.first = false
    nav(WordPracticeModeUrlMap[practiceMode] + '/' + store.sdict.id, {}, practiceData)
  } else {
    window.umami?.track('no-dict')
    Toast.warning('请先选择一本词典')
  }
}

function freePractice() {
  startPractice(WordPracticeMode.Free, settingStore.wordPracticeMode !== WordPracticeMode.Free)
}

function systemPractice() {
  const currentMode = settingStore.wordPracticeMode
  const isFree = currentMode === WordPracticeMode.Free
  startPractice(isFree ? WordPracticeMode.System : currentMode, isFree)
}

let editingWordPracticeMode = $ref(0)

let showPracticeSettingDialog = $ref(false)
let showShufflePracticeSettingDialog = $ref(false)
let showChangeLastPracticeIndexDialog = $ref(false)
let showPracticeWordListDialog = $ref(false)
let showCalendarDialog = $ref(false)

type StudyDayRow = Statistics & { dictName: string }

let showStudyDayDialog = $ref(false)
let selectedStudyDateKey = $ref('')
let studyDayRecords = $ref<StudyDayRow[]>([])

const allWordStatistics = $computed(() => store.word.bookList.flatMap(book => book.statistics ?? []))

const cacheSpendMs = $computed(() => practiceData.statStoreData?.spend ?? 0)

const todayDateKey = $computed(() => dayjs().format('YYYY-MM-DD'))

/**
 * 缓存记录中每一天对应的学习毫秒数 Map<'YYYY-MM-DD', spendMs>
 * 有 segments 时按片段精确分组，否则退回到 startDate + spend 整体归一天
 */
const cacheDaySpendMap = $computed((): Map<string, number> => {
  const st = practiceData.statStoreData
  const map = new Map<string, number>()
  if (!st?.spend) return map
  if (Array.isArray(st.segments) && st.segments.length > 0) {
    for (const [segStart, segEnd] of st.segments) {
      const key = dayjs(segStart).format('YYYY-MM-DD')
      map.set(key, (map.get(key) ?? 0) + (segEnd - segStart))
    }
  } else {
    // 老数据 / 无 segments：全部归到 startDate 那天
    map.set(dayjs(st.startDate).format('YYYY-MM-DD'), st.spend)
  }
  return map
})

const todayCacheMs = $computed(() => cacheDaySpendMap.get(todayDateKey) ?? 0)

const calendarHighlightDates = $computed(() => {
  const set = new Set<string>()
  for (const s of allWordStatistics) {
    set.add(dayjs(s.startDate).format('YYYY-MM-DD'))
  }
  // 把缓存记录中所有出现过的天都高亮（支持跨天）
  for (const key of cacheDaySpendMap.keys()) {
    set.add(key)
  }
  return [...set]
})

/** 已落库统计总毫秒（全 bookList） */
const persistedTotalMs = $computed(() => total(allWordStatistics, 'spend'))

const todayPersistedMs = computed(() => {
  const rows = allWordStatistics.filter(v => dayjs(v.startDate).isSame(dayjs(), 'day'))
  return total(rows, 'spend')
})

const todaySpendMs = computed(() => todayPersistedMs.value + todayCacheMs)
const totalSpendMs = computed(() => persistedTotalMs + cacheSpendMs)

const totalSpend = computed(() => {
  if (!totalSpendMs.value) return '0'
  return msToHourMinute(totalSpendMs.value)
})

const todayTotalSpend = computed(() => {
  if (!todaySpendMs.value) return '0'
  return msToHourMinute(todaySpendMs.value)
})

const totalDay = $computed(() => {
  const set = new Set(allWordStatistics.map(v => dayjs(v.startDate).format('YYYY-MM-DD')))
  // 把缓存记录中所有出现过的天都计入（支持跨天）
  for (const key of cacheDaySpendMap.keys()) {
    set.add(key)
  }
  return set.size
})

const todayStat = computed(() => {
  const minutes = Math.floor(todaySpendMs.value / 60000)
  const value = minutes > 0 ? formatNumber(minutes) : todaySpendMs.value > 0 ? '<1' : '0'
  return { value, unit: t('minutes'), label: t('today_study'), a11y: `${t('today_study')}: ${todayTotalSpend.value}` }
})

const daysStat = computed(() => ({
  value: formatNumber(totalDay),
  unit: t('unit_days'),
  label: t('study_days'),
  a11y: `${t('total_study_days')}: ${totalDay} ${t('unit_days')}`,
}))

const totalStat = computed(() => {
  const totalMinutes = Math.floor(totalSpendMs.value / 60000)
  if (totalMinutes >= 60) {
    return {
      value: formatNumber(Math.floor(totalMinutes / 60)),
      unit: t('unit_hours'),
      label: t('total_invested'),
      a11y: `${t('total_invested')}: ${totalSpend.value}`,
    }
  }
  return {
    value: formatNumber(totalMinutes),
    unit: t('minutes'),
    label: t('total_invested'),
    a11y: `${t('total_invested')}: ${totalSpend.value}`,
  }
})

const weekDays = computed(() => {
  const daySpendMap = new Map<string, number>()
  for (const stat of allWordStatistics) {
    const key = dayjs(stat.startDate).format('YYYY-MM-DD')
    daySpendMap.set(key, (daySpendMap.get(key) ?? 0) + (Number(stat.spend) || 0))
  }
  for (const [key, ms] of cacheDaySpendMap.entries()) {
    daySpendMap.set(key, (daySpendMap.get(key) ?? 0) + ms)
  }

  const today = dayjs()
  const rawDays: Array<{ key: string; date: Date; spendMs: number }> = []
  for (let i = 6; i >= 0; i--) {
    const date = today.subtract(i, 'day')
    const key = date.format('YYYY-MM-DD')
    rawDays.push({ key, date: date.toDate(), spendMs: daySpendMap.get(key) ?? 0 })
  }
  const maxSpend = Math.max(...rawDays.map(day => day.spendMs), 1)

  let narrowFormatter: Intl.DateTimeFormat
  let shortFormatter: Intl.DateTimeFormat
  try {
    narrowFormatter = new Intl.DateTimeFormat(localeTag.value, { weekday: 'narrow' })
    shortFormatter = new Intl.DateTimeFormat(localeTag.value, { weekday: 'short' })
  } catch {
    narrowFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'narrow' })
    shortFormatter = new Intl.DateTimeFormat('en-US', { weekday: 'short' })
  }

  return rawDays.map(day => {
    const minutes = Math.floor(day.spendMs / 60000)
    const hasStudy = day.spendMs > 0
    const height = hasStudy ? Math.max(14, Math.round((day.spendMs / maxSpend) * 100)) : 8
    const label = narrowFormatter.format(day.date)
    const fullLabel = shortFormatter.format(day.date)
    return {
      key: day.key,
      isToday: day.key === todayDateKey,
      hasStudy,
      height,
      label,
      title: `${fullLabel} · ${minutes > 0 ? `${minutes} ${t('minutes')}` : todayTotalSpend.value && day.key === todayDateKey ? todayTotalSpend.value : `0 ${t('minutes')}`}`,
    }
  })
})

const progress = computed(() => {
  if (!store.sdict.id) return 0
  const value = store.sdict.complete ? 100 : store.currentStudyProgress
  return Math.min(100, Math.max(0, Number(value) || 0))
})

const totalLength = computed(() => Number(store.sdict.length || store.sdict.words?.length || 0))

const learnedCount = computed(() => {
  if (!store.sdict.id) return 0
  if (store.sdict.complete) return totalLength.value
  return Math.min(Math.max(0, Number(store.sdict.lastLearnIndex) || 0), totalLength.value)
})

const progressTextLeft = $computed(() => {
  if (store.sdict.complete) return '已学完，进入总复习阶段'
  return '当前进度：已学' + store.currentStudyProgress + '%'
})

const freePracticeText = computed(() =>
  settingStore.wordPracticeMode === WordPracticeMode.Free && isSaveData ? t('continue_free_practice') : t('free_practice')
)

const studyDayDialogTitle = computed(() => {
  if (!selectedStudyDateKey) return ''
  try {
    const label = new Intl.DateTimeFormat(localeTag.value, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(dayjs(selectedStudyDateKey).toDate())
    return `${label} · ${t('study_record')}`
  } catch {
    return `${selectedStudyDateKey} · ${t('study_record')}`
  }
})

function sessionRoleLabel(role?: StudyDayRow['sessionRole']) {
  if (role === 'start') return t('study_started')
  if (role === 'middle') return t('study_in_progress')
  if (role === 'end') return t('study_ended')
  return ''
}

function isStudyDayKeyToday(dateKey: string) {
  return dateKey === dayjs().format('YYYY-MM-DD')
}

function onSelectCalendarDate(dateKey: string) {
  selectedStudyDateKey = dateKey
  const rows: StudyDayRow[] = []
  for (const book of store.word.bookList) {
    for (const stat of book.statistics ?? []) {
      if (dayjs(stat.startDate).format('YYYY-MM-DD') === dateKey) {
        rows.push({ ...stat, dictName: book.name })
      }
    }
  }
  const st = practiceData.statStoreData
  // 缓存记录跨天时，只要该天在 cacheDaySpendMap 中有记录就展示
  if (st?.spend && cacheDaySpendMap.has(dateKey)) {
    const daySpend = cacheDaySpendMap.get(dateKey)!
    const cacheKeys = [...cacheDaySpendMap.keys()]
    const keyIdx = cacheKeys.indexOf(dateKey)
    const isMultiDay = cacheKeys.length > 1
    // 推算该天在整次练习中的角色（练习未结束，最后一天标为"学习中"而非"学习结束"）
    let sessionRole: StudyDayRow['sessionRole']
    if (!isMultiDay) {
      sessionRole = 'single'
    } else if (keyIdx === 0) {
      sessionRole = 'start'
    } else if (keyIdx === cacheKeys.length - 1) {
      sessionRole = 'middle' // 最后一天仍在进行中，用 middle 表示
    } else {
      sessionRole = 'middle'
    }
    rows.push({
      ...st,
      spend: daySpend,
      new: st.newWordNumber,
      review: st.reviewWordNumber,
      dictName: store.sdict.name,
      sessionRole,
    })
  }
  if (!rows.length) return Toast.info(t('no_study_records'))
  studyDayRecords = rows
  showStudyDayDialog = true
}

async function goDictDetail(val: DictResource) {
  if (!val.id) return nav('dict-list')
  runtimeStore.editDict = getDefaultDict(val)
  nav('/dict', { id: String(val.id) })
}

let isManageDict = $ref(false)
let selectIds = $ref([])

async function handleBatchDel() {
  selectIds.forEach(id => {
    let r = store.word.bookList.findIndex(v => v.id === id)
    if (r !== -1) {
      if (store.word.studyIndex === r) {
        store.word.studyIndex = -1
      }
      if (store.word.studyIndex > r) {
        store.word.studyIndex--
      }
      store.word.bookList.splice(r, 1)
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

function toggleManageDict() {
  isManageDict = !isManageDict
  selectIds = []
}

const shelfBooks = computed(() => {
  const entries = store.word.bookList.map((item, index) => ({ item, index }))
  const currentId = store.sdict.id
  if (!currentId) return entries
  return entries.sort((a, b) => Number(b.item.id === currentId) - Number(a.item.id === currentId))
})

function check(cb: Function) {
  if (!store.sdict.id) {
    Toast.warning('请先选择一本词典')
  } else {
    runtimeStore.editDict = getDefaultDict(store.sdict)
    cb()
  }
}

async function savePracticeSetting() {
  await resetCacheData()
  await store.changeDict(runtimeStore.editDict)
  refreshStudyTask()
  Toast.success('修改成功')
}

async function onShufflePracticeSettingOk(setting: ShufflePracticeSetting) {
  await dataSync.saveDictState()
  await resetCacheData()
  settingStore.wordPracticeMode = editingWordPracticeMode

  window.umami?.track('startStudyWord', {
    name: store.sdict.name,
    index: store.sdict.lastLearnIndex,
    perDayStudyNumber: store.sdict.perDayStudyNumber,
    custom: store.sdict.custom,
    complete: store.sdict.complete,
    wordPracticeMode: settingStore.wordPracticeMode,
  })

  const result = getShufflePracticeWords(store.sdict.words, setting, store.getIgnoreWordsSet())
  practiceData.taskWords.review = result.words
  nav(
    WordPracticeModeUrlMap[editingWordPracticeMode] + '/' + store.sdict.id,
    {},
    {
      ...practiceData,
      total: result.words.length,
      shuffleRange: result.range,
    }
  )
}

async function saveLastPracticeIndex(e) {
  runtimeStore.editDict.lastLearnIndex = e
  showChangeLastPracticeIndexDialog = false
  await resetCacheData()
  await store.changeDict(runtimeStore.editDict)
  refreshStudyTask()
  Toast.success('修改成功')
}

const practiceModeLabelKeys: Partial<Record<WordPracticeMode, string>> = {
  [WordPracticeMode.System]: 'smart_learning',
  [WordPracticeMode.Review]: 'review',
  [WordPracticeMode.Shuffle]: 'random_review',
  [WordPracticeMode.ReviewWordsTest]: 'word_test',
  [WordPracticeMode.ShuffleWordsTest]: 'random_words_test',
  [WordPracticeMode.Custom]: 'custom',
}

const systemPracticeText = computed(() => {
  const mode = settingStore.wordPracticeMode
  const prefix = isSaveData ? t('continue_prefix') : t('start_prefix')
  if (mode === WordPracticeMode.Free) {
    return t('start_prefix') + t('smart_learning')
  }
  const labelKey = practiceModeLabelKeys[mode]
  if (labelKey) {
    return prefix + t(labelKey)
  }
  return prefix + (WordPracticeModeNameMap[mode] || '')
})

const modeMenuOpen = ref(false)
const modeMenuRef = ref<HTMLElement | null>(null)
const modeTriggerRef = ref<HTMLButtonElement | null>(null)

const modeOptions = computed(() => {
  const current = settingStore.wordPracticeMode
  const testDisabled = (Number(store.sdict.lastLearnIndex) || 0) < 10 && !store.sdict.complete
  const options: Array<{ mode: WordPracticeMode; label: string; disabled: boolean }> = []
  if (current !== WordPracticeMode.System && current !== WordPracticeMode.Free) {
    options.push({ mode: WordPracticeMode.System, label: t('smart_learning'), disabled: false })
  }
  if (current !== WordPracticeMode.Review) {
    options.push({
      mode: WordPracticeMode.Review,
      label: t('review'),
      disabled: !practiceData?.taskWords?.review?.length,
    })
  }
  if (current !== WordPracticeMode.Shuffle) {
    options.push({ mode: WordPracticeMode.Shuffle, label: t('random_review'), disabled: testDisabled })
  }
  if (current !== WordPracticeMode.ReviewWordsTest) {
    options.push({ mode: WordPracticeMode.ReviewWordsTest, label: t('word_test'), disabled: testDisabled })
  }
  if (current !== WordPracticeMode.ShuffleWordsTest) {
    options.push({
      mode: WordPracticeMode.ShuffleWordsTest,
      label: t('random_words_test'),
      disabled: testDisabled,
    })
  }
  return options
})

function getModeItems(): HTMLButtonElement[] {
  return Array.from(modeMenuRef.value?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [])
}

function focusModeItem(index = 0) {
  const items = getModeItems()
  if (!items.length) return
  const target = index < 0 ? items[items.length - 1] : items[Math.min(index, items.length - 1)]
  target?.focus({ preventScroll: true })
}

function closeModeMenu(restoreFocus = false) {
  if (!modeMenuOpen.value) return
  modeMenuOpen.value = false
  if (restoreFocus) {
    nextTick(() => modeTriggerRef.value?.focus({ preventScroll: true }))
  }
}

function openModeMenu(e?: MouseEvent) {
  if (!store.sdict.id) return
  modeMenuOpen.value = true
  const fromKeyboard = e ? e.detail === 0 : false
  nextTick(() => {
    if (fromKeyboard) focusModeItem(0)
  })
}

function toggleModeMenu(e?: MouseEvent) {
  if (modeMenuOpen.value) {
    closeModeMenu(false)
  } else {
    openModeMenu(e)
  }
}

function onModeTriggerKeydown(e: KeyboardEvent) {
  if (!store.sdict.id) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    modeMenuOpen.value = true
    nextTick(() => focusModeItem(e.key === 'ArrowUp' ? -1 : 0))
  } else if (e.key === 'Escape') {
    closeModeMenu(false)
  }
}

function onModeMenuKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    closeModeMenu(true)
    return
  }
  if (e.key === 'Tab') {
    closeModeMenu(false)
    return
  }
  const items = getModeItems()
  if (!items.length) return
  const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement)
  let nextIndex = currentIndex
  if (e.key === 'ArrowDown') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length
  else if (e.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1
  else if (e.key === 'Home') nextIndex = 0
  else if (e.key === 'End') nextIndex = items.length - 1
  else return
  e.preventDefault()
  items[nextIndex]?.focus({ preventScroll: true })
}

function selectMode(mode: WordPracticeMode) {
  closeModeMenu(false)
  startPractice(mode, true)
}

function onDocumentClick(e: MouseEvent) {
  if (!modeMenuOpen.value) return
  const target = e.target as Node | null
  if (target && (modeMenuRef.value?.contains(target) || modeTriggerRef.value?.contains(target))) return
  closeModeMenu(false)
}

let isOldHost = $ref(false)
onMounted(() => {
  isOldHost = window.location.host === Old_Host
  document.addEventListener('click', onDocumentClick)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onvisibilitychange)
  document.removeEventListener('click', onDocumentClick)
})
</script>

<template>
  <BasePage flush>
    <div class="words-page">
      <div v-if="isOldHost" class="old-host-notice" role="status">
        <span class="old-host-notice__text">
          已启用新域名
          <a class="old-host-notice__link" :href="`${Origin}/words?from_old_site=1`">{{ Origin }}</a>
          当前 2study.top 域名将在 7 月 3 号停止使用
        </span>
      </div>

      <div v-if="loading" class="words-skeleton" aria-busy="true" aria-live="polite">
        <span class="sr-only">{{ $t('loading') }}</span>
        <div class="skeleton-desk">
          <div class="skeleton-current">
            <div class="skeleton-line skeleton-line--eyebrow"></div>
            <div class="skeleton-line skeleton-line--title"></div>
            <div class="skeleton-line skeleton-line--meta"></div>
            <div class="skeleton-line skeleton-line--metric"></div>
            <div class="skeleton-line skeleton-line--track"></div>
          </div>
          <div class="skeleton-sheet">
            <div class="skeleton-line skeleton-line--eyebrow"></div>
            <div class="skeleton-line skeleton-line--numbers"></div>
            <div class="skeleton-line skeleton-line--button"></div>
            <div class="skeleton-line skeleton-line--alt"></div>
          </div>
        </div>
        <div class="skeleton-ledger">
          <div class="skeleton-line skeleton-line--stat"></div>
          <div class="skeleton-line skeleton-line--bars"></div>
        </div>
        <div class="skeleton-shelf">
          <div class="skeleton-line skeleton-line--eyebrow"></div>
          <div class="skeleton-books">
            <i v-for="n in 5" :key="n"></i>
          </div>
        </div>
      </div>

      <template v-else>
        <section class="desk" :aria-label="$t('today_task')">
          <div class="current" :class="{ 'is-empty': !store.sdict.id }">
            <div class="eyebrow">
              <span>{{ store.sdict.id ? $t('current_learning') : $t('start_learning') }}</span>
              <span v-if="store.sdict.id && (store.sdict.category || store.sdict.custom)" class="cat">
                {{ store.sdict.category || $t('custom') }}
              </span>
            </div>

            <template v-if="store.sdict.id">
              <h1 class="book-title">
                <button type="button" class="book-title-btn" @click="goDictDetail(store.sdict)">
                  {{ store.sdict.name }}
                </button>
              </h1>
              <div class="book-foot">
                <span class="book-count">
                  {{ formatNumber(learnedCount) }} / {{ formatNumber(totalLength) }} {{ $t('word_unit') }}
                </span>
                <NuxtLink to="/dict-list" class="text-link">{{ $t('change_dict') }}</NuxtLink>
              </div>
              <div class="progress-wrap">
                <div class="progress-line">
                  <span class="percent" aria-hidden="true">{{ progress }}<sup>%</sup></span>
                  <PopConfirm
                    :disabled="!isSaveData"
                    :title="$t('task_reset_confirm')"
                    @confirm="check(() => (showChangeLastPracticeIndexDialog = true))"
                  >
                    <button type="button" class="text-link adjust">{{ $t('adjust_progress') }}</button>
                  </PopConfirm>
                </div>
                <div
                  class="progress-track"
                  role="progressbar"
                  :aria-valuenow="progress"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-valuetext="progressTextLeft"
                  :aria-label="store.sdict.name"
                >
                  <span class="progress-fill" :style="{ width: `${progress}%` }"></span>
                </div>
              </div>
            </template>

            <template v-else>
              <h1 class="book-title book-title--empty">{{ $t('select_dict_title') }}</h1>
              <div class="empty-action">
                <BaseButton id="step1" type="primary" size="large" @click="router.push('/dict-list')">
                  <IconFluentAdd16Regular class="btn-icon" aria-hidden="true" />
                  <span>{{ $t('select_dict') }}</span>
                </BaseButton>
              </div>
            </template>
          </div>

          <aside
            class="today"
            :class="{ 'is-disabled': !store.sdict.id }"
            :aria-label="$t('today_task')"
            :aria-disabled="!store.sdict.id || undefined"
          >
            <div class="note-head">
              <span>{{ isSaveData ? $t('last_task') : $t('today_task') }}</span>
              <span class="goal" v-if="store.sdict.id">
                {{ $t('daily_goal') }} {{ store.sdict.perDayStudyNumber }} {{ $t('word_unit') }}
                <PopConfirm
                  :disabled="!isSaveData"
                  :title="$t('task_reset_confirm')"
                  @confirm="check(() => (showPracticeSettingDialog = true))"
                >
                  <button type="button" class="text-link text-link--small">{{ $t('modify') }}</button>
                </PopConfirm>
              </span>
            </div>

            <div class="task-numbers">
              <div class="task-num">
                <span class="n">{{ practiceData?.taskWords?.new?.length ?? 0 }}</span>
                <span class="u">{{ $t('new_words') }}</span>
              </div>
              <div class="task-sep" aria-hidden="true"></div>
              <div class="task-num review">
                <span class="n">{{ practiceData?.taskWords?.review?.length ?? 0 }}</span>
                <span class="u">{{ $t('review') }}</span>
                <Tooltip>
                  <template #reference>
                    <div class="review-tooltip">{{ reviewWordTip }}</div>
                  </template>
                  <button type="button" class="review-help" :aria-label="$t('review')">
                    <IconFluentQuestionCircle20Regular width="14" aria-hidden="true" />
                  </button>
                </Tooltip>
              </div>
            </div>

            <div v-if="store.sdict.id && !isSaveData && dueReviewCount === 0" class="random-review-row">
              <span>{{ $t('add_random_review') }}</span>
              <Switch
                :model-value="settingStore.autoAddRandomReviewWhenNoDue"
                :width="34"
                :aria-label="$t('add_random_review')"
                @change="toggleAutoAddRandomReview"
              />
            </div>

            <div class="today-primary">
              <BaseButton
                type="primary"
                size="large"
                class="today-main"
                :disabled="!store.sdict.id"
                :loading="loading"
                @click="systemPractice"
              >
                <span>{{ systemPracticeText }}</span>
                <IconFluentArrowRight16Regular class="btn-icon" aria-hidden="true" />
              </BaseButton>
            </div>

            <div class="today-alt">
              <div class="today-alt-free">
                <BaseButton type="info" size="small" :disabled="!store.sdict.id" @click="freePractice()">
                  {{ freePracticeText }}
                </BaseButton>
              </div>
              <div class="today-alt-tools">
                <div class="mode-menu">
                  <button
                    ref="modeTriggerRef"
                    type="button"
                    class="quiet-action mode-trigger"
                    :class="{ 'is-open': modeMenuOpen }"
                    :disabled="!store.sdict.id"
                    aria-haspopup="menu"
                    :aria-expanded="modeMenuOpen"
                    @click="toggleModeMenu"
                    @keydown="onModeTriggerKeydown"
                  >
                    <span>{{ $t('mode_label') }}</span>
                    <IconFluentChevronDown16Regular class="mode-chevron" width="14" aria-hidden="true" />
                  </button>
                  <Transition name="mode-pop">
                    <div
                      v-if="modeMenuOpen"
                      ref="modeMenuRef"
                      class="mode-popover"
                      role="menu"
                      :aria-label="$t('mode_label')"
                      @keydown="onModeMenuKeydown"
                    >
                      <button
                        v-for="option in modeOptions"
                        :key="option.mode"
                        type="button"
                        role="menuitem"
                        class="mode-option"
                        :disabled="option.disabled"
                        @click="selectMode(option.mode)"
                      >
                        <span>{{ option.label }}</span>
                        <IconFluentArrowRight16Regular
                          v-if="!option.disabled"
                          class="mode-option__arrow"
                          width="14"
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </Transition>
                </div>
                <button
                  type="button"
                  class="quiet-action"
                  :disabled="!store.sdict.id"
                  @click="showPracticeWordListDialog = true"
                >
                  {{ $t('view_task_words') }}
                </button>
              </div>
            </div>
          </aside>
        </section>

        <section class="ledger" :aria-label="$t('study_record')">
          <div class="ledger-cell ledger-stats">
            <div class="stats-row">
              <div class="stat" :aria-label="todayStat.a11y">
                <div class="value">{{ todayStat.value }}<small>{{ todayStat.unit }}</small></div>
                <div class="label">{{ todayStat.label }}</div>
              </div>
              <div class="stat" :aria-label="daysStat.a11y">
                <div class="value">{{ daysStat.value }}<small>{{ daysStat.unit }}</small></div>
                <div class="label">{{ daysStat.label }}</div>
              </div>
              <div class="stat" :aria-label="totalStat.a11y">
                <div class="value">{{ totalStat.value }}<small>{{ totalStat.unit }}</small></div>
                <div class="label">{{ totalStat.label }}</div>
              </div>
            </div>
          </div>

          <div class="ledger-cell ledger-week">
            <div class="week-bars" role="img" :aria-label="$t('last_seven_days')">
              <div
                v-for="day in weekDays"
                :key="day.key"
                class="day"
                :class="{ 'has-study': day.hasStudy, 'is-today': day.isToday }"
                :title="day.title"
              >
                <span class="bar" :style="{ height: `${day.height}%` }"></span>
                <span class="d">{{ day.label }}</span>
              </div>
            </div>
            <button
              type="button"
              class="ledger-cal-trigger"
              :aria-label="$t('calendar')"
              :title="$t('calendar')"
              @click="showCalendarDialog = true"
            >
              <IconFluentCalendar20Regular aria-hidden="true" />
              <span>{{ $t('calendar') }}</span>
            </button>
          </div>
        </section>

        <section class="shelf-section" aria-labelledby="shelf-title">
          <div class="section-head">
            <h2 id="shelf-title" class="section-title">{{ $t('my_dictionaries') }}</h2>
            <div class="section-actions">
              <template v-if="store.sdict.id && store.word.bookList.length > 3">
                <button
                  type="button"
                  class="section-action"
                  :class="{ 'is-active': isManageDict }"
                  :aria-pressed="isManageDict"
                  @click="toggleManageDict"
                >
                  {{ isManageDict ? $t('cancel') : $t('manage_dict') }}
                </button>
                <PopConfirm
                  v-if="isManageDict && selectIds.length"
                  :title="$t('delete_selected_dicts')"
                  @confirm="handleBatchDel"
                >
                  <button type="button" class="shelf-delete">
                    <DeleteIcon aria-hidden="true" />
                    <span>{{ $t('delete') }}</span>
                    <i>{{ selectIds.length }}</i>
                  </button>
                </PopConfirm>
              </template>
              <button type="button" class="section-action" @click="nav('/dict', { isAdd: true })">
                {{ $t('create_personal_dict') }}
              </button>
              <NuxtLink to="/dict-list" class="section-action">{{ $t('discover_more') }}</NuxtLink>
            </div>
          </div>

          <div class="shelf" :class="{ 'shelf--empty': !store.sdict.id, 'is-managing': isManageDict }">
            <template v-if="store.sdict.id">
              <Book
                v-for="entry in shelfBooks"
                :key="entry.item.id || entry.index"
                :is-add="false"
                quantifier="词"
                :item="entry.item"
                :checked="selectIds.includes(entry.item.id)"
                :show-checkbox="isManageDict && entry.index >= 3"
                :selected="isManageDict && selectIds.includes(entry.item.id)"
                @check="() => toggleSelect(entry.item)"
                @click="goDictDetail(entry.item)"
              />
            </template>
            <Book :is-add="true" :add-label="$t('new_dict')" @click="router.push('/dict-list')" />
          </div>
        </section>
      </template>
    </div>
  </BasePage>

  <PracticeSettingDialog
    :show-left-option="false"
    v-model="showPracticeSettingDialog"
    :onConfirm="savePracticeSetting"
  />

  <ChangeLastPracticeIndexDialog v-model="showChangeLastPracticeIndexDialog" @ok="saveLastPracticeIndex" />

  <PracticeWordListDialog :data="practiceData?.taskWords" v-model="showPracticeWordListDialog" />

  <ShufflePracticeSettingDialog
    v-model="showShufflePracticeSettingDialog"
    :onConfirm="onShufflePracticeSettingOk"
    :wordPracticeMode="editingWordPracticeMode"
  />

  <Dialog v-model="showCalendarDialog" :title="$t('study_record')" :footer="false" padding>
    <div class="calendar-dialog">
      <Calendar
        :highlighted-dates="calendarHighlightDates"
        @select-date="onSelectCalendarDate"
        :weekHeaderTitle="$t('this_week_record')"
      />
    </div>
  </Dialog>

  <Dialog v-model="showStudyDayDialog" :title="studyDayDialogTitle" :footer="false" padding>
    <div
      v-if="!studyDayRecords.length && !(isStudyDayKeyToday(selectedStudyDateKey) && todayCacheMs > 0)"
      class="study-day-empty"
    >
      {{ $t('no_study_records') }}
    </div>
    <ul v-if="studyDayRecords.length" class="study-day-list">
      <li v-for="(row, idx) in studyDayRecords" :key="idx" class="study-day-row">
        <div class="study-day-head">
          <span class="study-day-name">{{ row.dictName }}</span>
          <span
            v-if="row.sessionRole && row.sessionRole !== 'single'"
            class="study-role"
            :class="`study-role--${row.sessionRole}`"
          >
            {{ sessionRoleLabel(row.sessionRole) }}
          </span>
        </div>
        <dl class="study-day-metrics">
          <div class="study-day-metric">
            <dt>{{ $t('study_duration') }}</dt>
            <dd class="study-day-metric__value study-day-metric__value--time">{{ msToHourMinute(row.spend) }}</dd>
          </div>
          <div class="study-day-metric">
            <dt>{{ $t('new_words') }}</dt>
            <dd class="study-day-metric__value">{{ row.new }}</dd>
          </div>
          <div class="study-day-metric">
            <dt>{{ $t('review') }}</dt>
            <dd class="study-day-metric__value study-day-metric__value--amber">{{ row.review }}</dd>
          </div>
          <div class="study-day-metric">
            <dt>{{ $t('wrong_words') }}</dt>
            <dd class="study-day-metric__value study-day-metric__value--red">{{ row.wrong }}</dd>
          </div>
        </dl>
        <div v-if="row.total" class="study-day-total">
          {{ $t('total') }} {{ row.total }} {{ $t('word_unit') }}
        </div>
      </li>
    </ul>
  </Dialog>
</template>

<style scoped lang="scss">
.words-page {
  width: 100%;
  min-width: 0;
  color: var(--ink);
}

.old-host-notice {
  margin-bottom: 18px;
  padding: 10px 14px;
  background: var(--amber-wash);
  border-left: 3px solid var(--amber);
  border-radius: 0 var(--radius-md) var(--radius-md) 0;
  color: var(--ink);
  font-size: 13px;
  line-height: 1.6;

  &__link {
    margin: 0 4px;
    color: var(--green);
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
}

.btn-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

/* ───────── Desk ───────── */
.desk {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.92fr);
  gap: clamp(32px, 4vw, 54px);
  align-items: start;
  padding-top: 42px;
}

.current {
  position: relative;
  min-width: 0;
  padding: 6px 0 6px 28px;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 4px;
    bottom: 4px;
    width: 2px;
    border-radius: 2px;
    background: linear-gradient(to bottom, var(--green) 0 38%, var(--hairline) 38% 100%);
  }

  &.is-empty::before {
    background: var(--hairline);
  }
}

.eyebrow {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-bottom: 14px;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.16em;

  .cat {
    font-family: var(--font-mono);
    font-size: 10.5px;
    letter-spacing: 0.06em;
    color: var(--ink-faint);
    opacity: 0.85;
  }
}

.book-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 42px;
  font-weight: 600;
  line-height: 1.25;
  letter-spacing: 0.01em;
  color: var(--ink);
  overflow-wrap: anywhere;

  &--empty {
    padding-top: 6px;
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
  line-height: inherit;
  letter-spacing: inherit;
  text-align: left;
  cursor: pointer;
  transition: color 0.18s ease;

  &:hover {
    color: var(--green);
  }
}

.book-foot {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  max-width: 440px;
  margin-top: 10px;
}

.book-count {
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.5;
  letter-spacing: 0.02em;
  color: var(--ink-faint);
}

.text-link {
  display: inline;
  margin: 0;
  padding: 0;
  border: 0;
  border-bottom: 1px solid transparent;
  border-radius: 0;
  background: transparent;
  color: var(--green);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.5;
  text-decoration: none;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    color 0.15s ease,
    opacity 0.15s ease;

  &:hover {
    border-bottom-color: var(--green);
  }

  &--small {
    margin-left: 5px;
    font-size: 11px;
  }
}

.progress-wrap {
  max-width: 440px;
  margin-top: 30px;
}

.progress-line {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.percent {
  font-family: var(--font-en);
  font-size: 62px;
  line-height: 0.95;
  letter-spacing: -0.02em;
  color: var(--ink);
  font-variant-numeric: lining-nums;

  sup {
    position: relative;
    top: -0.1em;
    margin-left: 2px;
    font-size: 22px;
    line-height: 1;
    vertical-align: baseline;
    color: var(--ink-faint);
  }
}

.adjust {
  margin-bottom: 4px;
  font-size: 12px;
}

.progress-track {
  position: relative;
  height: 4px;
  margin-top: 16px;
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
  transition: width 0.35s ease;
}

.empty-action {
  display: flex;
  align-items: center;
  margin-top: 26px;
}

/* ───────── Today's note ───────── */
.today {
  position: relative;
  z-index: 2;
  min-width: 0;
  padding: 24px 26px 22px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sheet);

  &.is-disabled {
    background: var(--paper);
    border-style: dashed;
    box-shadow: none;

    .task-num .n,
    .task-num.review .n {
      color: var(--ink-faint);
    }

    .task-num.review .n {
      opacity: 0.7;
    }
  }
}

.note-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-bottom: 20px;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.16em;

  .goal {
    color: var(--ink-faint);
    font-size: 12px;
    letter-spacing: 0.02em;
    white-space: nowrap;

    :deep(.pop-confirm) {
      margin-left: 2px;
      vertical-align: baseline;
    }
  }
}

.task-numbers {
  display: flex;
  align-items: baseline;
  gap: 28px;
  margin-bottom: 24px;
}

.task-num {
  display: flex;
  align-items: baseline;
  gap: 7px;
  min-width: 0;

  .n {
    font-family: var(--font-en);
    font-size: 54px;
    line-height: 1;
    color: var(--ink);
    font-variant-numeric: lining-nums;
  }

  .u {
    color: var(--ink-faint);
    font-size: 12.5px;
    white-space: nowrap;
  }

  &.review {
    .n {
      color: var(--amber);
    }

    .u {
      margin-right: -4px;
    }
  }
}

.task-sep {
  align-self: center;
  width: 1px;
  height: 34px;
  background: var(--hairline);
}

.review-help {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  align-self: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-faint);
  cursor: help;
  transition: color 0.15s ease;

  &:hover {
    color: var(--green);
  }
}

.review-tooltip {
  white-space: pre-wrap;
}

.random-review-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: -10px 0 18px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;
}

.today-primary {
  :deep(.base-button) {
    width: 100%;
    height: 44px;
    font-size: 14px;
  }

  :deep(.base-button__content) {
    gap: 7px;
  }
}

.today-alt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  margin-top: 12px;
}

.today-alt-free {
  :deep(.base-button) {
    height: 34px;
    padding: 0 13px;
    font-size: 12.5px;
    color: var(--ink-soft);
  }
}

.today-alt-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 14px;
}

.quiet-action {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  min-height: 28px;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.5;
  white-space: nowrap;
  cursor: pointer;
  transition: color 0.15s ease;

  &:hover:not(:disabled) {
    color: var(--green);
  }

  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  &.is-open {
    color: var(--green);
  }
}

.mode-menu {
  position: relative;
}

.mode-chevron {
  transition: transform 0.18s ease;
}

.mode-trigger.is-open .mode-chevron {
  transform: rotate(180deg);
}

.mode-popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 30;
  display: flex;
  flex-direction: column;
  gap: 2px;
  box-sizing: border-box;
  min-width: 196px;
  max-width: calc(100vw - 36px);
  padding: 6px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
}

.mode-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover:not(:disabled) {
    background: var(--paper-sunken);
    color: var(--green);
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  &__arrow {
    flex-shrink: 0;
    color: var(--ink-faint);
  }
}

.mode-pop-enter-active,
.mode-pop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.mode-pop-enter-from,
.mode-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

/* ───────── Ledger strip ───────── */
.ledger {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(260px, 0.92fr);
  margin-top: 44px;
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
}

.ledger-cell {
  min-width: 0;
  padding: 20px 26px;
}

.ledger-cell:first-child {
  padding-left: 0;
}

.ledger-cell:last-child {
  padding-right: 0;
}

.ledger-cell + .ledger-cell {
  border-left: 1px solid var(--hairline-soft);
}

.stats-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  height: 100%;
}

.stat {
  min-width: 0;

  .value {
    display: flex;
    align-items: baseline;
    gap: 3px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 26px;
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
  align-items: flex-end;
  justify-content: center;
  gap: clamp(14px, 2vw, 22px);
}

.week-bars {
  flex: 1 1 0;
  max-width: 280px;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  align-items: end;
  gap: clamp(6px, 0.9vw, 11px);
  height: 58px;
}

.day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  height: 100%;
  min-width: 0;

  .bar {
    display: block;
    width: 100%;
    max-width: 14px;
    min-height: 2px;
    border-radius: 2px 2px 1px 1px;
    background: var(--paper-sunken);
    transition:
      height 0.3s ease,
      background-color 0.2s ease;
  }

  .d {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 9.5px;
    line-height: 1;
  }

  &.has-study .bar {
    background: var(--green-muted);
  }

  &.is-today {
    .bar {
      background: var(--green);
    }

    .d {
      color: var(--green);
    }
  }
}

.ledger-cal-trigger {
  display: inline-flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-shrink: 0;
  height: 34px;
  padding: 0 9px 0 8px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 11.5px;
  line-height: 1;
  letter-spacing: 0.03em;
  white-space: nowrap;
  cursor: pointer;
  transition:
    color 0.15s ease,
    background-color 0.15s ease;

  &:hover {
    color: var(--green);
    background: var(--paper-sunken);
  }
}

.ledger-cal-trigger :deep(svg) {
  width: 16px;
  height: 16px;
}

.ledger-cal-trigger span {
  transform: translateY(0.5px);
}

/* ───────── Shelf ───────── */
.shelf-section {
  margin-top: 40px;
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
  letter-spacing: 0.02em;
  color: var(--ink);
}

.section-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 18px;
  color: var(--ink-faint);
  font-size: 12.5px;
}

.section-action {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  min-height: 28px;
  margin: 0;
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

  &:hover {
    color: var(--green);
  }
}

.section-action.is-active {
  color: var(--green);
  font-weight: 500;
}

.shelf-delete {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  box-sizing: border-box;
  height: 28px;
  margin: 0;
  padding: 0 8px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--red);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;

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

.shelf.is-managing :deep(.book-item:not(.is-checkable)) {
  opacity: 0.5;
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

  &--empty {
    align-items: flex-start;
  }
}

/* ───────── Calendar & study-day dialogs ───────── */
.calendar-dialog {
  display: flex;
  justify-content: center;
  padding: 4px 0 2px;
}

.study-day-empty {
  padding: 28px 0 18px;
  text-align: center;
  font-family: var(--font-serif);
  font-size: 16px;
  color: var(--ink-faint);
}

.study-day-list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 60vh;
  overflow-y: auto;
}

.study-day-row {
  padding: 14px 0;
  border-bottom: 1px solid var(--hairline-soft);

  &:first-child {
    padding-top: 4px;
  }

  &:last-child {
    border-bottom: 0;
    padding-bottom: 4px;
  }
}

.study-day-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 8px;
}

.study-day-name {
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--ink);
}

.study-role {
  display: inline-flex;
  align-items: center;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  line-height: 1.6;
  white-space: nowrap;

  &--start {
    background: var(--green-wash);
    color: var(--green);
  }

  &--middle {
    background: var(--amber-wash);
    color: var(--amber);
  }

  &--end {
    background: var(--paper-sunken);
    color: var(--ink-soft);
  }
}

.study-day-metrics {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin: 12px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-md);
  background: var(--paper);
}

.study-day-metric {
  min-width: 0;

  dt {
    color: var(--ink-faint);
    font-family: var(--font-ui);
    font-size: 10.5px;
    line-height: 1.5;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  dd {
    margin: 3px 0 0;
  }

  &__value {
    font-family: var(--font-en);
    font-size: 20px;
    line-height: 1.15;
    color: var(--ink);
    font-variant-numeric: lining-nums;
    white-space: nowrap;

    &--time {
      font-family: var(--font-ui);
      font-size: 13px;
      font-weight: 500;
      line-height: 1.65;
    }

    &--amber {
      color: var(--amber);
    }

    &--red {
      color: var(--red);
    }
  }
}

.study-day-total {
  margin-top: 8px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
  line-height: 1.5;
  letter-spacing: 0.02em;
  text-align: right;
}

/* ───────── Loading skeleton ───────── */
.words-skeleton {
  padding-top: 42px;
}

.skeleton-line {
  border-radius: var(--radius-sm);
  background: var(--paper-sunken);
}

.skeleton-desk {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(320px, 0.92fr);
  gap: clamp(32px, 4vw, 54px);
  align-items: start;
}

.skeleton-current {
  padding: 6px 0 6px 28px;

  .skeleton-line + .skeleton-line {
    margin-top: 14px;
  }
}

.skeleton-sheet {
  padding: 24px 26px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-lg);

  .skeleton-line + .skeleton-line {
    margin-top: 18px;
  }
}

.skeleton-line--eyebrow {
  width: 96px;
  height: 11px;
}

.skeleton-line--title {
  width: 62%;
  height: 42px;
}

.skeleton-line--meta {
  width: 42%;
  height: 12px;
}

.skeleton-line--metric {
  width: 34%;
  height: 58px;
  margin-top: 28px !important;
}

.skeleton-line--track {
  width: 100%;
  max-width: 440px;
  height: 4px;
}

.skeleton-line--numbers {
  width: 58%;
  height: 54px;
}

.skeleton-line--button {
  width: 100%;
  height: 44px;
}

.skeleton-line--alt {
  width: 72%;
  height: 34px;
}

.skeleton-ledger {
  display: grid;
  grid-template-columns: minmax(0, 1.08fr) minmax(260px, 0.92fr);
  gap: 26px;
  margin-top: 44px;
  padding: 20px 0;
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
}

.skeleton-line--stat {
  width: 82%;
  height: 42px;
}

.skeleton-line--bars {
  width: 100%;
  height: 58px;
}

.skeleton-shelf {
  margin-top: 40px;
}

.skeleton-books {
  display: flex;
  gap: 22px;
  margin-top: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--hairline);

  i {
    display: block;
    flex: 0 0 128px;
    height: 176px;
    border-radius: 2px 6px 6px 2px;
    background: var(--paper-sunken);
  }
}

/* ───────── Responsive ───────── */
@media (max-width: 1080px) {
  .desk,
  .skeleton-desk {
    grid-template-columns: minmax(0, 1fr);
    gap: 34px;
  }

  .ledger {
    grid-template-columns: minmax(0, 1fr) minmax(260px, 0.85fr);
  }

  .skeleton-ledger {
    grid-template-columns: minmax(0, 1fr) minmax(240px, 0.85fr);
  }
}

@media (max-width: 720px) {
  .desk,
  .words-skeleton {
    padding-top: 26px;
  }

  .current {
    padding-left: 22px;
  }

  .book-title {
    font-size: 32px;

    &--empty {
      padding-top: 2px;
    }
  }

  .percent {
    font-size: 48px;

    sup {
      font-size: 18px;
    }
  }

  .progress-wrap {
    margin-top: 24px;
  }

  .today {
    padding: 20px 18px 18px;
  }

  .task-numbers {
    gap: 22px;
  }

  .task-num .n {
    font-size: 48px;
  }

  .today-alt {
    align-items: center;
  }

  .today-alt-free :deep(.base-button) {
    height: 40px;
  }

  .quiet-action {
    min-height: 44px;
    padding: 0 2px;
  }

  .mode-popover {
    right: 0;
  }

  .mode-option {
    min-height: 44px;
  }

  .ledger {
    grid-template-columns: minmax(0, 1fr);
    margin-top: 34px;
  }

  .ledger-cell {
    padding: 18px 0;
  }

  .ledger-cell + .ledger-cell {
    border-left: 0;
    border-top: 1px solid var(--hairline-soft);
  }

  .stats-row {
    justify-content: flex-start;
    gap: 28px;
  }

  .stat .label {
    white-space: normal;
  }

  .ledger-week {
    gap: 12px;
    padding-right: 0;
  }

  .ledger-cal-trigger {
    min-height: 44px;
    padding: 0 10px 0 8px;
  }

  .section-head {
    align-items: flex-start;
    flex-direction: column;
    gap: 4px;
  }

  .section-actions {
    gap: 0 18px;
  }

  .section-action {
    min-height: 44px;
  }

  .shelf-delete {
    height: 40px;
    padding: 0 10px;
  }

  .shelf {
    gap: 16px;
    padding-bottom: 14px;
  }

  .skeleton-desk {
    grid-template-columns: minmax(0, 1fr);
    gap: 34px;
  }

  .skeleton-ledger {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
  }

  .skeleton-books i {
    flex-basis: 118px;
    height: 166px;
  }
}
</style>
