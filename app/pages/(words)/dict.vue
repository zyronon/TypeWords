<script setup lang="ts">
import {
  BaseButton,
  BaseIcon,
  BaseInput,
  BasePage,
  Checkbox,
  DeleteIcon,
  Form,
  FormItem,
  PopConfirm,
  Textarea,
  Toast,
} from '@/base'
import { useMediaQuery } from '@vueuse/core'
import { queryWord } from '@/core/apis/words.ts'
import EditBook from '@/components/article/EditBook.vue'
import BaseTable from '@/components/BaseTable.vue'
import PracticeSettingDialog from '@/components/word/PracticeSettingDialog.vue'
import WordItem from '@/components/word/WordItem.vue'
import { flushStatToStore, usePracticeWordPersistence } from '@/core/composables/usePracticePersistence'
import { DICT_LIST, LIB_JS_URL, TourConfig } from '@/core/config/env.ts'
import { getCurrentStudyWord } from '@/core/hooks/dict.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { Sort, WordPracticeMode } from '@/core/types/enum.ts'
import { getDefaultDict, getDefaultWord } from '@/core/types/func.ts'
import type { Dict, Word } from '@/core/types/types.ts'
import {
  _getDictDataByUrl,
  _nextTick,
  convertToWord,
  ensureCustomDictCopy,
  isMobile,
  loadJsLib,
  resourceWrap,
  reverse,
  shuffle,
  useNav,
} from '@/core/utils'
import { getPracticeWordCacheLocal } from '@/core/utils/cache.ts'
import saveAs from 'file-saver'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

const runtimeStore = useRuntimeStore()
const wordPersistence = usePracticeWordPersistence()
const base = useBaseStore()
const router = useRouter()
const route = useRoute()
const isNarrow = useMediaQuery('(max-width: 900px)')
const { t: $t } = useI18n()
let loading = $ref(false)
let allList = $ref([])

const getDefaultFormWord = () => {
  return {
    id: '',
    word: '',
    phonetic0: '',
    phonetic1: '',
    note: '',
    trans: '',
    sentences: '',
    phrases: '',
    synos: '',
    relWords: '',
    etymology: '',
  }
}
let isOperate = $ref(false)
let wordForm = $ref(getDefaultFormWord())
let wordFormRef = $ref()
const wordRules = reactive({
  word: [
    { required: true, message: '请输入单词', trigger: 'blur' },
    { max: 100, message: '名称不能超过100个字符', trigger: 'blur' },
  ],
})
let studyLoading = $ref(false)
let officialWordSnapshot = $ref<Word | null>(null)
let wordSearchLoading = $ref(false)

function resetWordForm() {
  wordForm = getDefaultFormWord()
  officialWordSnapshot = null
}

function normalizeApiWord(apiData: Record<string, any>): Word {
  const relWords = apiData.relWords ?? apiData.rel_words
  return getDefaultWord({
    ...apiData,
    id: '',
    relWords: relWords ?? { root: '', rels: [] },
    synos: apiData.synos ?? [],
    etymology: apiData.etymology ?? [],
    trans: apiData.trans ?? [],
    sentences: apiData.sentences ?? [],
    phrases: apiData.phrases ?? [],
    custom: false,
  })
}

function wordContentKey(word: Word) {
  return JSON.stringify({
    word: word.word,
    phonetic0: word.phonetic0 ?? '',
    phonetic1: word.phonetic1 ?? '',
    trans: word.trans ?? [],
    sentences: word.sentences ?? [],
    phrases: word.phrases ?? [],
    synos: word.synos ?? [],
    relWords: word.relWords ?? { root: '', rels: [] },
    etymology: word.etymology ?? [],
  })
}

function isSameWordContent(a: Word, b: Word) {
  return wordContentKey(a) === wordContentKey(b)
}

function onWordFormWordChange(value: string) {
  wordForm.word = value
  if (officialWordSnapshot && value !== officialWordSnapshot.word) {
    officialWordSnapshot = null
  }
}

async function searchOfficialWord() {
  const word = wordForm.word?.trim()
  if (!word) {
    Toast.warning('请输入单词')
    return
  }
  wordSearchLoading = true
  try {
    const res = await queryWord({ word })
    if (!res.success || !res.data) {
      officialWordSnapshot = null
      Toast.warning('单词未收录')
      return
    }
    const normalized = normalizeApiWord(res.data)
    const note = wordForm.note
    const formId = wordForm.id
    wordForm = word2Str({ ...normalized, id: formId })
    wordForm.note = note
    officialWordSnapshot = convertToWord({ ...wordForm })
  } finally {
    wordSearchLoading = false
  }
}

