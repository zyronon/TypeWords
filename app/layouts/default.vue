<script setup lang="ts">
import { ToastComponent } from '@/base'
import IeDialog from '@/components/dialog/IeDialog.vue'
import useTheme from '@/core/hooks/theme.ts'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { ShortcutKey } from '@/core/types/enum.ts'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import { useInit } from '@/core/composables/useInit.ts'
import { useI18n } from 'vue-i18n'
import { Supabase } from '@/core/utils/supabase.ts'
import MiniProgram from '@/components/MiniProgram.vue'
import WordCollectPopover from '@/components/word/WordCollectPopover.vue'

const router = useRouter()
const route = useRoute()
const { toggleTheme, setTheme } = useTheme()
const runtimeStore = useRuntimeStore()
const settingStore = useSettingStore()
const init = useInit()
const { locales, setLocale, locale, t } = useI18n()

watch(
  () => settingStore.theme,
  theme => setTheme(theme),
  { immediate: true }
)

watch(
  () => settingStore.load,
  loaded => {
    if (loaded) setTheme(settingStore.theme)
  }
)

const currentPath = computed(() => {
  const path = route.path || '/'
  return path.length > 1 ? path.replace(/\/+$/, '') : path
})

function matchesPrefix(prefix: string) {
  return currentPath.value === prefix || currentPath.value.startsWith(`${prefix}/`)
}

const isWordsActive = computed(
  () =>
    matchesPrefix('/words') ||
    matchesPrefix('/words-test') ||
    matchesPrefix('/practice-words') ||
    matchesPrefix('/dict') ||
    matchesPrefix('/dict-list')
)
const isArticlesActive = computed(
  () =>
    matchesPrefix('/articles') ||
    matchesPrefix('/book') ||
    matchesPrefix('/book-list') ||
    matchesPrefix('/practice-articles') ||
    matchesPrefix('/practice-sentences')
)
const isFeedbackActive = computed(() => matchesPrefix('/feedback'))
const isDocActive = computed(() => matchesPrefix('/doc'))
const isHelpActive = computed(() => matchesPrefix('/help'))
const isSettingActive = computed(() => matchesPrefix('/setting'))

const isPracticeRoute = computed(
  () =>
    matchesPrefix('/practice-words') ||
    matchesPrefix('/practice-articles') ||
    matchesPrefix('/practice-sentences') ||
    matchesPrefix('/words-test')
)

function formatDateLabel(date: Date, code: string) {
  const tagMap: Record<string, string> = { zh: 'zh-CN', tw: 'zh-TW' }
  const tag = tagMap[code] || code || 'en-US'
  try {
    if (code === 'zh' || code === 'tw') {
      const parts = new Intl.DateTimeFormat(tag, {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        weekday: 'short',
      }).formatToParts(date)
      const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? ''
      return `${pick('year')} 年 ${pick('month')} 月 ${pick('day')} 日 · ${pick('weekday')}`
    }
    return new Intl.DateTimeFormat(tag, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long',
    }).format(date)
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

function formatCompactDateLabel(date: Date, code: string) {
  const tagMap: Record<string, string> = { zh: 'zh-CN', tw: 'zh-TW', en: 'en-US' }
  const tag = tagMap[code] || code || 'en-US'
  try {
    if (code === 'zh' || code === 'tw') {
      const parts = new Intl.DateTimeFormat(tag, {
        month: 'numeric',
        day: 'numeric',
        weekday: 'short',
      }).formatToParts(date)
      const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? ''
      return `${pick('month')}月${pick('day')}日 ${pick('weekday')}`
    }
    return new Intl.DateTimeFormat(tag, {
      month: 'short',
      day: 'numeric',
      weekday: 'short',
    }).format(date)
  } catch {
    return `${date.getMonth() + 1}/${date.getDate()}`
  }
}

const dateLabel = computed(() => formatDateLabel(new Date(), locale.value))
const compactDateLabel = computed(() => formatCompactDateLabel(new Date(), locale.value))

const themeShortcut = computed(() => settingStore.shortcutKeyMap?.[ShortcutKey.ToggleTheme] || '')
const themeLabel = computed(() =>
  themeShortcut.value ? `${t('toggle_theme')} (${themeShortcut.value})` : t('toggle_theme')
)

const langOpen = ref(false)
const langRootRef = ref<HTMLElement | null>(null)
const langMenuRef = ref<HTMLElement | null>(null)
const langTriggerRef = ref<HTMLButtonElement | null>(null)

function getLangOptions(): HTMLElement[] {
  return Array.from(langMenuRef.value?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])
}

