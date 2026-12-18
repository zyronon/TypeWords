<script setup lang="ts">
import { defineAsyncComponent, nextTick, ref, watch } from 'vue'
import { useSettingStore } from '@/core/stores/setting'
import { getShortcutKey, useEventListener } from '@/core/hooks/event'
import { checkAndUpgradeSaveDict, checkAndUpgradeSaveSetting, cloneDeep, isEmpty, loadJsLib } from '@/core/utils'
import { BaseButton, BaseInput, BasePage, Form, FormItem, type FormType, PopConfirm, Toast, UploadButton } from '@/base'
import { useBaseStore } from '@/core/stores/base'
import {
  APP_NAME,
  APP_VERSION,
  BACKUP_INDEX_KEY,
  DefaultShortcutKeyMap,
  DictId,
  LIB_JS_URL,
  LOCAL_FILE_KEY,
  Origin,
} from '@/core/config/env'
import { get, set } from 'idb-keyval'
import { useRuntimeStore } from '@/core/stores/runtime'
import { useExport } from '@/core/hooks/export'
import Log from '@/components/setting/Log.vue'
import About from '@/components/About.vue'
import CommonSetting from '@/components/setting/CommonSetting.vue'
import FsrsSetting from '@/components/setting/FsrsSetting.vue'
import ArticleSetting from '@/components/setting/ArticleSetting.vue'
import WordSetting from '@/components/setting/WordSetting.vue'
import SoundSetting from '@/components/setting/SoundSetting.vue'
import { checkAndUpgradePracticeWordCache, PRACTICE_ARTICLE_CACHE, PRACTICE_WORD_CACHE } from '@/core/utils/cache'
import { useDataSyncPersistence } from '@/core/composables/useDataSyncPersistence'
import SettingItem from '@/components/setting/SettingItem.vue'
import { Supabase } from '@/core/utils/supabase.ts'
import BackupGateDialog from '@/components/dialog/BackupGateDialog.vue'

import { createClient } from '@supabase/supabase-js'
import { useRoute, useRouter } from 'vue-router'
import type { BackupData, Snapshot } from '@/core'

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

type HistoryBackupIndexItem = {
  hash: string
  key: string
  createdAt: number
}

type HistoryBackupMeta = HistoryBackupIndexItem & {
  previousHash?: string | null
}

let route = useRoute()
const router = useRouter()
const { t } = useI18n()
let title = APP_NAME + t('setting_page_title_suffix')
useSeoMeta({
  title: title,
  description: title,
  ogTitle: title,
  ogDescription: title,
  ogUrl: Origin + route.fullPath,
  twitterTitle: title,
  twitterDescription: title,
})

let tabIndex = $ref(Number(route?.query?.index ?? 0))

function selectTab(index: number) {
  editShortcutKey = ''
  tabIndex = index
  if (Number(route.query.index ?? 0) !== index) {
    router.replace({ query: { ...route.query, index: String(index) } })
  }
}

watch(
  () => route.query.index,
  value => {
    const next = Number(value ?? 0)
    if (Number.isFinite(next) && next >= 0 && next <= 9 && next !== tabIndex) {
      tabIndex = next
    }
  }
)
const settingStore = useSettingStore()
const runtimeStore = useRuntimeStore()
const store = useBaseStore()
const dataSyncPersistence = useDataSyncPersistence()

const config = useRuntimeConfig()
const gitLastCommitHash = ref(config?.public?.latestCommitHash)
const gitLastCommitTime = ref(config?.public?.latestCommitTime)

let editShortcutKey = $ref('')

const disabledDefaultKeyboardEvent = $computed(() => {
  return editShortcutKey && tabIndex === 7
})

// 监听编辑快捷键状态变化，自动聚焦输入框
watch(
  () => editShortcutKey,
  newVal => {
    if (newVal) {
      // 使用nextTick确保DOM已更新
      nextTick(() => {
        focusShortcutInput()
      })
    }
  }
)

useEventListener('keydown', (e: KeyboardEvent) => {
  if (!disabledDefaultKeyboardEvent) return

  // 确保阻止浏览器默认行为
  e.preventDefault()
  e.stopPropagation()

  let shortcutKey = getShortcutKey(e)

  // console.log('e', e, e.keyCode, e.ctrlKey, e.altKey, e.shiftKey)
  // console.log('key', shortcutKey)

  // if (shortcutKey[shortcutKey.length-1] === '+') {
  //   settingStore.shortcutKeyMap[editShortcutKey] = DefaultShortcutKeyMap[editShortcutKey]
  //   return ElMessage.warning('设备失败！')
  // }

  if (editShortcutKey) {
    if (shortcutKey === 'Delete') {
      settingStore.shortcutKeyMap[editShortcutKey] = ''
    } else {
      // 忽略单独的修饰键
      if (
        shortcutKey === 'Ctrl+' ||
        shortcutKey === 'Alt+' ||
        shortcutKey === 'Shift+' ||
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.key === 'Shift'
      ) {
        return
      }

      for (const [k, v] of Object.entries(settingStore.shortcutKeyMap)) {
        if (v === shortcutKey && k !== editShortcutKey) {
          settingStore.shortcutKeyMap[editShortcutKey] = DefaultShortcutKeyMap[editShortcutKey]
          return Toast.warning(t('shortcut_key_duplicate'))
        }
      }
      settingStore.shortcutKeyMap[editShortcutKey] = shortcutKey
    }
  }
})