function syncDictInMyStudyList(study = false) {
  _nextTick(() => {
    const originalId = runtimeStore.editDict.id

    runtimeStore.editDict.words = allList
    let temp = ensureCustomDictCopy(runtimeStore.editDict)
    let rIndex = base.word.bookList.findIndex(v => v.id === originalId)
    temp.length = temp.words.length
    runtimeStore.editDict = temp
    if (rIndex > -1) {
      base.word.bookList[rIndex] = getDefaultDict(temp)
      if (study) base.word.studyIndex = rIndex
    } else {
      base.word.bookList.push(getDefaultDict(temp))
      if (study) base.word.studyIndex = base.word.bookList.length - 1
    }
    tableRef.value.getData()
  }, 100)
}

async function onSubmitWord() {
  // return console.log('wordFormRef',wordFormRef,wordFormRef.validate)
  await wordFormRef.validate(valid => {
    if (valid) {
      let data: any = convertToWord(wordForm)
      data.custom = !officialWordSnapshot || !isSameWordContent(data, officialWordSnapshot)
      // 笔记集中存储，不保存在 Word 对象内
      const noteVal = wordForm.note?.trim()
      const wordKey = wordForm.word
      if (noteVal) {
        base.noteData[wordKey] = noteVal
      } else {
        delete base.noteData[wordKey]
      }
      //todo 可以检查的更准确些，比如json对比
      if (data.id) {
        let r = allList.find(v => v.id === data.id)
        if (r) {
          Object.assign(r, data)
          Toast.success('修改成功')
        } else {
          Toast.success('修改失败，未找到单词')
          return
        }
      } else {
        data.id = allList.length + 1
        data.checked = false
        let r = allList.find(v => v.word === wordForm.word)
        if (r) {
          Toast.warning('已有相同名称单词！')
          return
        } else allList.push(data)
        Toast.success('添加成功')
        resetWordForm()
      }
      syncDictInMyStudyList()
    } else {
      Toast.warning('请填写完整')
    }
  })
}

async function batchDel(ids: string[]) {
  let localHandle = () => {
    ids.map(id => {
      let rIndex2 = allList.findIndex(v => v.id === id)
      if (rIndex2 > -1) {
        if (id === wordForm.id) {
          resetWordForm()
        }
        allList.splice(rIndex2, 1)
      }
    })
    tableRef.value.getData()
    syncDictInMyStudyList()
  }
  localHandle()
}

//把word对象的字段全转成字符串
function word2Str(word) {
  let res = getDefaultFormWord()
  res.id = word.id
  res.word = word.word
  res.phonetic1 = word.phonetic1
  res.phonetic0 = word.phonetic0
  res.note = base.noteData[word.word] ?? ''
  res.trans = word.trans.map(v => (v.pos + v.cn).replaceAll('"', '')).join('\n')
  res.sentences = word.sentences.map(v => (v.c + '\n' + v.cn).replaceAll('"', '')).join('\n\n')
  res.phrases = word.phrases.map(v => (v.c + '\n' + v.cn).replaceAll('"', '')).join('\n\n')
  res.synos = word.synos.map(v => (v.pos + v.cn + '\n' + v.ws.join('/')).replaceAll('"', '')).join('\n\n')
  res.relWords = word.relWords.root
    ? '词根:' +
      word.relWords.root +
      '\n\n' +
      word.relWords.rels
        .map(v => (v.pos + '\n' + v.words.map(v => v.c + ':' + v.cn).join('\n')).replaceAll('"', ''))
        .join('\n\n')
    : ''
  res.etymology = word.etymology.map(v => (v.t + '\n' + v.d).replaceAll('"', '')).join('\n\n')
  return res
}

function editWord(word) {
  isOperate = true
  wordForm = word2Str(word)
  officialWordSnapshot = word.custom ? null : convertToWord({ ...wordForm, id: word.id })
  if (isNarrow.value) activeTab = 'edit'
}

function addWord() {
  isOperate = true
  resetWordForm()
  if (isNarrow.value) activeTab = 'edit'
}

function closeWordForm() {
  isOperate = false
  resetWordForm()
  if (isNarrow.value) activeTab = 'list'
}

let isEdit = $ref(false)
let isAdd = $ref(false)
let activeTab = $ref<'list' | 'edit'>('list') // 移动端标签页状态
let _copyData: Dict | null = null // createCopy 生成的副本数据，作为 initialData 传给 EditBook

const showBookDetail = computed(() => {
  return !(isAdd || isEdit)
})

function createCopy() {
  // 生成副本数据，不写入 store。经由 initialData 传给 EditBook，确认后才写入
  const copy = ensureCustomDictCopy(runtimeStore.editDict)
  copy.name = runtimeStore.editDict.name + ' (副本)'
  _copyData = copy
  isAdd = true
}

function waitForBaseLoad(timeout = 8000) {
  if (base.load) return Promise.resolve()
  return new Promise<void>(resolve => {
    let timer: ReturnType<typeof setTimeout>
    const stop = watch(
      () => base.load,
      loaded => {
        if (!loaded) return
        stop()
        clearTimeout(timer)
        resolve()
      },
      { immediate: true }
    )
    timer = setTimeout(() => {
      stop()
      resolve()
    }, timeout)
  })
}

