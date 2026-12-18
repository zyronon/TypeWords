<script setup lang="ts">
import { APP_NAME, GITHUB, Origin } from '@/core/config/env.ts'
import { computed, ref } from 'vue'
import { useSettingStore } from '@/core/stores/setting.ts'
import useTheme from '@/core/hooks/theme.ts'
import { usePlayBeep, usePlayCorrect, usePlayKeyboardAudio } from '@/core/hooks/sound.ts'

definePageMeta({ layout: 'empty' })

const { t, locale, locales, setLocale } = useI18n()
const settingStore = useSettingStore()
const { toggleTheme, getTheme } = useTheme()

const isDark = computed(() => {
  void settingStore.theme
  return getTheme() === 'dark'
})

let mobileMenuOpen = $ref(false)
let langOpen = $ref(false)

function closeMenus() {
  mobileMenuOpen = false
  langOpen = false
}

async function changeLocale(code: string) {
  await setLocale(code as any)
  closeMenus()
}

const heroTitleParts = computed(() => {
  const tagline = t('hero_tagline')
  const match = tagline.match(/([，,])/)
  if (!match || match.index === undefined) return [tagline]
  const idx = match.index
  const separator = tagline[idx]
  const first = tagline.slice(0, idx + 1) + (separator === ',' ? ' ' : '')
  const second = tagline.slice(idx + 1).trim()
  return second ? [first, second] : [tagline]
})

const demoWords = $computed(() => [
  {
    word: 'persevere',
    phonetic: '/ˌpɜːrsɪˈvɪər/',
    trans: t('demo_word_persevere_trans'),
    examples: [
      { en: 'You must persevere if you want to succeed.', zh: t('demo_word_persevere_ex1') },
      { en: 'She persevered through years of hardship.', zh: t('demo_word_persevere_ex2') },
    ],
  },
  {
    word: 'eloquent',
    phonetic: '/ˈeləkwənt/',
    trans: t('demo_word_eloquent_trans'),
    examples: [
      { en: 'He gave an eloquent speech at the ceremony.', zh: t('demo_word_eloquent_ex1') },
      { en: 'Her eloquent writing moved the audience deeply.', zh: t('demo_word_eloquent_ex2') },
    ],
  },
  {
    word: 'diligent',
    phonetic: '/ˈdɪlɪdʒənt/',
    trans: t('demo_word_diligent_trans'),
    examples: [
      { en: 'A diligent student always finishes homework on time.', zh: t('demo_word_diligent_ex1') },
      { en: 'He was diligent in his research and rarely took breaks.', zh: t('demo_word_diligent_ex2') },
    ],
  },
  {
    word: 'profound',
    phonetic: '/prəˈfaʊnd/',
    trans: t('demo_word_profound_trans'),
    examples: [
      { en: 'Reading widely has a profound effect on vocabulary.', zh: t('demo_word_profound_ex1') },
      { en: 'The discovery had a profound impact on modern science.', zh: t('demo_word_profound_ex2') },
    ],
  },
])

let demoIdx = $ref(0)
let demoInput = $ref('')
let demoWrong = $ref('')
let demoDone = $ref(false)
let demoShake = $ref(false)
let demoFocused = $ref(false)
const demoCardRef = $ref<HTMLElement | null>(null)

const demoWord = $computed(() => demoWords[demoIdx])
const demoRemain = $computed(() => demoWord.word.slice(demoInput.length + demoWrong.length))

function demoNextWord() {
  demoDone = false
  demoInput = ''
  demoWrong = ''
  demoIdx = (demoIdx + 1) % demoWords.length
}

const playDemoKeyboard = usePlayKeyboardAudio()
const playDemoBeep = usePlayBeep()
const playDemoCorrect = usePlayCorrect()

function onDemoKey(e: KeyboardEvent) {
  if (demoDone) {
    if (e.code === 'Space') {
      e.preventDefault()
      demoNextWord()
    }
    return
  }
  if (e.key.length !== 1) return
  e.preventDefault()
  const target = demoWord.word
  const pos = demoInput.length
  if (demoWrong) return
  if (e.key.toLowerCase() === target[pos].toLowerCase()) {
    demoInput += e.key
    demoWrong = ''
    playDemoKeyboard()
    if (demoInput.length === target.length) {
      demoDone = true
      playDemoCorrect()
    }
  } else {
    demoWrong = e.key
    demoShake = true
    playDemoBeep()
    setTimeout(() => {
      demoWrong = ''
      demoShake = false
    }, 320)
  }
}