function handleInputBlur() {
  // 输入框失焦时结束编辑状态
  editShortcutKey = ''
}

function focusShortcutInput() {
  // 找到当前正在编辑的快捷键输入框
  const inputElements = document.querySelectorAll('.set-key input')
  if (inputElements && inputElements.length > 0) {
    // 聚焦第一个找到的输入框
    const inputElement = inputElements[0] as HTMLInputElement
    inputElement.focus()
  }
}

// 快捷键中文名称映射
function getShortcutKeyName(key: string): string {
  const shortcutKeyNameMap: Record<string, string> = {
    ShowWord: t('shortcut_show_word'),
    EditArticle: t('shortcut_edit_article'),
    Next: t('shortcut_next'),
    Previous: t('shortcut_previous'),
    Ignore: t('shortcut_ignore'),
    ToggleSimple: t('shortcut_toggle_simple'),
    ToggleCollect: t('shortcut_toggle_collect'),
    CollectToDict: t('collect_to_dict'),
    NextChapter: t('shortcut_next_chapter'),
    PreviousChapter: t('shortcut_previous_chapter'),
    NextStep: t('shortcut_next_step'),
    RepeatChapter: t('shortcut_repeat_chapter'),
    DictationChapter: t('shortcut_dictation_chapter'),
    PlayWordPronunciation: t('shortcut_play_word_pronunciation'),
    ToggleShowTranslate: t('shortcut_toggle_show_translate'),
    ToggleDictation: t('shortcut_toggle_dictation'),
    ToggleTheme: t('shortcut_toggle_theme'),
    ToggleConciseMode: t('shortcut_toggle_concise_mode'),
    ToggleToolbar: t('shortcut_toggle_toolbar'),
    TogglePanel: t('shortcut_toggle_panel'),
    RandomWrite: t('shortcut_random_write'),
    KnowWord: t('shortcut_know_word'),
    UnknownWord: t('shortcut_unknown_word'),
    MasteredWord: t('shortcut_mastered_word'),
    ChooseA: t('shortcut_choose_a'),
    ChooseB: t('shortcut_choose_b'),
    ChooseC: t('shortcut_choose_c'),
    ChooseD: t('shortcut_choose_d'),
    WordTestingNext: '单词测试下一个',
    SelfTestingChooseA: t('shortcut_self_testing_choose_a'),
    SelfTestingChooseB: t('shortcut_self_testing_choose_b'),
    SelfTestingChooseC: t('shortcut_self_testing_choose_c'),
    SelfTestingChooseD: t('shortcut_self_testing_choose_d'),
    PlaySentence1: t('shortcut_play_sentence_1'),
    PlaySentence2: t('shortcut_play_sentence_2'),
    PlaySentence3: t('shortcut_play_sentence_3'),
    PlaySentence4: t('shortcut_play_sentence_4'),
    PlaySentence5: t('shortcut_play_sentence_5'),
    PlaySentence6: t('shortcut_play_sentence_6'),
    PlaySentence7: t('shortcut_play_sentence_7'),
    PlaySentence8: t('shortcut_play_sentence_8'),
    PlaySentence9: t('shortcut_play_sentence_9'),
  }

  return shortcutKeyNameMap[key] || key
}

function resetShortcutKeyMap() {
  editShortcutKey = ''
  settingStore.shortcutKeyMap = cloneDeep(DefaultShortcutKeyMap)
  Toast.success(t('restore_success'))
}

let importLoading = $ref(false)
let configLoading = $ref(false)

const { loading: exportLoading, exportData, getExportedData } = useExport()

function upgradeImportedPracticeWordCache(data: BackupData['val']) {
  data[PRACTICE_WORD_CACHE.key] = checkAndUpgradePracticeWordCache(data[PRACTICE_WORD_CACHE.key], data.setting.val)
}

async function importJson(str: string) {
  importLoading = true
  let obj: BackupData = {
    version: -1,
    val: {
      setting: {},
      dict: {},
      [PRACTICE_WORD_CACHE.key]: null,
      [PRACTICE_ARTICLE_CACHE.key]: null,
      // @deprecated 大版本5废弃
      [APP_VERSION.key]: null,
    },
  }
  try {
    debugger
    obj = JSON.parse(str)
    let data = obj.val
    data.dict.val = await checkAndUpgradeSaveDict(data.dict)
    data.setting.val = await checkAndUpgradeSaveSetting(data.setting)
    upgradeImportedPracticeWordCache(data)
    //老版本兼容逻辑
    if (obj.version === 4) {
      if (!isEmpty(data?.[APP_VERSION.key])) {
        data.setting.val.webAppVersion = data?.[APP_VERSION.key]
      }
    }
    //需在调同步方法前面，同步方法可能报错
    let hasRemote = Supabase.check()
    runtimeStore.globalLoading = true
    const pushOk = await dataSyncPersistence.forcePushLocalDataToRemote(data)
    runtimeStore.globalLoading = false
    if (pushOk) {
      Toast.success(t('import_success_overwrite_remote'))
    } else {
      Toast.success(hasRemote ? t('import_success_push_failed') : t('import_success'))
    }
    runtimeStore.isNew = APP_VERSION.version > Number(data.setting?.val?.webAppVersion ?? APP_VERSION.version)
    data.setting.val.load = true
    settingStore.setState(data.setting.val)
    data.dict.val.load = true
    store.setState(data.dict.val)
    showBackupGate = false
  } catch (err) {
    return Toast.error(t('import_failed'))
  } finally {
    importLoading = false
  }
}