function focusLangOption(target?: string) {
  const options = getLangOptions()
  if (!options.length) return
  const active = target ? options.find(option => option.dataset.locale === target) : null
  ;(active || options[0]).focus({ preventScroll: true })
}

function closeLangMenu(restoreFocus = false) {
  if (!langOpen.value) return
  langOpen.value = false
  if (restoreFocus) {
    nextTick(() => langTriggerRef.value?.focus({ preventScroll: true }))
  }
}

function openLangMenu(focus = false) {
  langOpen.value = true
  nextTick(() => {
    if (focus) focusLangOption(locale.value)
  })
}

function toggleLangMenu(e?: MouseEvent) {
  if (langOpen.value) {
    closeLangMenu(false)
  } else {
    openLangMenu(e ? e.detail === 0 : false)
  }
}

async function selectLocale(code: string) {
  await setLocale(code)
  closeLangMenu(true)
}

function onLangTriggerKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    openLangMenu(true)
  } else if (e.key === 'Escape') {
    closeLangMenu(false)
  }
}

function onLangMenuKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    closeLangMenu(true)
    return
  }
  if (e.key === 'Tab') {
    closeLangMenu(false)
    return
  }
  const options = getLangOptions()
  if (!options.length) return
  const currentIndex = options.indexOf(document.activeElement as HTMLElement)
  let nextIndex = currentIndex
  if (e.key === 'ArrowDown') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % options.length
  else if (e.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? options.length - 1 : currentIndex - 1
  else if (e.key === 'Home') nextIndex = 0
  else if (e.key === 'End') nextIndex = options.length - 1
  else return
  e.preventDefault()
  options[nextIndex]?.focus({ preventScroll: true })
}

function onDocumentClick(e: MouseEvent) {
  if (!langOpen.value) return
  if (langRootRef.value?.contains(e.target as Node)) return
  closeLangMenu(false)
}

function goSyncSettings() {
  router.push('/setting?index=6')
}

onMounted(() => {
  init()
  document.addEventListener('click', onDocumentClick)
  window.umami?.track('sync', { check: Supabase.check() })
})

onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
})
</script>