function onDemoBackspace(e: KeyboardEvent) {
  if (e.code === 'Backspace') {
    e.preventDefault()
    if (demoWrong) {
      demoWrong = ''
      return
    }
    demoInput = demoInput.slice(0, -1)
  }
}

function focusDemoCard() {
  demoCardRef?.focus()
}

useSeoMeta({
  title: () => 'TypeWords',
  ogUrl: 'https://typewords.cc/',
})
</script>

<template>
  <div class="landing" id="wrapper">
    <header class="site-header">
      <div class="site-header__inner">
        <NuxtLink to="/" class="brand" aria-label="TypeWords home" @click="closeMenus">
          <span class="brand__stamp" aria-hidden="true">TW</span>
          <span class="brand__name">{{ APP_NAME }}</span>
        </NuxtLink>

        <nav class="site-nav" aria-label="Primary">
          <NuxtLink to="/words" class="site-nav__link">{{ $t('nav_words') }}</NuxtLink>
          <NuxtLink to="/articles" class="site-nav__link">{{ $t('nav_articles') }}</NuxtLink>
          <NuxtLink to="/doc" class="site-nav__link">{{ $t('nav_resources') }}</NuxtLink>
          <NuxtLink to="/help" class="site-nav__link">{{ $t('nav_help') }}</NuxtLink>
        </nav>

        <div class="site-actions">
          <a class="icon-action" :href="GITHUB" target="_blank" rel="noreferrer" :aria-label="$t('github_project')">
            <IconSimpleIconsGithub width="18" aria-hidden="true" />
          </a>
          <button type="button" class="icon-action" :aria-label="$t('toggle_theme')" :title="$t('toggle_theme')" @click="toggleTheme">
            <IconFluentWeatherSunny20Regular v-if="isDark" width="18" aria-hidden="true" />
            <IconFluentWeatherMoon20Regular v-else width="18" aria-hidden="true" />
          </button>
          <div class="lang-menu">
            <button
              type="button"
              class="icon-action"
              :aria-label="$t('language')"
              :title="$t('language')"
              :aria-expanded="langOpen"
              @click="langOpen = !langOpen"
            >
              <IconFluentGlobe20Regular width="18" aria-hidden="true" />
            </button>
            <div v-if="langOpen" class="lang-pop" role="menu">
              <button
                v-for="item in locales"
                :key="item.code"
                type="button"
                role="menuitemradio"
                class="lang-option"
                :class="{ 'is-active': item.code === locale }"
                :aria-checked="item.code === locale"
                @click="changeLocale(item.code)"
              >
                {{ item.name }}
              </button>
            </div>
          </div>
          <button
            type="button"
            class="icon-action menu-trigger"
            :aria-label="$t('menu')"
            :aria-expanded="mobileMenuOpen"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <span class="menu-lines" aria-hidden="true"><i></i><i></i><i></i></span>
          </button>
        </div>
      </div>

      <div v-if="mobileMenuOpen" class="mobile-menu">
        <NuxtLink to="/words" class="mobile-menu__link" @click="closeMenus">{{ $t('nav_words') }}</NuxtLink>
        <NuxtLink to="/articles" class="mobile-menu__link" @click="closeMenus">{{ $t('nav_articles') }}</NuxtLink>
        <NuxtLink to="/doc" class="mobile-menu__link" @click="closeMenus">{{ $t('nav_resources') }}</NuxtLink>
        <NuxtLink to="/help" class="mobile-menu__link" @click="closeMenus">{{ $t('nav_help') }}</NuxtLink>
        <a :href="GITHUB" class="mobile-menu__link" target="_blank" rel="noreferrer" @click="closeMenus">
          {{ $t('github_project') }}
        </a>
      </div>
    </header>

    <main>
      <section class="hero">
        <div class="hero__copy">
          <span class="eyebrow">TYPEWORDS</span>
          <h1 class="hero__title">
            <span v-for="(part, i) in heroTitleParts" :key="i" class="hero__title-phrase">{{ part }}</span>
          </h1>
          <p class="hero__desc">{{ $t('hero_desc') }}</p>

          <ul class="feature-list">
            <li>{{ $t('landing_feature_typing') }}</li>
            <li>{{ $t('landing_feature_fsrs') }}</li>
            <li>{{ $t('landing_feature_free') }}</li>
          </ul>

          <div class="hero__actions">
            <button type="button" class="cta cta--primary" @click="navigateTo('/words')">
              <span>{{ $t('hero_cta_start') }}</span>
              <IconFluentArrowRight16Regular width="17" aria-hidden="true" />
            </button>
            <a class="cta cta--ghost" :href="GITHUB" target="_blank" rel="noreferrer">{{ $t('hero_cta_github') }}</a>
          </div>

          <a :href="Origin" target="_blank" rel="noreferrer" class="origin-link">{{ Origin }}</a>
        </div>

        <div class="hero__demo">
          <div class="demo-head">
            <span class="demo-head__label">{{ $t('landing_demo_title') }}</span>
            <span class="demo-head__status" :class="{ 'is-active': demoFocused }">
              {{ demoFocused ? $t('demo_typing_status') : $t('demo_click_to_activate') }}
            </span>
          </div>

          <div
            ref="demoCardRef"
            class="demo-card"
            :class="{ 'is-focused': demoFocused, 'is-shaking': demoShake }"
            tabindex="0"
            role="application"
            :aria-label="$t('demo_click_guide')"
            @focus="demoFocused = true"
            @blur="demoFocused = false"
            @keydown="onDemoKey"
            @keydown.backspace="onDemoBackspace"
            @click="focusDemoCard"
          >
            <div class="demo-phonetic">{{ demoWord.phonetic }}</div>
            <div class="demo-word" aria-live="polite">
              <span class="is-input">{{ demoInput }}</span>
              <span class="is-wrong">{{ demoWrong }}</span>
              <span class="is-remain">{{ demoRemain }}</span>
            </div>
            <div class="demo-trans">{{ demoWord.trans }}</div>

            <div class="demo-examples">
              <div class="demo-examples__label">{{ $t('demo_example_label') }}</div>
              <div v-for="(ex, ei) in demoWord.examples" :key="ei" class="demo-example">
                <div class="demo-example__en"><i>{{ ei + 1 }}.</i>{{ ex.en }}</div>
                <div class="demo-example__zh">{{ ex.zh }}</div>
              </div>
            </div>

            <div class="demo-foot">
              <template v-if="demoDone">
                <span class="demo-done">{{ $t('demo_done') }}</span>
                <span class="demo-hint">{{ $t('demo_press_space_next') }}</span>
              </template>
              <template v-else-if="demoFocused">
                <span class="demo-hint">{{ $t('demo_typing_hint') }}</span>
              </template>
              <template v-else>
                <span class="demo-hint">{{ $t('demo_click_guide') }}</span>
              </template>
            </div>

            <div class="demo-dots" aria-hidden="true">
              <span v-for="(_, i) in demoWords" :key="i" :class="{ 'is-on': i === demoIdx }"></span>
            </div>
          </div>

          <div class="qr-card">
            <NuxtImg src="/imgs/mini.png" :alt="$t('mini_program')" class="qr-card__img" />
            <div class="qr-card__body">
              <div class="qr-card__title">{{ $t('mini_program') }}</div>
              <div class="qr-card__desc">{{ $t('mini_program_desc') }}</div>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="site-footer">
      <div class="site-footer__inner">
        <div class="site-footer__brand">
          <span class="brand__stamp brand__stamp--small" aria-hidden="true">TW</span>
          <span>{{ $t('footer_tagline') }}</span>
        </div>
        <nav class="site-footer__links" aria-label="Footer">
          <NuxtLink to="/doc">{{ $t('footer_resources') }}</NuxtLink>
          <NuxtLink to="/help">{{ $t('footer_help') }}</NuxtLink>
          <NuxtLink to="/about">{{ $t('footer_about') }}</NuxtLink>
          <a :href="GITHUB" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
      </div>
    </footer>
  </div>