async function importData(e) {
  importLoading = true
  let file = e.target.files[0]
  if (!file) return (importLoading = false)
  if (file.name.endsWith('.json')) {
    let reader = new FileReader()
    reader.onload = function (v) {
      let str: any = v.target.result
      if (str) {
        importJson(str)
      }
    }
    reader.readAsText(file)
  } else if (file.name.endsWith('.zip')) {
    try {
      const JSZip = await loadJsLib('JSZip', LIB_JS_URL.JSZIP)
      const zip = await JSZip.loadAsync(file)

      const dataFile = zip.file('data.json')
      if (!dataFile) {
        return Toast.error(t('missing_data_json'))
      }

      const mp3Folder = zip.folder('mp3')
      if (mp3Folder) {
        const records: { id: string; file: Blob }[] = []
        for (const filename in zip.files) {
          if (filename.startsWith('mp3/') && filename.endsWith('.mp3')) {
            const entry = zip.file(filename)
            if (!entry) continue
            const blob = await entry.async('blob')
            const id = filename.replace(/^mp3\//, '').replace(/\.mp3$/, '')
            records.push({ id, file: blob })
          }
        }
        await set(LOCAL_FILE_KEY, records)
      }

      const str = await dataFile.async('string')
      await importJson(str)
    } catch (e) {
      Toast.error(e?.message || e || t('import_failed'))
    } finally {
      importLoading = false
    }
  } else {
    Toast.error(t('unsupported_file_type'))
  }
  importLoading = false
}

let showBackupGate = $ref(false)
let showHistoryDialog = $ref(false)
let pendingNextAction = $ref<'import' | 'supabase_save' | 'restore_history' | ''>('')
let historyBackups = $ref<HistoryBackupMeta[]>([])
let restoreTarget = $ref<HistoryBackupMeta | null>(null)
let restoreLoading = $ref(false)
let showSbFirstSyncChoiceDialog = $ref(false)
let sbSyncChoiceLoading = $ref(false)

function openGate(type) {
  pendingNextAction = type
  showBackupGate = true
}

async function openHistoryDialog() {
  const raw = (await get(BACKUP_INDEX_KEY)) as HistoryBackupIndexItem[] | undefined
  const index = Array.isArray(raw)
    ? raw.filter(item => item && typeof item.hash === 'string' && typeof item.key === 'string')
    : []
  const items: HistoryBackupMeta[] = []
  for (const item of index) {
    const snapshot = (await get(item.key)) as { meta?: { previousHash?: string | null } } | undefined
    items.push({
      ...item,
      previousHash: snapshot?.meta?.previousHash ?? null,
    })
  }
  historyBackups = items.sort((a, b) => b.createdAt - a.createdAt)
  showHistoryDialog = true
}

function formatHistoryTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString()
}

function openHistoryRestoreGate(item: HistoryBackupMeta) {
  restoreTarget = item
  openGate('restore_history')
}

function openSupabaseSaveGate() {
  sbFormRef?.validate(valid => {
    if (!valid) return
    openGate('supabase_save')
  })
}

async function restoreHistoryData() {
  if (!restoreTarget) return
  if (restoreLoading) return
  restoreLoading = true
  try {
    const { data: val }: Snapshot = await get(restoreTarget.key)
    debugger
    let data: BackupData['val'] = {
      setting: JSON.parse(val.setting),
      dict: JSON.parse(val.dict),
      [PRACTICE_WORD_CACHE.key]: JSON.parse(val[PRACTICE_WORD_CACHE.key]),
      [PRACTICE_ARTICLE_CACHE.key]: JSON.parse(val[PRACTICE_ARTICLE_CACHE.key]),
    }
    data.dict.val = await checkAndUpgradeSaveDict(data.dict)
    data.setting.val = await checkAndUpgradeSaveSetting(data.setting)
    upgradeImportedPracticeWordCache(data)

    //需在调同步方法前面，同步方法可能报错
    let hasRemote = Supabase.check()
    runtimeStore.globalLoading = true
    const pushOk = await dataSyncPersistence.forcePushLocalDataToRemote(data)
    runtimeStore.globalLoading = false
    if (pushOk) {
      Toast.success(t('history_restore_success_overwrite_remote'))
    } else {
      Toast.success(hasRemote ? t('history_restore_success_push_failed') : t('restore_success_short'))
    }
    runtimeStore.isNew = APP_VERSION.version > Number(data.setting?.val?.webAppVersion ?? APP_VERSION.version)
    data.setting.val.load = true
    settingStore.setState(data.setting.val)
    data.dict.val.load = true
    store.setState(data.dict.val)
    showBackupGate = false
    showHistoryDialog = false
  } catch (error) {
    Toast.error(t('restore_failed') + ((error as Error)?.message ?? String(error)))
  } finally {
    restoreLoading = false
  }
}