onMounted(async () => {
  if (route.query?.isAdd) {
    isAdd = true
    runtimeStore.editDict = getDefaultDict()
  } else {
    if (!runtimeStore.editDict.id && route.query?.id) {
      await waitForBaseLoad()
      const targetId = String(route.query.id)
      const local = base.word.bookList.find(v => [v.id, v.enName].some(x => String(x ?? '') === targetId))
      if (local) {
        runtimeStore.editDict = getDefaultDict(local)
      } else {
        try {
          const dictList = await fetch(resourceWrap(DICT_LIST.WORD.ALL)).then(r => r.json())
          const remote = dictList.find(v => [v.enName, v.id].some(x => String(x ?? '') === targetId))
          if (remote) runtimeStore.editDict = getDefaultDict(remote)
        } catch (error) {
          console.error('Failed to resolve dictionary from route id', error)
        }
      }
    }
    if (!runtimeStore.editDict.id) {
      return router.push('/words')
    } else {
      if (!runtimeStore.editDict.words.length && !runtimeStore.editDict.custom && !runtimeStore.editDict.system) {
        loading = true
        let dictList = await fetch(resourceWrap(DICT_LIST.WORD.ALL)).then(r => r.json())
        let dict = await _getDictDataByUrl(runtimeStore.editDict)
        let r = dictList.find(v => [v.enName, v.id].includes(runtimeStore.editDict.id))
        if (r) {
          runtimeStore.editDict.words = dict.words
          runtimeStore.editDict.id = r.id
          runtimeStore.editDict.enName = r.enName
          runtimeStore.editDict.cover = r.cover
          runtimeStore.editDict.category = r.category
          runtimeStore.editDict.tags = r.tags
          runtimeStore.editDict.url = r.url
          runtimeStore.editDict.description = r.description
          runtimeStore.editDict.name = r.name
        } else {
          runtimeStore.editDict = dict
        }
        runtimeStore.editDict.length = dict.words.length
      }
      loading = false
    }
  }

  allList = Array.isArray(runtimeStore.editDict.words) ? runtimeStore.editDict.words : []
  tableRef.value?.getData?.()
})

function goBack() {
  if (import.meta.client && window.history.state?.back) {
    router.back()
  } else {
    router.push('/dict-list')
  }
}

function formClose() {
  if (isEdit) {
    isEdit = false
  } else if (isAdd) {
    const wasCopy = !!_copyData
    _copyData = null
    isAdd = false
    if (!wasCopy && !runtimeStore.editDict.id) {
      goBack()
      return
    }
    _nextTick(() => {
      tableRef.value?.getData?.()
    })
  } else {
    goBack()
  }
}

function handleSubmit() {
  _copyData = null
  isEdit = false
  isAdd = false
  _nextTick(() => {
    tableRef.value?.getData?.()
  })
}

let showPracticeSettingDialog = $ref(false)

const store = useBaseStore()
const settingStore = useSettingStore()
const { nav } = useNav()

//todo 可以和首页合并
async function startPractice(query = {}) {
  // debugger
  //这里重置一下，因为下面切换词典后，导致学习进度为0，而切换前的模式有可能需要有进度才可以用
  if (![WordPracticeMode.Free, WordPracticeMode.System].includes(settingStore.wordPracticeMode)) {
    settingStore.wordPracticeMode = WordPracticeMode.System
  }
  // 切换词典前，先将进行中的练习统计落库，避免学习记录丢失
  const cache = await getPracticeWordCacheLocal()
  if (cache) {
    flushStatToStore((cache as any)?.statStoreData)
    await wordPersistence.clear()
  }
  await base.changeDict(runtimeStore.editDict)
  window.umami?.track('startStudyWord', {
    name: store.sdict.name,
    index: store.sdict.lastLearnIndex,
    perDayStudyNumber: store.sdict.perDayStudyNumber,
    custom: store.sdict.custom,
    complete: store.sdict.complete,
    wordPracticeMode: settingStore.wordPracticeMode,
  })
  let currentStudy = getCurrentStudyWord()
  nav('practice-words/' + store.sdict.id, query, { taskWords: currentStudy })
}

async function addMyStudyList() {
  if (!runtimeStore.editDict.words.length) {
    return Toast.warning('没有单词可学习！')
  }
  showPracticeSettingDialog = true
}

async function startTest() {
  loading = true
  //这里重置一下，因为下面切换词典后，导致学习进度为0，而切换前的模式有可能需要有进度才可以用
  if (![WordPracticeMode.Free, WordPracticeMode.System].includes(settingStore.wordPracticeMode)) {
    settingStore.wordPracticeMode = WordPracticeMode.System
  }
  await base.changeDict(runtimeStore.editDict)
  loading = false
  nav('words-test/' + store.sdict.id, {}, {})
}

