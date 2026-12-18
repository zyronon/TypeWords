<script setup lang="ts">
import { APP_NAME, GITHUB } from '@/core/config/env.ts'
import ChannelIcons from '@/components/channel-icons/ChannelIcons.vue'
import WeChat from '@/components/channel-icons/WeChat.vue'
</script>

<template>
  <div class="about-page">
    <header class="about-head">
      <span class="about-eyebrow">{{ APP_NAME }}</span>
      <h1 class="about-title">{{ $t('about_page_title') }}</h1>
      <p class="about-intro">{{ $t('about_page_desc') }}</p>
    </header>

    <section class="about-section">
      <h2 class="about-section__title">{{ $t('about') }}</h2>
      <p class="about-copy">{{ $t('about_thanks') }}</p>
      <a :href="GITHUB" target="_blank" rel="noreferrer" class="about-github">{{ GITHUB }}</a>
    </section>

    <section class="about-section">
      <h2 class="about-section__title">{{ $t('footer_col_support') }}</h2>
      <div class="about-row">
        <span class="about-row__label">{{ $t('about_wechat_feedback') }}</span>
        <WeChat />
      </div>
      <div class="about-row">
        <span class="about-row__label">{{ $t('about_ticket_feedback') }}</span>
        <a href="https://v.wjx.cn/vm/ev0W7fv.aspx#" target="_blank" rel="noreferrer">https://v.wjx.cn/vm/ev0W7fv.aspx#</a>
      </div>
      <div class="about-row">
        <span class="about-row__label">{{ $t('faq') }}</span>
        <NuxtLink to="/help">{{ $t('footer_help') }}</NuxtLink>
      </div>
      <div class="about-row">
        <span class="about-row__label">{{ $t('footer_feedback') }}</span>
        <NuxtLink to="/feedback">{{ $t('footer_feedback') }}</NuxtLink>
      </div>
    </section>

    <section class="about-section">
      <h2 class="about-section__title">{{ $t('about_other_channels') }}</h2>
      <ChannelIcons type="horizontal" monochrome :share="false" :wechat="false" :github="false" />
    </section>
  </div>
</template>

<style scoped lang="scss">
.about-page {
  width: 100%;
  max-width: 780px;
  margin: 0 auto;
  color: var(--ink);
}

.about-head {
  padding-bottom: 20px;
  border-bottom: 1px solid var(--hairline);
}

.about-eyebrow {
  display: block;
  margin-bottom: 8px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
}

.about-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 34px;
  font-weight: 600;
  line-height: 1.3;
}

.about-intro {
  margin: 10px 0 0;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 15px;
  line-height: 1.75;
}

.about-section {
  padding: 22px 0;
  border-bottom: 1px solid var(--hairline-soft);

  &:last-child {
    border-bottom: 0;
  }

  &__title {
    margin: 0 0 10px;
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 17px;
    font-weight: 600;
    line-height: 1.5;
  }
}

.about-copy {
  margin: 0;
  max-width: 640px;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 14px;
  line-height: 1.8;
}

.about-github {
  display: inline-block;
  margin-top: 10px;
  color: var(--green);
  font-family: var(--font-mono);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.about-section :deep(.channel-icons) {
  justify-content: flex-start;
}

.about-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  min-height: 44px;
  border-bottom: 1px solid var(--hairline-soft);
  font-size: 13px;
  line-height: 1.6;

  &:last-child {
    border-bottom: 0;
  }

  &__label {
    flex: 0 0 132px;
    color: var(--ink-faint);
    font-size: 12px;
  }

  a {
    color: var(--green);
    overflow-wrap: anywhere;
  }
}

@media (max-width: 720px) {
  .about-title {
    font-size: 29px;
  }

  .about-row {
    align-items: flex-start;
    flex-direction: column;
    padding: 10px 0;

    &__label {
      flex-basis: auto;
    }
  }
}
</style>