</template>

<style scoped lang="scss">
.landing {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--paper);
  color: var(--ink);
  overflow-x: clip;
}

.site-header {
  position: sticky;
  top: 0;
  z-index: 50;
  background: color-mix(in srgb, var(--paper) 92%, transparent);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--hairline);
}

.site-header__inner {
  display: flex;
  align-items: center;
  gap: 24px;
  box-sizing: border-box;
  width: min(1200px, 100%);
  min-height: 64px;
  margin: 0 auto;
  padding: 0 24px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--ink);
  text-decoration: none;
  flex-shrink: 0;

  &__stamp {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 1px solid var(--ink);
    border-radius: 3px;
    font-family: var(--font-en);
    font-size: 13px;
    line-height: 1;
    letter-spacing: -0.02em;

    &--small {
      width: 26px;
      height: 26px;
      font-size: 11px;
      border-color: var(--ink-faint);
      color: var(--ink-faint);
    }
  }

  &__name {
    font-family: var(--font-serif);
    font-size: 18px;
    font-weight: 600;
    letter-spacing: 0.02em;
  }
}

.site-nav {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-left: 12px;

  &__link {
    display: inline-flex;
    align-items: center;
    min-height: 36px;
    color: var(--ink-soft);
    font-size: 13px;
    line-height: 1.4;
    text-decoration: none;
    transition: color 0.15s ease;

    &:hover,
    &.router-link-active {
      color: var(--green);
    }
  }
}