let exportXlsxLoading = $ref(false)
let exportJsonLoading = $ref(false)

let tableRef = ref()

function goImportPage() {
  nav('/import', {
    type: 'word',
    targetId: String(runtimeStore.editDict.id),
    step: '2',
  })
}

async function exportXlsxData() {
  if (exportXlsxLoading) return
  exportXlsxLoading = true
  const XLSX = await loadJsLib('XLSX', LIB_JS_URL.XLSX)
  let list = runtimeStore.editDict.words
  let filename = runtimeStore.editDict.name
  let wb = XLSX.utils.book_new()
  let sheetData = list.map(v => {
    let t = word2Str(v)
    return {
      单词: t.word,
      '音标①': t.phonetic0,
      '音标②': t.phonetic1,
      笔记: t.note,
      翻译: t.trans,
      例句: t.sentences,
      短语: t.phrases,
      近义词: t.synos,
      同根词: t.relWords,
      词源: t.etymology,
    }
  })
  wb.Sheets['Sheet1'] = XLSX.utils.json_to_sheet(sheetData)
  wb.SheetNames = ['Sheet1']
  XLSX.writeFile(wb, `${filename}.xlsx`)
  Toast.success(filename + ' 导出成功！')
  exportXlsxLoading = false
}

async function exportJsonData() {
  if (exportJsonLoading) return
  exportJsonLoading = true
  let list = runtimeStore.editDict.words.map(w => {
    delete w.custom
    delete w.id
    return w
  })
  const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' })
  saveAs(blob, `${runtimeStore.editDict.name}.json`)
  exportJsonLoading = false
}

watch(
  () => loading,
  val => {
    if (!val) return
    _nextTick(async () => {
      const Shepherd = await loadJsLib('Shepherd', LIB_JS_URL.SHEPHERD)
      const tour = new Shepherd.Tour(TourConfig)
      tour.on('cancel', () => {
        localStorage.setItem('tour-guide', '1')
      })
      tour.addStep({
        id: 'step3',
        text: '点击这里开始学习',
        attachTo: { element: '#study', on: 'bottom' },
        buttons: [
          {
            text: `下一步（3/${TourConfig.total}）`,
            action() {
              tour.next()
              addMyStudyList()
            },
          },
        ],
      })

      tour.addStep({
        id: 'step4',
        text: '这里可以选择学习模式、设置学习数量、修改学习进度',
        attachTo: { element: '#mode', on: 'bottom' },
        beforeShowPromise() {
          return new Promise(resolve => {
            const timer = setInterval(() => {
              if (document.querySelector('#mode')) {
                clearInterval(timer)
                setTimeout(resolve, 500)
              }
            }, 100)
          })
        },
        buttons: [
          {
            text: `下一步（4/${TourConfig.total}）`,
            action: async () => {
              tour.next()
              await startPractice({ guide: 1 })
            },
          },
        ],
      })

      const r = localStorage.getItem('tour-guide')
      if (settingStore.first && !r && !isMobile()) {
        tour.start()
      }
    }, 500)
  }
)

const dict = $computed(() => runtimeStore.editDict)

//获取本地单词列表
function getLocalList({ pageNo, pageSize, searchKey }) {
  const source = Array.isArray(allList) ? allList : []
  let list = source
  let total = source.length
  const keyword = String(searchKey ?? '').trim().toLowerCase()
  if (keyword) {
    list = source.filter(v => String(v?.word ?? '').toLowerCase().includes(keyword))
    total = list.length
  }
  list = list.slice((pageNo - 1) * pageSize, (pageNo - 1) * pageSize + pageSize)
  return { list, total }
}

async function requestList({ pageNo, pageSize, searchKey }) {
  const target = runtimeStore.editDict
  if (isAdd || !target.id) {
    allList = Array.isArray(target.words) ? target.words : []
    return getLocalList({ pageNo, pageSize, searchKey })
  }
  if (!target.custom && !target.system) {
    // 非自定义词典，直接请求json

    //如果没数据则请求
    if (!Array.isArray(allList) || !allList.length) {
      let r = await _getDictDataByUrl(target)
      allList = Array.isArray(r.words) ? r.words : []
    }
    return getLocalList({ pageNo, pageSize, searchKey })
  } else {
    // 自定义词典
    allList = Array.isArray(target.words) ? target.words : []
    return getLocalList({ pageNo, pageSize, searchKey })
  }
}