<template>
  <div class="layout" :class="{ 'is-practice': isPracticeRoute }">
    <aside class="rail" :aria-label="t('main_navigation')">
      <NuxtLink to="/words" class="stamp" aria-label="TypeWords" title="TypeWords">TW</NuxtLink>

      <nav class="rail-nav" :aria-label="t('main_navigation')">
        <NuxtLink
          to="/words"
          class="rail-item"
          :class="{ active: isWordsActive }"
          :aria-current="isWordsActive ? 'page' : undefined"
        >
          <IconFluentTextUnderlineDouble20Regular aria-hidden="true" />
          <span>{{ $t('words') }}</span>
        </NuxtLink>
        <NuxtLink
          to="/articles"
          class="rail-item"
          :class="{ active: isArticlesActive }"
          :aria-current="isArticlesActive ? 'page' : undefined"
        >
          <IconFluentBookLetter20Regular aria-hidden="true" />
          <span>{{ $t('articles') }}</span>
        </NuxtLink>
        <NuxtLink
          to="/feedback"
          class="rail-item"
          :class="{ active: isFeedbackActive }"
          :aria-current="isFeedbackActive ? 'page' : undefined"
        >
          <IconFluentCommentEdit20Regular aria-hidden="true" />
          <span>{{ $t('feedback') }}</span>
        </NuxtLink>
        <NuxtLink
          to="/doc"
          class="rail-item"
          :class="{ active: isDocActive }"
          :aria-current="isDocActive ? 'page' : undefined"
        >
          <IconFluentDocument20Regular aria-hidden="true" />
          <span>{{ $t('document') }}</span>
        </NuxtLink>
        <NuxtLink
          to="/help"
          class="rail-item"
          :class="{ active: isHelpActive }"
          :aria-current="isHelpActive ? 'page' : undefined"
        >
          <IconFluentQuestionCircle20Regular aria-hidden="true" />
          <span>{{ $t('help') }}</span>
        </NuxtLink>
      </nav>

      <div class="rail-spacer"></div>

      <div class="rail-bottom">
        <button
          type="button"
          class="rail-item rail-action"
          :aria-label="themeLabel"
          :title="themeLabel"
          @click="toggleTheme"
        >
          <IconFluentWeatherMoon20Regular class="theme-icon theme-icon--moon" aria-hidden="true" />
          <IconFluentWeatherSunny20Regular class="theme-icon theme-icon--sun" aria-hidden="true" />
          <span>{{ $t('theme') }}</span>
        </button>
        <div class="rail-rule" aria-hidden="true"></div>
        <NuxtLink
          to="/setting"
          class="rail-item"
          :class="{ active: isSettingActive }"
          :aria-current="isSettingActive ? 'page' : undefined"
        >
          <IconFluentSettings20Regular aria-hidden="true" />
          <span>{{ $t('setting') }}</span>
          <template v-if="runtimeStore.isError">
            <span class="error-dot" aria-hidden="true"></span>
            <span class="sr-only">{{ $t('sync_failed_toast') }}</span>
          </template>
        </NuxtLink>
      </div>
    </aside>

    <div class="main-content">
      <header class="topbar" v-if="!isPracticeRoute">
        <div class="topbar-inner">
          <span class="top-date top-date--full">{{ dateLabel }}</span>
          <span class="top-date top-date--compact">{{ compactDateLabel }}</span>
          <div class="top-actions">
            <div ref="langRootRef" class="lang-menu">
              <button
                ref="langTriggerRef"
                type="button"
                class="top-action"
                :aria-label="t('language')"
                :title="t('language')"
                aria-haspopup="menu"
                :aria-expanded="langOpen"
                @click="toggleLangMenu"
                @keydown="onLangTriggerKeydown"
              >
                <IconFluentGlobe20Regular aria-hidden="true" />
              </button>
              <Transition name="menu-pop">
                <div
                  v-if="langOpen"
                  ref="langMenuRef"
                  class="lang-popover"
                  role="menu"
                  :aria-label="t('language')"
                  @keydown="onLangMenuKeydown"
                >
                  <button
                    v-for="item in locales"
                    :key="item.code"
                    type="button"
                    role="menuitemradio"
                    :aria-checked="item.code === locale"
                    :data-locale="item.code"
                    class="lang-option"
                    :class="{ 'is-active': item.code === locale }"
                    @click="selectLocale(item.code)"
                  >
                    <span class="lang-option__name">{{ item.name }}</span>
                    <IconFluentCheckmark16Regular
                      v-if="item.code === locale"
                      class="lang-option__check"
                      width="14"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </Transition>
            </div>

            <MiniProgram v-if="settingStore.load && !settingStore.first" />
          </div>
        </div>
      </header>

      <div
        v-if="runtimeStore.isError"
        class="sync-error-wrap"
        role="button"
        tabindex="0"
        :aria-label="t('sync_failed_toast')"
        @click="goSyncSettings"
        @keydown.enter.prevent="goSyncSettings"
        @keydown.space.prevent="goSyncSettings"
      >
        <ToastComponent
          type="error"
          :duration="0"
          :shadow="true"
          :showClose="false"
          :message="$t('sync_failed_toast')"
        />
      </div>

      <router-view></router-view>
    </div>

    <IeDialog />
    <WordCollectPopover />
  </div>
</template>

<style scoped lang="scss">
.layout {
  display: grid;
  grid-template-columns: var(--aside-width) minmax(0, 1fr);
  width: 100%;
  min-height: 100vh;
  background: var(--paper);
  color: var(--ink);
}

.main-content {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 100vh;
  overflow-x: clip;
}

/* ───────── Book-margin rail ───────── */
.rail {
  position: sticky;
  top: 0;
  align-self: start;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  height: 100vh;
  padding: 22px 0 18px;
  background: var(--rail);
  border-right: 1px solid var(--hairline);
  transition:
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.stamp {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  margin-bottom: 26px;
  border: 1px solid var(--ink);
  border-radius: 3px;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 15px;
  line-height: 1;
  letter-spacing: -0.02em;
  user-select: none;
  transition:
    background-color 0.18s ease,
    color 0.18s ease;

  &:hover {
    background: var(--paper-raised);
    color: var(--green);
  }
}

.rail-nav {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
}

.rail-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  box-sizing: border-box;
  width: 56px;
  padding: 8px 0 7px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 10px;
  line-height: 1.3;
  letter-spacing: 0.04em;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    color 0.18s ease;

  :deep(svg) {
    width: 19px;
    height: 19px;
    color: currentColor;
  }

  &:hover {
    color: var(--ink);
    background: var(--paper-sunken);
  }

  &.active {
    color: var(--green);
    background: var(--paper-raised);
    box-shadow: inset 0 0 0 1px var(--hairline-soft);

    &::before {
      content: '';
      position: absolute;
      left: -10px;
      top: 10px;
      bottom: 10px;
      width: 2px;
      border-radius: 0 2px 2px 0;
      background: var(--green);
    }
  }

  .error-dot {
    position: absolute;
    top: 8px;
    right: 12px;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--red);
    box-shadow: 0 0 0 2px var(--rail);
  }
}