let tempSbInstance = null

async function onSbFirstSyncChoice(action: 'push_local' | 'pull_remote') {
  if (sbSyncChoiceLoading) return
  sbSyncChoiceLoading = true
  try {
    if (action === 'push_local') {
      let localData = await getExportedData()
      const ok = await dataSyncPersistence.forcePushLocalDataToRemote(localData.val, tempSbInstance)
      if (!ok) throw new Error(t('push_local_failed'))
      Toast.success(t('push_local_success'))
    } else {
      const ok = await dataSyncPersistence.pullAllRemoteToLocal(tempSbInstance)
      if (!ok) throw new Error(t('pull_remote_failed'))
      Toast.success(t('pull_remote_success'))
    }
    Supabase.setStatus('success')
    sbStatus = Supabase.getStatus()
    Supabase.saveConfig(sbForm?.url, sbForm?.key)
    showSbFirstSyncChoiceDialog = false
  } catch (error) {
    const msg = (error as Error)?.message ?? String(error)
    Supabase.setStatus('error', msg)
    sbStatus = Supabase.getStatus()
    Toast.error(t('sync_error_with_msg') + msg)
  } finally {
    sbSyncChoiceLoading = false
  }
}

function transferOk() {
  setTimeout(() => {
    window.location.href = '/words'
  }, 1500)
}

async function clearAllData() {
  await dataSyncPersistence.clear()
  Supabase.removeConfig()
  sbForm.url = ''
  sbForm.key = ''
  sbStatus = { status: 'idle', statusMessage: undefined }
  Toast.success(t('clear_success'))
}

let sbFormRef = $ref<FormType>()
const initialSbConfig = Supabase.getConfig()
let sbForm = $ref({
  url: initialSbConfig?.url ?? '',
  key: initialSbConfig?.key ?? '',
})
let sbStatus = $ref(Supabase.getStatus())
watch(
  () => tabIndex,
  () => {
    if (tabIndex === 5) sbStatus = Supabase.getStatus()
  }
)

let sbFormRules = {
  url: [{ required: true, message: t('supabase_url_required'), trigger: 'blur' }],
  key: [{ required: true, message: t('supabase_key_required'), trigger: 'blur' }],
}

//能否使用同步数据功能,如果有自定义的文章里面有音频，则不可以
const canSyncToServe = $computed(() => {
  //筛选自定义和收藏
  let bookList = store.article.bookList.filter(v => v.custom || [DictId.articleCollect].includes(v.id))
  let audioFileIdList = []
  bookList.forEach(v => {
    //筛选 audioFileId 字体有值的
    v.articles
      .filter(s => !s.audioSrc && s.audioFileId)
      .forEach(a => {
        //所有 id 存起来，下次直接判断字符串是否相等，因为这个watch会频繁调用
        audioFileIdList.push(a.audioFileId)
      })
  })
  return audioFileIdList.length === 0
})

async function doSaveSbConfig() {
  if (configLoading) return
  showBackupGate = false
  configLoading = true
  tempSbInstance = createClient(sbForm?.url, sbForm?.key)
  try {
    // 检测 typewords_data 表是否存在
    const { data: existingData, error: checkError } = await tempSbInstance.from('typewords_data').select('type')
    if (checkError) {
      Supabase.setStatus('error', checkError?.message ?? t('table_not_exist'))
      sbStatus = Supabase.getStatus()
      Toast.error(t('table_not_exist'))
    } else {
      // 表已存在，检测是否需要插入默认数据
      const rows = (existingData ?? []) as { type: string }[]
      const existingTypes = rows.map(d => d.type)
      const defaultData = [
        { type: 'dict', data: {} },
        { type: 'setting', data: {} },
        { type: 'practice_word', data: {} },
        { type: 'practice_article', data: {} },
      ]
      for (const item of defaultData) {
        if (!existingTypes.includes(item.type)) {
          await (tempSbInstance as any).from('typewords_data').insert(item)
        }
      }
      const { data: hasVersionData, error: versionError } = await (tempSbInstance as any)
        .from('typewords_data')
        .select('type, data_version')
        .in('type', ['dict', 'setting', 'practice_word', 'practice_article'])
        .not('data_version', 'is', null)
      if (versionError) {
        throw new Error(versionError?.message ?? String(versionError))
      }
      const hasRemoteVersionData = Array.isArray(hasVersionData) && hasVersionData.length > 0

      if (hasRemoteVersionData) {
        showSbFirstSyncChoiceDialog = true
      } else {
        Supabase.setStatus('success')
        sbStatus = Supabase.getStatus()
        await onSbFirstSyncChoice('push_local')
        Toast.success(t('save_success'))
        Supabase.saveConfig(sbForm?.url, sbForm?.key)
        transferOk()
      }
    }
  } catch (error) {
    const msg = (error as Error)?.message ?? String(error)
    Supabase.setStatus('error', msg)
    sbStatus = Supabase.getStatus()
    Toast.error(t('error_occurred') + msg)
  } finally {
    configLoading = false
  }
}