function onSort(type: Sort, pageNo: number, pageSize: number) {
  let fun = reverse
  if ([Sort.reverse, Sort.reverseAll].includes(type)) {
    fun = reverse
  } else if ([Sort.random, Sort.randomAll].includes(type)) {
    fun = shuffle
  }
  allList = allList
    .slice(0, pageSize * (pageNo - 1))
    .concat(fun(allList.slice(pageSize * (pageNo - 1), pageSize * (pageNo - 1) + pageSize)))
    .concat(allList.slice(pageSize * (pageNo - 1) + pageSize))
  runtimeStore.editDict.words = allList
  Toast.success('操作成功')
  tableRef.value.getData()
  syncDictInMyStudyList()
}

const editable = $computed(() => runtimeStore.editDict.custom || runtimeStore.editDict.system)

const totalWords = computed(() => {
  return Number(runtimeStore.editDict.length || allList.length || runtimeStore.editDict.words?.length || 0)
})

const formattedTotalWords = computed(() => formatCount(totalWords.value))

const editorTitle = computed(() => {
  return wordForm.word?.trim() || (wordForm.id ? $t('edit_word') : $t('add_word'))
})

function formatCount(value: number) {
  return String(Math.max(0, Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}
</script>

<template>
  <BasePage>
    <div class="dict-page">
      <template v-if="showBookDetail">
        <header class="dict-top">
          <div class="dict-top__lead">
            <BaseIcon class="back-btn" :title="$t('back')" @click="goBack">
              <IconFluentArrowLeft20Regular aria-hidden="true" />
            </BaseIcon>
            <div class="dict-heading">
              <div class="eyebrow">
                <span>{{ $t('dict_detail') }}</span>
                <span v-if="dict.category" class="eyebrow__meta">{{ dict.category }}</span>
                <span v-else-if="dict.custom" class="eyebrow__meta">{{ $t('custom') }}</span>
              </div>
              <h1 class="dict-title">{{ dict.name }}</h1>
              <div class="dict-meta">
                <span class="dict-meta__count">{{ formattedTotalWords }} {{ $t('word_unit') }}</span>
                <span v-if="dict.tags?.length" class="dict-meta__tags">{{ dict.tags.join(' · ') }}</span>
                <span v-if="dict.custom" class="dict-badge">{{ $t('custom') }}</span>
              </div>
            </div>
          </div>

          <div class="dict-actions">
            <BaseButton v-if="dict.custom" type="info" :loading="studyLoading || loading" @click="isEdit = true">
              {{ $t('edit') }}
            </BaseButton>
            <BaseButton v-else type="info" :loading="studyLoading || loading" @click="createCopy">
              {{ $t('create_copy') }}
            </BaseButton>
            <BaseButton type="info" :loading="studyLoading || loading" @click="startTest">
              {{ $t('test') }}
            </BaseButton>
            <BaseButton id="study" type="primary" :loading="studyLoading || loading" @click="addMyStudyList">
              <span>{{ $t('start_learning') }}</span>
              <IconFluentArrowRight16Regular class="btn-icon" aria-hidden="true" />
            </BaseButton>
          </div>
        </header>

        <p v-if="dict.description" class="dict-description">{{ dict.description }}</p>

        <div v-if="isNarrow && isOperate" class="mobile-tabs" role="tablist" :aria-label="$t('word_list')">
          <button
            type="button"
            role="tab"
            class="mobile-tab"
            :class="{ 'is-active': activeTab === 'list' }"
            :aria-selected="activeTab === 'list'"
            @click="activeTab = 'list'"
          >
            {{ $t('word_list') }}
          </button>
          <button
            type="button"
            role="tab"
            class="mobile-tab"
            :class="{ 'is-active': activeTab === 'edit' }"
            :aria-selected="activeTab === 'edit'"
            @click="activeTab = 'edit'"
          >
            {{ wordForm.id ? $t('edit_word') : $t('add_word') }}
          </button>
        </div>

        <div class="dict-workspace" :class="{ 'has-editor': isOperate }">
          <section
            class="workspace-panel word-panel"
            :class="{ 'is-mobile-hidden': isNarrow && isOperate && activeTab !== 'list' }"
            :aria-label="$t('word_list')"
          >
            <BaseTable
              ref="tableRef"
              :request="requestList"
              :export-xlsx-loading="exportXlsxLoading"
              :export-json-loading="exportJsonLoading"
              :readonly="!editable"
              :readonly-tip="$t('create_copy_to_edit')"
              @del="batchDel"
              @sort="onSort"
              @add="addWord"
              @import="goImportPage"
              @export-xlsx="exportXlsxData"
              @export-json="exportJsonData"
            >
              <template #default="val">
                <WordItem
                  variant="desk"
                  clickable
                  :active="!!wordForm.id && wordForm.id === val.item.id"
                  :index="val.index"
                  :show-trans-pop="false"
                  :show-collect-icon="false"
                  :show-mark-icon="false"
                  :exclude-dict-id="runtimeStore.editDict.id"
                  :item="val.item"
                  @click="editable && editWord(val.item)"
                >
                  <template #prefix>
                    <Checkbox
                      v-if="val.showCheckbox"
                      :model-value="val.selected"
                      :aria-label="val.item.word"
                      @update:model-value="val.toggleSelect()"
                    />
                  </template>
                  <template #suffix>
                    <BaseIcon
                      v-if="editable"
                      :disabled="!dict.custom"
                      :title="dict.custom ? $t('edit') : $t('create_copy_to_edit')"
                      @click="dict.custom && editWord(val.item)"
                    >
                      <IconFluentTextEditStyle20Regular />
                    </BaseIcon>
                    <PopConfirm
                      v-if="editable"
                      :title="$t('confirm_delete_word')"
                      @confirm="batchDel([val.item.id])"
                    >
                      <BaseIcon class="row-delete" :title="$t('delete')">
                        <DeleteIcon />
                      </BaseIcon>
                    </PopConfirm>
                    <template v-else>
                      <BaseIcon disabled :title="$t('create_copy_to_edit')">
                        <IconFluentTextEditStyle20Regular />
                      </BaseIcon>
                      <BaseIcon disabled :title="$t('create_copy_to_edit')">
                        <DeleteIcon />
                      </BaseIcon>
                    </template>
                  </template>
                </WordItem>
              </template>
            </BaseTable>
          </section>

          <section
            v-if="isOperate"
            class="workspace-panel editor-panel"
            :class="{ 'is-mobile-hidden': isNarrow && activeTab !== 'edit' }"
            aria-labelledby="word-editor-title"
          >
            <header class="editor-head">
              <div class="editor-head__text">
                <div class="eyebrow">{{ wordForm.id ? $t('edit_word') : $t('new_word') }}</div>
                <h2 id="word-editor-title" class="editor-title">{{ editorTitle }}</h2>
              </div>
              <BaseIcon :title="$t('close')" @click="closeWordForm">
                <IconFluentDismiss20Regular aria-hidden="true" />
              </BaseIcon>
            </header>

            <div class="editor-scroll">
              <Form ref="wordFormRef" class="word-form" :rules="wordRules" :model="wordForm" label-width="0">
                <div class="form-basic">
                  <FormItem :label="$t('start_word_label')" prop="word">
                    <BaseInput
                      :model-value="wordForm.word"
                      :placeholder="$t('start_word_label')"
                      :aria-label="$t('start_word_label')"
                      clearable
                      searchable
                      :search-loading="wordSearchLoading"
                      @update:model-value="onWordFormWordChange"
                      @search="searchOfficialWord"
                      @enter="searchOfficialWord"
                    />
                  </FormItem>
                  <div class="phonetic-grid">
                    <FormItem :label="$t('uk_phonetic')">
                      <BaseInput
                        :model-value="wordForm.phonetic0"
                        :aria-label="$t('uk_phonetic')"
                        @update:model-value="e => (wordForm.phonetic0 = e)"
                      />
                    </FormItem>
                    <FormItem :label="$t('us_phonetic')">
                      <BaseInput
                        :model-value="wordForm.phonetic1"
                        :aria-label="$t('us_phonetic')"
                        @update:model-value="e => (wordForm.phonetic1 = e)"
                      />
                    </FormItem>
                  </div>
                </div>

                <details class="form-group" open>
                  <summary class="form-group__summary">
                    <span>{{ $t('meaning_and_note') }}</span>
                    <IconFluentChevronDown20Regular class="form-group__chevron" aria-hidden="true" />
                  </summary>
                  <div class="form-group__body">
                    <FormItem :label="$t('translation')">
                      <Textarea
                        :model-value="wordForm.trans"
                        @update:model-value="e => (wordForm.trans = e)"
                        placeholder="一行一个翻译，前面词性，后面内容（如n.取消）；多个翻译请换行"
                        :autosize="{ minRows: 4, maxRows: 10 }"
                      />
                    </FormItem>
                    <FormItem :label="$t('note')">
                      <Textarea
                        :model-value="wordForm.note"
                        @update:model-value="e => (wordForm.note = e)"
                        placeholder="记录这个单词的个人笔记"
                        :autosize="{ minRows: 2, maxRows: 6 }"
                      />
                    </FormItem>
                  </div>
                </details>

                <details class="form-group">
                  <summary class="form-group__summary">
                    <span>{{ $t('examples_and_phrases') }}</span>
                    <IconFluentChevronDown20Regular class="form-group__chevron" aria-hidden="true" />
                  </summary>
                  <div class="form-group__body">
                    <FormItem :label="$t('example_sentence')">
                      <Textarea
                        :model-value="wordForm.sentences"
                        @update:model-value="e => (wordForm.sentences = e)"
                        placeholder="一行原文，一行译文；多个请换两行"
                        :autosize="{ minRows: 4, maxRows: 10 }"
                      />
                    </FormItem>
                    <FormItem :label="$t('phrases')">
                      <Textarea
                        :model-value="wordForm.phrases"
                        @update:model-value="e => (wordForm.phrases = e)"
                        placeholder="一行原文，一行译文；多个请换两行"
                        :autosize="{ minRows: 4, maxRows: 10 }"
                      />
                    </FormItem>
                  </div>
                </details>

                <details class="form-group">
                  <summary class="form-group__summary">
                    <span>{{ $t('synonyms_and_related') }}</span>
                    <IconFluentChevronDown20Regular class="form-group__chevron" aria-hidden="true" />
                  </summary>
                  <div class="form-group__body">
                    <FormItem :label="$t('synonyms')">
                      <Textarea
                        :model-value="wordForm.synos"
                        @update:model-value="e => (wordForm.synos = e)"
                        placeholder="请参考已有单词格式"
                        :autosize="{ minRows: 4, maxRows: 16 }"
                      />
                    </FormItem>
                    <FormItem :label="$t('related_words')">
                      <Textarea
                        :model-value="wordForm.relWords"
                        @update:model-value="e => (wordForm.relWords = e)"
                        placeholder="请参考已有单词格式"
                        :autosize="{ minRows: 4, maxRows: 16 }"
                      />
                    </FormItem>
                  </div>
                </details>

                <details class="form-group">
                  <summary class="form-group__summary">
                    <span>{{ $t('etymology') }}</span>
                    <IconFluentChevronDown20Regular class="form-group__chevron" aria-hidden="true" />
                  </summary>
                  <div class="form-group__body">
                    <FormItem :label="$t('etymology')">
                      <Textarea
                        :model-value="wordForm.etymology"
                        @update:model-value="e => (wordForm.etymology = e)"
                        placeholder="请参考已有单词格式"
                        :autosize="{ minRows: 4, maxRows: 10 }"
                      />
                    </FormItem>
                  </div>
                </details>
              </Form>
            </div>

            <footer class="editor-foot">
              <BaseButton type="info" @click="closeWordForm">{{ $t('cancel') }}</BaseButton>
              <BaseButton type="primary" @click="onSubmitWord">{{ $t('save') }}</BaseButton>
            </footer>
          </section>
        </div>
      </template>

      <template v-else>
        <header class="dict-top dict-top--form">
          <div class="dict-top__lead">
            <BaseIcon class="back-btn" :title="$t('back')" @click="formClose">
              <IconFluentArrowLeft20Regular aria-hidden="true" />
            </BaseIcon>
            <div class="dict-heading">
              <div class="eyebrow">{{ isAdd ? $t('create_personal_dict') : $t('edit_dict') }}</div>
              <h1 class="dict-title">{{ isAdd ? $t('create_dict') : $t('edit_dict') }}</h1>
            </div>
          </div>
        </header>

        <section class="workspace-panel dict-form-panel">
          <EditBook
            :is-add="isAdd"
            :is-book="false"
            :initial-data="_copyData"
            fluid
            @close="formClose"
            @submit="handleSubmit"
          />
        </section>
      </template>

      <PracticeSettingDialog
        show-left-option
        v-model="showPracticeSettingDialog"
        :on-confirm="startPractice"
      />
    </div>
  </BasePage>
</template>

<style scoped lang="scss">
.dict-page {
  padding-top: 4px;
  color: var(--ink);
}

.dict-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px 24px;
  flex-wrap: wrap;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--hairline);
}