.rail-spacer {
  flex: 1;
}

.rail-bottom {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
}

.rail-rule {
  width: 32px;
  height: 1px;
  margin: 6px 0 8px;
  background: var(--hairline);
}

.theme-icon--sun {
  display: none;
}

:global(html.dark) .theme-icon--moon {
  display: none;
}

:global(html.dark) .theme-icon--sun {
  display: block;
}

/* ───────── Topbar ───────── */
.topbar {
  flex-shrink: 0;
  height: 64px;
  border-bottom: 1px solid var(--hairline-soft);
}

.topbar-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-sizing: border-box;
  width: 100%;
  max-width: 1080px;
  height: 100%;
  margin: 0 auto;
  padding: 0 56px;
}

.top-date {
  color: var(--ink-faint);
  font-size: 12px;
  letter-spacing: 0.04em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top-date--compact {
  display: none;
}

.top-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.top-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    color 0.18s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  :deep(svg) {
    width: 18px;
    height: 18px;
  }
}

.lang-menu {
  position: relative;
}

.lang-popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 300;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 2px;
  box-sizing: border-box;
  width: 252px;
  max-width: calc(100vw - 24px);
  max-height: min(420px, calc(100vh - 90px));
  padding: 6px;
  overflow-y: auto;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
}

.lang-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 32px;
  padding: 6px 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  &.is-active {
    background: var(--green-wash);
    color: var(--green);
    font-weight: 500;
  }

  &__name {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__check {
    flex-shrink: 0;
  }
}

.menu-pop-enter-active,
.menu-pop-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.menu-pop-enter-from,
.menu-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

.sync-error-wrap {
  position: relative;
  z-index: 50;
  display: flex;
  justify-content: center;
  padding: 10px 16px 0;
  cursor: pointer;
}

@media (max-width: 1080px) {
  .topbar-inner {
    padding: 0 32px;
  }
}

@media (max-width: 768px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .main-content {
    min-height: calc(100vh - 58px);
  }

  .rail {
    position: sticky;
    top: 0;
    flex-direction: row;
    align-items: center;
    gap: 4px;
    width: 100%;
    height: 58px;
    padding: 0 8px;
    overflow: hidden;
    border-right: 0;
    border-bottom: 1px solid var(--hairline);
  }

  .stamp {
    width: 34px;
    height: 34px;
    margin: 0 4px 0 0;
    font-size: 14px;
  }

  .rail-nav {
    flex: 1;
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 0;
    width: auto;
    min-width: 0;
    height: 100%;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .rail-item {
    flex-shrink: 0;
    flex-direction: column;
    gap: 2px;
    width: auto;
    min-width: 46px;
    height: 46px;
    padding: 0 7px;
    border-radius: 7px;
    font-size: 9.5px;

    :deep(svg) {
      width: 18px;
      height: 18px;
    }

    &.active {
      box-shadow: none;

      &::before {
        display: none;
      }
    }

    .error-dot {
      top: 5px;
      right: 6px;
    }
  }

  .rail-spacer {
    display: none;
  }

  .rail-bottom {
    flex-direction: row;
    align-items: center;
    gap: 0;
    width: auto;
    height: 100%;
    flex-shrink: 0;
  }

  .rail-rule {
    display: none;
  }
}

@media (max-width: 720px) {
  .topbar {
    height: 52px;
  }

  .topbar-inner {
    gap: 10px;
    padding: 0 18px;
  }

  .top-date--full {
    display: none;
  }

  .top-date--compact {
    display: block;
    flex: 1;
    min-width: 0;
    font-size: 11.5px;
    line-height: 1.4;
    letter-spacing: 0.03em;
  }

  .top-actions {
    margin-left: auto;
  }

  .top-action {
    width: 44px;
    height: 44px;
  }

  .topbar :deep(.icon-wrapper) {
    width: 44px;
    height: 44px;
  }
}
</style>