function removeSbConfig() {
  sbFormRef?.validate(async valid => {
    if (valid) {
      Supabase.removeConfig()
      sbForm.url = ''
      sbForm.key = ''
      sbStatus = { status: 'idle', statusMessage: undefined }
      Toast.success(t('clear_success'))
      setTimeout(() => {
        location.href = '/words'
      }, 1000)
    }
  })
}

function disable360() {
  let disabled = localStorage.getItem('disable360')
  if (disabled) {
    localStorage.removeItem('disable360')
    Toast.success('已清除')
  } else {
    localStorage.setItem('disable360', '1')
    Toast.success('已设置')
  }
}
</script>

<template>
  <BasePage>
    <div class="settings-page">
      <header class="settings-head">
        <span class="settings-eyebrow">{{ APP_NAME }}</span>
        <h1 class="settings-title">{{ $t('setting') }}</h1>
      </header>

      <div class="settings-layout">
        <nav class="settings-tabs" role="tablist" :aria-label="$t('setting')">
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 0 }" :aria-selected="tabIndex === 0" @click="selectTab(0)">
            <IconFluentSettings20Regular width="17" aria-hidden="true" /><span>{{ $t('general_settings') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 1 }" :aria-selected="tabIndex === 1" @click="selectTab(1)">
            <IconFluentBot20Regular width="17" aria-hidden="true" /><span>{{ $t('fsrs_settings') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 2 }" :aria-selected="tabIndex === 2" @click="selectTab(2)">
            <IconFluentTextUnderlineDouble20Regular width="17" aria-hidden="true" /><span>{{ $t('word_settings') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 3 }" :aria-selected="tabIndex === 3" @click="selectTab(3)">
            <IconFluentBookLetter20Regular width="17" aria-hidden="true" /><span>{{ $t('article_settings') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 4 }" :aria-selected="tabIndex === 4" @click="selectTab(4)">
            <IconClarityVolumeUpLine width="17" aria-hidden="true" /><span>{{ $t('sound_settings') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 5 }" :aria-selected="tabIndex === 5" @click="selectTab(5)">
            <IconFluentDatabasePerson20Regular width="17" aria-hidden="true" /><span>{{ $t('data_management') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 6 }" :aria-selected="tabIndex === 6" @click="selectTab(6)">
            <IconFluentCloudSync20Regular width="17" aria-hidden="true" /><span>{{ $t('data_sync') }}</span>
            <i v-if="runtimeStore.isError" class="tab-dot" aria-hidden="true"></i>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 7 }" :aria-selected="tabIndex === 7" @click="selectTab(7)">
            <IconFluentKeyboardLayoutFloat20Regular width="17" aria-hidden="true" /><span>{{ $t('shortcut_settings') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 8 }" :aria-selected="tabIndex === 8" @click="selectTab(8)">
            <IconFluentTextBulletListSquare20Regular width="17" aria-hidden="true" /><span>{{ $t('update_log') }}</span>
          </button>
          <button type="button" role="tab" class="settings-tab" :class="{ active: tabIndex === 9 }" :aria-selected="tabIndex === 9" @click="selectTab(9)">
            <IconFluentPerson20Regular width="17" aria-hidden="true" /><span>{{ $t('about') }}</span>
          </button>
        </nav>

        <section class="settings-content" role="tabpanel">
          <CommonSetting v-if="tabIndex === 0" />
          <FsrsSetting v-if="tabIndex === 1" />
          <WordSetting v-if="tabIndex === 2" />
          <ArticleSetting v-if="tabIndex === 3" />
          <SoundSetting v-if="tabIndex === 4" />

          <div v-if="tabIndex === 5" class="settings-panel">
            <div class="settings-section">
              <h2 class="panel-title">{{ $t('data_management') }}</h2>
              <SettingItem
                :title="$t('export_data_title')"
                :desc="$t('data_saved_locally') + $t('export_data_desc_suffix', { appName: APP_NAME })"
              >
                <BaseButton size="large" :loading="exportLoading" @click="exportData()">{{ $t('export_data_backup') }}</BaseButton>
              </SettingItem>
              <p class="panel-note">{{ $t('export_zip_hint') }}</p>
            </div>

            <div class="settings-section">
              <SettingItem :title="$t('import_data_title')">
                <BaseButton size="large" type="info" @click="openGate('import')" :loading="importLoading">{{ $t('import_data_restore') }}</BaseButton>
              </SettingItem>
              <p class="panel-note is-danger">
                <i18n-t keypath="import_overwrite_warning" tag="span">
                  <strong>{{ $t('complete_overflow') }}</strong>
                </i18n-t>
              </p>
            </div>

            <div class="settings-section">
              <h2 class="panel-title">{{ $t('other') }}</h2>
              <div class="settings-button-row">
                <BaseButton size="large" type="info" @click="openHistoryDialog">{{ $t('history_data') }}</BaseButton>
              </div>
            </div>

            <div class="settings-section settings-danger">
              <h2 class="panel-title">{{ $t('danger_zone') }}</h2>
              <div class="settings-button-row">
                <PopConfirm :title="$t('clear_all_data_confirm')" @confirm="clearAllData">
                  <BaseButton size="large" type="info">{{ $t('clear_all_data') }}</BaseButton>
                </PopConfirm>
                <PopConfirm
                  title="不要乱点，点击后会使导出功能失效，仅适用于： Mac 版本 360 极速浏览器"
                  @confirm="disable360"
                >
                  <BaseButton size="large" type="info">{{ $t('skip_export') }}</BaseButton>
                </PopConfirm>
              </div>
            </div>
          </div>

          <div v-if="tabIndex === 6" class="settings-panel">
            <div class="settings-section">
              <p class="sync-deprecated-note">{{ $t('sync_deprecated_hint') }}</p>
              <SettingItem :title="$t('supabase_config')" :desc="$t('supabase_config_desc')">
                <div v-if="sbStatus.status !== 'idle'" class="sync-status">
                  <span v-if="sbStatus.status === 'success'" class="is-success">{{ $t('sync_status_running') }}</span>
                  <span v-else-if="sbStatus.status === 'error'" class="is-error">
                    {{ $t('sync_status_failed') }}{{ sbStatus.statusMessage ? `（${sbStatus.statusMessage}）` : '' }}
                  </span>
                  <span v-else-if="sbStatus.status === 'syncing'">{{ $t('sync_status_syncing') }}</span>
                </div>
              </SettingItem>
              <div class="sync-help-links">
                <span>{{ $t('supabase_website') }} <a href="https://supabase.com/" target="_blank" rel="noreferrer">https://supabase.com/</a></span>
                <span>{{ $t('supabase_tutorial') }} <a href="https://www.kdocs.cn/l/cduLx52XXXgw" target="_blank" rel="noreferrer">https://www.kdocs.cn/l/cduLx52XXXgw</a></span>
                <span>{{ $t('supabase_intro', { appName: APP_NAME }) }}</span>
              </div>

              <div class="sync-form-wrap">
                <Form ref="sbFormRef" :rules="sbFormRules" :model="sbForm">
                  <FormItem label="Url" prop="url"><BaseInput v-model="sbForm.url" /></FormItem>
                  <FormItem label="Key" prop="key"><BaseInput v-model="sbForm.key" /></FormItem>
                </Form>
                <div class="settings-button-row">
                  <BaseButton size="large" @click="removeSbConfig" :disabled="!canSyncToServe">{{ $t('delete_config') }}</BaseButton>
                  <BaseButton size="large" @click="openSupabaseSaveGate" :loading="configLoading" :disabled="!canSyncToServe">
                    {{ runtimeStore.isError ? $t('retry') : $t('save_config') }}
                  </BaseButton>
                </div>
                <div v-if="!canSyncToServe" class="sync-disabled-note">{{ $t('custom_audio_sync_disabled') }}</div>
              </div>
            </div>
          </div>

          <div v-if="tabIndex === 7" class="settings-panel shortcuts-panel">
            <div class="shortcut-head">
              <span class="shortcut-head__label">{{ $t('function') }}</span>
              <span class="shortcut-head__value">{{ $t('shortcut_key') }}</span>
            </div>
            <div class="shortcut-list">
              <div class="shortcut-row" v-for="item of Object.entries(settingStore.shortcutKeyMap)" :key="item[0]">
                <label class="shortcut-label">{{ getShortcutKeyName(item[0]) }}</label>
                <div class="shortcut-value" role="button" tabindex="0" @click="editShortcutKey = item[0]" @keydown.enter.prevent="editShortcutKey = item[0]">
                  <div v-if="editShortcutKey === item[0]" class="set-key">
                    <input :value="item[1] ? item[1] : $t('no_shortcut_set')" readonly type="text" @blur="handleInputBlur" />
                    <span class="shortcut-capture-hint" @click.stop="editShortcutKey = ''">
                      {{ $t('press_key_to_set') }} · {{ $t('click_here_when_done') }}
                    </span>
                  </div>
                  <kbd v-else-if="item[1]">{{ item[1] }}</kbd>
                  <span v-else class="shortcut-empty">{{ $t('no_shortcut_set') }}</span>
                </div>
              </div>
            </div>
            <div class="settings-button-row">
              <BaseButton size="large" @click="resetShortcutKeyMap">{{ $t('restore_default') }}</BaseButton>
            </div>
          </div>

          <Log v-if="tabIndex === 8" />

          <div v-if="tabIndex === 9" class="settings-panel about-panel">
            <About />
            <div class="build-info">Build {{ gitLastCommitHash }} {{ gitLastCommitTime }}</div>
          </div>
        </section>
      </div>
    </div>
  </BasePage>

  <BackupGateDialog v-model="showBackupGate">
    <template v-slot="{ disabled }">
      <BaseButton size="large" @click="doSaveSbConfig" :disabled="disabled" v-if="pendingNextAction === 'supabase_save'">
        {{ runtimeStore.isError ? $t('retry') : $t('save_config') }}
      </BaseButton>
      <BaseButton size="large" v-else-if="pendingNextAction === 'restore_history'" @click="restoreHistoryData" :disabled="disabled" :loading="restoreLoading">
        {{ $t('restore_history_data') }}
      </BaseButton>
      <UploadButton @change="importData" :disabled="disabled" :loading="importLoading" accept="application/json,.zip,application/zip" v-else>
        {{ $t('import_data_restore') }}
      </UploadButton>
    </template>
  </BackupGateDialog>

  <Dialog v-model="showHistoryDialog" :title="$t('history_data_dialog_title')">
    <div class="history-dialog">
      <div v-if="!historyBackups.length" class="panel-note">{{ $t('no_history_data') }}</div>
      <div v-else class="history-list">
        <p class="panel-note">{{ $t('history_data_desc', { appName: APP_NAME }) }}</p>
        <div v-for="(item, i) in historyBackups" :key="item.key" class="history-row">
          <div class="history-row__meta">
            <div class="history-row__title">{{ $t('index_version_label') }} {{ item.hash }}</div>
            <div class="history-row__time">{{ $t('auto_backup_time') }} {{ formatHistoryTime(item.createdAt) }}</div>
          </div>
          <BaseButton size="small" @click="openHistoryRestoreGate(item)" :disabled="restoreLoading">{{ $t('restore_this_version') }}</BaseButton>
        </div>
      </div>
    </div>
  </Dialog>

  <Dialog v-model="showSbFirstSyncChoiceDialog" :title="$t('remote_data_detected_title')">
    <div class="history-dialog">
      <p class="history-choice-desc">{{ $t('remote_data_detected_desc') }}</p>
      <p class="panel-note">{{ $t('push_local_desc') }}</p>
      <p class="panel-note">{{ $t('pull_remote_desc') }}</p>
      <div class="settings-button-row history-choice-actions">
        <BaseButton size="large" :loading="sbSyncChoiceLoading" @click="onSbFirstSyncChoice('push_local')">{{ $t('push_local') }}</BaseButton>
        <BaseButton size="large" type="primary" :loading="sbSyncChoiceLoading" @click="onSbFirstSyncChoice('pull_remote')">{{ $t('pull_remote') }}</BaseButton>
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.settings-page {
  padding-top: 6px;
  color: var(--ink);
}

.settings-head {
  padding-bottom: 18px;
  border-bottom: 1px solid var(--hairline);
}

.settings-eyebrow {
  display: block;
  margin-bottom: 6px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
}

.settings-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 34px;
  font-weight: 600;
  line-height: 1.25;
}

.settings-layout {
  display: grid;
  grid-template-columns: 196px minmax(0, 1fr);
  gap: 30px;
  align-items: start;
  padding-top: 22px;
}

.settings-tabs {
  position: sticky;
  top: 84px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-right: 14px;
}

.settings-tab {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  box-sizing: border-box;
  width: 100%;
  min-height: 40px;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  svg {
    flex-shrink: 0;
    color: var(--ink-faint);
    transition: color 0.15s ease;
  }

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  &.active {
    background: var(--green-wash);
    color: var(--green);
    font-weight: 600;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--green) 24%, transparent);

    svg {
      color: var(--green);
    }
  }
}

.tab-dot {
  width: 6px;
  height: 6px;
  margin-left: auto;
  border-radius: 50%;
  background: var(--red);
}

.settings-content {
  min-width: 0;
  min-height: 300px;
  max-height: calc(100vh - 220px);
  overflow-y: auto;
  padding: 6px 26px 28px;
  scrollbar-width: thin;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper-raised);
  box-shadow: var(--shadow-sheet);

  :deep(.line) {
    margin: 14px 0;
    border-bottom-color: var(--hairline-soft);
  }

  :deep(.setting-item) {
    margin: 14px 0;
    gap: 4px;
  }

  :deep(.setting-item__label) {
    min-width: 160px;
    max-width: 260px;
    color: var(--ink);
  }

  :deep(.setting-item__title),
  :deep(.setting-item__main-title) {
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.5;
  }

  :deep(.setting-item__desc) {
    color: var(--ink-faint);
    font-size: 12px;
    line-height: 1.65;
  }

  :deep(.form-item) {
    margin-bottom: 12px;
  }

  :deep(.form-item > label) {
    color: var(--ink-soft);
    font-size: 12.5px;
  }
}

.settings-panel {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.settings-section {
  padding: 4px 0 16px;

  & + & {
    padding-top: 18px;
    border-top: 1px solid var(--hairline-soft);
  }
}

.panel-title {
  margin: 6px 0 4px;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.5;
}

.panel-note {
  margin: 4px 0 0;
  color: var(--ink-faint);
  font-size: 12px;
  line-height: 1.65;

  &.is-danger {
    color: var(--red);

    strong {
      font-weight: 600;
    }
  }
}

.settings-button-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

.settings-danger {
  margin-top: 4px;
  padding: 16px !important;
  border: 1px solid color-mix(in srgb, var(--red) 26%, var(--hairline-soft)) !important;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--red-wash) 40%, var(--paper-raised));

  .panel-title {
    color: var(--red);
  }

  :deep(.base-button.info) {
    color: var(--red);
    border-color: color-mix(in srgb, var(--red) 32%, var(--hairline));

    &:hover {
      background: var(--red-wash);
      border-color: var(--red);
      color: var(--red);
    }
  }
}

.sync-deprecated-note {
  margin: 0 0 12px;
  padding: 9px 12px;
  border: 1px solid color-mix(in srgb, var(--amber) 28%, var(--hairline-soft));
  border-radius: var(--radius-md);
  background: var(--amber-wash);
  color: var(--ink-soft);
  font-size: 12.5px;
  line-height: 1.6;
}

.sync-status {
  font-size: 12.5px;
  line-height: 1.6;

  .is-success {
    color: var(--green);
  }

  .is-error {
    color: var(--red);
  }
}

.sync-help-links {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 8px 0 14px;
  color: var(--ink-faint);
  font-size: 12.5px;
  line-height: 1.65;

  a {
    color: var(--green);
    overflow-wrap: anywhere;
  }
}

.sync-form-wrap {
  padding-top: 12px;
  border-top: 1px solid var(--hairline-soft);
}

.sync-disabled-note {
  margin-top: 10px;
  color: var(--red);
  font-size: 12.5px;
}

.shortcuts-panel {
  padding-top: 2px;
}

.shortcut-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 4px 10px;
  border-bottom: 1px solid var(--hairline);
  color: var(--ink-faint);
  font-size: 11px;
  letter-spacing: 0.08em;

  &__label,
  &__value {
    font-weight: 500;
  }
}