.dict-top__lead {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1;
  min-width: 0;
}

.dict-top__lead :deep(.back-btn) {
  flex-shrink: 0;
  margin: -3px 0 0 -7px;
}

.dict-heading {
  min-width: 0;
}

.eyebrow {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 3px 8px;
  margin-bottom: 5px;
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.16em;

  &__meta {
    font-family: var(--font-mono);
    font-size: 10.5px;
    letter-spacing: 0.05em;
    opacity: 0.9;
  }
}

.dict-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 32px;
  font-weight: 600;
  line-height: 1.28;
  letter-spacing: 0.01em;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.dict-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 12px;
  margin-top: 8px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;

  &__count {
    font-family: var(--font-mono);
    font-size: 11px;
    letter-spacing: 0.01em;
  }

  &__tags {
    overflow-wrap: anywhere;
  }
}

.dict-badge {
  display: inline-flex;
  align-items: center;
  padding: 0 7px;
  border: 1px solid var(--hairline);
  border-radius: 999px;
  color: var(--ink-soft);
  font-size: 10.5px;
  line-height: 1.7;
}

.dict-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  flex-shrink: 0;
  padding-top: 12px;
}

.btn-icon {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
}

.dict-description {
  margin: 14px 0 0;
  max-width: 72ch;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 13.5px;
  line-height: 1.7;
  overflow-wrap: anywhere;
}