.site-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
}

.icon-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-soft);
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }
}

.lang-menu {
  position: relative;
}

.lang-pop {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 132px;
  padding: 6px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
}

.lang-option {
  min-height: 34px;
  padding: 6px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--ink-soft);
  font-size: 13px;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: var(--paper-sunken);
    color: var(--ink);
  }

  &.is-active {
    background: var(--green-wash);
    color: var(--green);
    font-weight: 600;
  }
}

.menu-trigger {
  display: none;
}

.menu-lines {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 16px;

  i {
    display: block;
    height: 1.5px;
    border-radius: 1px;
    background: currentColor;
  }
}

.mobile-menu {
  display: none;
  flex-direction: column;
  padding: 8px 16px 14px;
  border-top: 1px solid var(--hairline-soft);
  background: var(--paper-raised);

  &__link {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding: 0 8px;
    color: var(--ink-soft);
    font-size: 14px;
    text-decoration: none;
    border-bottom: 1px solid var(--hairline-soft);

    &:last-child {
      border-bottom: 0;
    }

    &:hover {
      color: var(--green);
    }
  }
}

.hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 460px);
  align-items: center;
  gap: clamp(36px, 6vw, 84px);
  box-sizing: border-box;
  width: min(1200px, 100%);
  margin: 0 auto;
  padding: clamp(44px, 7vw, 92px) 24px 72px;
  flex: 1;
}

.hero__copy {
  min-width: 0;
}

.eyebrow {
  display: inline-block;
  margin-bottom: 18px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  letter-spacing: 0.18em;
}

.hero__title {
  margin: 0;
  max-width: 620px;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: clamp(34px, 3.35vw, 48px);
  font-weight: 600;
  line-height: 1.22;
  letter-spacing: 0.01em;
  text-wrap: balance;
}

.hero__title-phrase {
  display: inline;
}

.hero__desc {
  margin: 20px 0 0;
  max-width: 540px;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 16px;
  line-height: 1.85;
}

.feature-list {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 8px 22px;
  margin: 24px 0 0;
  padding: 0;
  color: var(--ink-faint);
  font-size: 12.5px;
  line-height: 1.5;

  li {
    display: inline-flex;
    align-items: center;
    gap: 7px;

    &::before {
      content: '';
      width: 4px;
      height: 4px;
      border-radius: 50%;
      background: var(--green-muted);
    }
  }
}

.hero__actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 30px;
}

.cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: 46px;
  padding: 0 22px;
  border-radius: var(--radius-md);
  font-family: var(--font-ui);
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  text-decoration: none;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    transform 0.16s ease;

  &--primary {
    border: 1px solid var(--green);
    background: var(--green);
    color: var(--on-green);

    &:hover {
      background: var(--green-deep);
      border-color: var(--green-deep);
    }
  }

  &--ghost {
    border: 1px solid var(--hairline);
    background: transparent;
    color: var(--ink);

    &:hover {
      border-color: var(--green);
      color: var(--green);
      background: var(--paper-raised);
    }
  }
}

.origin-link {
  display: inline-block;
  margin-top: 18px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.5;
  text-decoration: none;

  &:hover {
    color: var(--green);
  }
}

.hero__demo {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.demo-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  color: var(--ink-faint);
  font-size: 11px;
  letter-spacing: 0.08em;

  &__status {
    font-family: var(--font-mono);
    font-size: 10px;
    letter-spacing: 0.02em;

    &.is-active {
      color: var(--green);
    }
  }
}

.demo-card {
  position: relative;
  box-sizing: border-box;
  padding: 20px 24px 16px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-sheet);
  cursor: text;
  outline: none;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease;

  &:focus-visible,
  &.is-focused {
    border-color: color-mix(in srgb, var(--green) 55%, var(--hairline));
    box-shadow:
      0 0 0 3px var(--focus-ring),
      var(--shadow-sheet);
  }

  &.is-shaking {
    animation: demo-shake 0.32s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
  }
}