.shortcut-list {
  display: flex;
  flex-direction: column;
}

.shortcut-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 46px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--hairline-soft);
}

.shortcut-label {
  color: var(--ink-soft);
  font-size: 13px;
  line-height: 1.5;
}

.shortcut-value {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 150px;
  color: var(--ink-soft);
  font-size: 12.5px;
  cursor: pointer;
  text-align: right;

  kbd {
    display: inline-flex;
    align-items: center;
    min-height: 26px;
    padding: 2px 8px;
    border: 1px solid var(--hairline);
    border-radius: 5px;
    background: var(--paper);
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 11px;
    line-height: 1.4;
  }

  &:hover kbd {
    border-color: var(--green);
    color: var(--green);
  }

  .set-key {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;

    input {
      width: 128px;
      height: 32px;
      padding: 0 8px;
      border: 1px solid var(--green);
      border-radius: 5px;
      outline: none;
      background: var(--paper);
      color: var(--ink);
      font-family: var(--font-mono);
      font-size: 11px;
      box-shadow: 0 0 0 3px var(--focus-ring);
    }
  }
}

.shortcut-capture-hint {
  color: var(--ink-faint);
  font-size: 11px;
}

.shortcut-empty {
  color: var(--ink-faint);
  font-size: 12px;
}

.about-panel {
  align-items: flex-start;
  padding-top: 8px;
}