.mobile-tabs {
  display: none;
}

.dict-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  align-items: stretch;
  height: clamp(460px, calc(100vh - 340px), 800px);
  margin-top: 20px;

  &.has-editor {
    grid-template-columns: minmax(0, 1.08fr) minmax(360px, 0.92fr);
  }
}

.workspace-panel {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
}

.editor-panel {
  box-shadow: var(--shadow-sheet);
}

.word-panel {
  :deep(.row-delete) {
    color: var(--red);

    &:hover {
      background: var(--red-wash);
      color: var(--red);
    }
  }
}

.editor-head {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--hairline-soft);
}

.editor-head__text {
  min-width: 0;
}

.editor-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 21px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.editor-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 16px 20px 10px;
}

.word-form {
  display: flex;
  flex-direction: column;
  gap: 16px;

  :deep(.base-input),
  :deep(.textarea-inner) {
    background: var(--paper);
  }

  :deep(.form-item) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  :deep(.form-item > label) {
    width: auto !important;
    margin-top: 0 !important;
    justify-content: flex-start !important;
    align-items: center !important;
    color: var(--ink-soft);
    font-family: var(--font-ui);
    font-size: 12px;
    font-weight: 500;
    line-height: 1.5;
  }

  :deep(.form-error) {
    margin: 3px 0 0;
    color: var(--red);
    font-size: 11.5px;
  }
}