.demo-phonetic {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

.demo-word {
  margin: 6px 0 4px;
  font-family: var(--font-en);
  font-size: clamp(40px, 5vw, 52px);
  font-weight: 500;
  line-height: 1.15;
  letter-spacing: 0.02em;
  text-align: center;
  min-height: 60px;

  .is-input {
    color: var(--green);
  }

  .is-wrong {
    color: var(--red);
  }

  .is-remain {
    color: var(--ink);
  }
}

.demo-trans {
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.6;
  text-align: center;
}

.demo-examples {
  margin-top: 16px;
  padding-top: 14px;
  border-top: 1px solid var(--hairline-soft);

  &__label {
    margin-bottom: 8px;
    color: var(--ink-faint);
    font-size: 10px;
    font-weight: 500;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
}

.demo-example {
  & + & {
    margin-top: 8px;
  }

  &__en {
    color: var(--ink-soft);
    font-family: var(--font-en);
    font-size: 14px;
    font-style: italic;
    line-height: 1.55;

    i {
      margin-right: 5px;
      color: var(--green);
      font-style: normal;
      font-family: var(--font-mono);
      font-size: 11px;
    }
  }

  &__zh {
    margin-top: 1px;
    padding-left: 17px;
    color: var(--ink-faint);
    font-family: var(--font-serif);
    font-size: 12.5px;
    line-height: 1.6;
  }
}

.demo-foot {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-height: 34px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--hairline-soft);
  font-size: 12px;
  line-height: 1.5;
  color: var(--ink-faint);
  text-align: center;
}

.demo-done {
  color: var(--green);
  font-weight: 500;
}

.demo-hint {
  color: var(--ink-faint);
}

.demo-dots {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin-top: 2px;

  span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--hairline);

    &.is-on {
      background: var(--green);
    }
  }
}

.qr-card {
  display: flex;
  align-items: center;
  gap: 12px;
  box-sizing: border-box;
  padding: 10px 14px;
  background: var(--paper);
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-lg);

  &__img {
    width: 56px;
    height: 56px;
    padding: 4px;
    box-sizing: border-box;
    border: 1px solid var(--hairline-soft);
    border-radius: var(--radius-md);
    background: var(--paper-raised);
  }

  &__body {
    min-width: 0;
  }

  &__title {
    color: var(--ink-soft);
    font-family: var(--font-serif);
    font-size: 14px;
    font-weight: 600;
    line-height: 1.4;
  }

  &__desc {
    margin-top: 1px;
    color: var(--ink-faint);
    font-size: 11.5px;
    line-height: 1.5;
  }
}

.site-footer {
  border-top: 1px solid var(--hairline);
  background: var(--paper);

  &__inner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px 24px;
    box-sizing: border-box;
    width: min(1200px, 100%);
    margin: 0 auto;
    padding: 20px 24px 26px;
  }

  &__brand {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--ink-faint);
    font-family: var(--font-serif);
    font-size: 12.5px;
    line-height: 1.5;
  }

  &__links {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 20px;

    a {
      display: inline-flex;
      align-items: center;
      min-height: 28px;
      color: var(--ink-faint);
      font-size: 12px;
      text-decoration: none;

      &:hover {
        color: var(--green);
      }
    }
  }
}

@keyframes demo-shake {
  20%,
  60% {
    transform: translateX(-2.5px);
  }
  40%,
  80% {
    transform: translateX(2.5px);
  }
}

@media (max-width: 900px) {
  .site-nav {
    display: none;
  }

  .menu-trigger {
    display: inline-flex;
  }

  .mobile-menu {
    display: flex;
  }

  .hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
    padding: 32px 18px 44px;
  }

  .hero__title {
    font-size: clamp(34px, 6vw, 44px);
    line-height: 1.28;
  }

  .hero__title-phrase {
    display: block;
  }

  .hero__copy {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }

  .hero__actions {
    width: 100%;
    margin-top: 24px;

    .cta {
      min-height: 48px;
    }

    .cta--primary {
      flex: 1 1 100%;
    }

    .cta--ghost {
      flex: 1 1 auto;
    }
  }

  .demo-card {
    padding: 18px 16px 14px;
  }

  .demo-word {
    font-size: 40px;
  }

  .site-footer__inner {
    padding: 18px 18px 24px;
  }
}

@media (max-width: 420px) {
  .hero__title {
    font-size: 36px;
  }

  .site-header__inner {
    padding: 0 14px;
    gap: 10px;
  }

  .brand__name {
    font-size: 16px;
  }

  .icon-action {
    width: 40px;
    height: 40px;
  }

  .site-footer__brand {
    font-size: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .demo-card.is-shaking {
    animation: none;
  }

  .cta,
  .icon-action,
  .site-nav__link {
    transition-duration: 0.01ms;
  }
}
</style>