.build-info {
  margin-top: 18px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.history-dialog {
  box-sizing: border-box;
  width: min(560px, calc(100vw - 76px));
  max-height: 60vh;
  overflow-y: auto;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.history-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid var(--hairline-soft);

  &__title {
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: 11.5px;
    line-height: 1.6;
    overflow-wrap: anywhere;
  }

  &__time {
    color: var(--ink-faint);
    font-size: 11.5px;
    line-height: 1.5;
  }
}

.history-choice-desc {
  margin: 0 0 8px;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 15px;
  line-height: 1.6;
}

.history-choice-actions {
  justify-content: flex-end;
  margin-top: 16px;
}

@media (max-width: 900px) {
  .settings-layout {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    padding-top: 14px;
  }

  .settings-tabs {
    position: static;
    flex-direction: row;
    gap: 4px;
    padding: 0 0 8px;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .settings-tab {
    flex: 0 0 auto;
    width: auto;
    min-height: 44px;
    padding: 8px 12px;
    white-space: nowrap;
  }

  .settings-content {
    max-height: none;
    overflow-y: visible;
    min-height: 0;
    padding: 4px 16px 22px;
  }

  .shortcut-label {
    font-size: 12.5px;
  }

  .shortcut-value {
    min-width: 0;
  }

  .history-dialog {
    width: 100%;
    max-height: 58dvh;
  }

  .history-row {
    align-items: flex-start;
    flex-direction: column;
  }
}

@media (max-width: 720px) {
  .settings-title {
    font-size: 29px;
  }

  .settings-content {
    :deep(.setting-item__main) {
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
    }

    :deep(.setting-item__label) {
      min-width: 0;
      max-width: 100%;
    }

    :deep(.setting-item__control) {
      width: 100%;
      justify-content: flex-start;
    }
  }

  .settings-button-row :deep(.base-button) {
    min-height: 44px;
  }

  .shortcut-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 6px;
  }

  .shortcut-value {
    justify-content: flex-start;
    text-align: left;
  }
}

@media (prefers-reduced-motion: reduce) {
  .settings-tab,
  .settings-tab svg {
    transition-duration: 0.01ms;
  }
}
</style>