.form-basic {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.phonetic-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.form-group {
  padding-top: 14px;
  border-top: 1px solid var(--hairline-soft);

  &__summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 2px 0;
    color: var(--ink-soft);
    font-family: var(--font-serif);
    font-size: 14px;
    font-weight: 600;
    line-height: 1.5;
    letter-spacing: 0.02em;
    list-style: none;
    cursor: pointer;
    user-select: none;

    &::-webkit-details-marker {
      display: none;
    }
  }

  &__chevron {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    color: var(--ink-faint);
    transition: transform 0.18s ease;
  }

  &[open] &__chevron {
    transform: rotate(180deg);
  }

  &__body {
    display: flex;
    flex-direction: column;
    gap: 14px;
    padding-top: 14px;
  }
}

.editor-foot {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 20px 16px;
  border-top: 1px solid var(--hairline-soft);
  background: var(--paper-raised);
}

.dict-form-panel {
  width: min(760px, 100%);
  margin-top: 20px;
  padding: 28px 28px 24px;
  overflow: visible;

  :deep(.base-input),
  :deep(.textarea-inner) {
    background: var(--paper);
  }
}

@media (max-width: 1080px) {
  .dict-workspace.has-editor {
    grid-template-columns: minmax(0, 1.02fr) minmax(340px, 0.98fr);
  }
}

@media (max-width: 900px) {
  .dict-workspace,
  .dict-workspace.has-editor {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
    margin-top: 14px;
    gap: 14px;
  }

  .word-panel {
    min-height: 460px;
    max-height: 72vh;
  }

  .editor-panel {
    min-height: 460px;
    max-height: none;
  }

  .mobile-tabs {
    display: flex;
    margin-top: 14px;
    border-bottom: 1px solid var(--hairline);
  }

  .mobile-tab {
    flex: 1;
    min-height: 44px;
    margin-bottom: -1px;
    padding: 10px 12px;
    border: 0;
    border-bottom: 2px solid transparent;
    background: transparent;
    color: var(--ink-faint);
    font-family: var(--font-ui);
    font-size: 13.5px;
    line-height: 1.5;
    cursor: pointer;
    transition:
      color 0.15s ease,
      border-color 0.15s ease;

    &.is-active {
      color: var(--ink);
      font-weight: 600;
      border-bottom-color: var(--green);
    }
  }

  .is-mobile-hidden {
    display: none !important;
  }
}

@media (max-width: 720px) {
  .dict-top {
    align-items: stretch;
    flex-direction: column;
    gap: 12px;
    padding-bottom: 16px;
  }

  .dict-title {
    font-size: 28px;
  }

  .dict-top__lead :deep(.back-btn) {
    width: 44px;
    height: 44px;
    margin: -8px 0 0 -10px;
  }

  .editor-head :deep(.icon-wrapper) {
    width: 44px;
    height: 44px;
  }

  .dict-actions {
    justify-content: flex-start;
    gap: 8px;
    padding-top: 0;

    :deep(.base-button) {
      flex: 1 1 auto;
      height: 44px;
    }

    :deep(#study) {
      flex: 1 1 100%;
    }
  }

  .dict-form-panel {
    margin-top: 14px;
    padding: 18px 16px 18px;
  }

  .editor-head {
    padding: 14px 16px 10px;
  }

  .editor-scroll {
    padding: 14px 16px 8px;
  }

  .editor-foot {
    padding: 12px 16px calc(14px + env(safe-area-inset-bottom, 0px));

    :deep(.base-button) {
      flex: 1;
      height: 44px;
    }
  }
}

@media (max-width: 560px) {
  .phonetic-grid {
    grid-template-columns: 1fr;
  }
}
</style>
