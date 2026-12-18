<script setup lang="ts">
import { BasePage, Collapse } from '@/base'
import WeChat from '@/components/channel-icons/WeChat.vue'
import { APP_NAME, GITHUB, Origin } from '@/core/config/env.ts'
import ConflictNoticeText from '@/components/dialog/ConflictNoticeText.vue'

let title = APP_NAME + ' ' + useI18n().t('faq')
let route = useRoute()
useSeoMeta({
  title: title,
  description: title,
  ogTitle: title,
  ogDescription: title,
  ogUrl: Origin + route.fullPath,
  twitterTitle: title,
  twitterDescription: title,
})
</script>

<template>
  <BasePage>
    <div class="help-page">
      <header class="help-head">
        <span class="help-eyebrow">{{ APP_NAME }}</span>
        <h1 class="help-title">{{ $t('faq') }}</h1>
        <p class="help-intro">{{ $t('faq_intro') }}</p>
      </header>

      <section class="faq-list" aria-label="FAQ">
        <Collapse
          :q="$t('help_q_data_loss')"
          :a="[
            '360的垃圾清理功能，清垃圾的时候会自动清理浏览器数据，网站的数据也会被清除，其他软件的同类功能也可能导致数据被清掉',
            'C盘如果被占满了，是无法保存数据的',
            '无痕模式无法保存数据，关闭浏览器之后数据就没了',
            '开启了“自动清除历史记录”选项也无法保存数据，关闭浏览器之后数据就没了',
          ]"
        />
        <Collapse :q="$t('qa2_a')">
          <ConflictNoticeText type="keyboard" />
        </Collapse>
        <Collapse :q="$t('help_q_delete_back')">
          <ConflictNoticeText type="del" />
        </Collapse>
        <Collapse :q="$t('qa10_a')" :a="[$t('qa10_q1'), $t('qa10_q2')]" />
        <Collapse :q="$t('qa11_a')" :a="$t('qa11_q')" />
        <Collapse :q="$t('qa3_a')" :a="[$t('qa3_q1'), $t('qa3_q2'), $t('qa3_q3')]" />
        <Collapse :q="$t('qa1_a')" :a="[$t('qa1_q1'), $t('qa1_q2')]" />
        <Collapse :q="$t('qa4_a')" :a="[$t('qa4_q1'), $t('qa4_q2')]" />
        <Collapse :q="$t('qa5_a')" :a="[$t('qa5_q1'), $t('qa5_q2'), $t('qa5_q3'), $t('qa5_q4')]" />
        <Collapse :q="$t('qa6_a')" :a="$t('qa5_q4')" />
        <Collapse :q="$t('qa7_a')" :a="[$t('qa7_q1'), $t('qa7_q2'), $t('qa7_q3')]" />
        <Collapse :q="$t('qa8_a')" :a="[$t('qa8_q1'), $t('qa8_q2'), $t('qa8_q3')]" />
        <Collapse :q="$t('qa9_a')" :a="$t('qa9_q')" />
        <Collapse :q="$t('qa12_a')" :a="$t('qa12_q')" />
        <Collapse :q="$t('qa13_a')" :a="[$t('qa13_q1'), $t('qa13_q2'), $t('qa13_q3'), $t('qa13_q4')]">
          <div class="faq-contact-row">
            <span>{{ $t('wechat_group') }}：</span>
            <WeChat />
          </div>
          <p>
            {{ $t('github_address') }}：
            <a :href="GITHUB" target="_blank" rel="noreferrer">{{ GITHUB }}</a>
          </p>
          <p>
            {{ $t('about_ticket_feedback') }}
            <a href="https://v.wjx.cn/vm/ev0W7fv.aspx#" target="_blank" rel="noreferrer">https://v.wjx.cn/vm/ev0W7fv.aspx#</a>
          </p>
        </Collapse>
      </section>

      <footer class="help-links">
        <span>{{ $t('faq_contact') }}</span>
        <NuxtLink to="/feedback">{{ $t('footer_feedback') }}</NuxtLink>
        <a :href="GITHUB" target="_blank" rel="noreferrer">GitHub</a>
        <NuxtLink to="/doc">{{ $t('footer_resources') }}</NuxtLink>
      </footer>
    </div>
  </BasePage>
</template>

<style scoped lang="scss">
.help-page {
  width: 100%;
  max-width: 780px;
  margin: 0 auto;
  color: var(--ink);
}

.help-head {
  padding-bottom: 22px;
  border-bottom: 1px solid var(--hairline);
}

.help-eyebrow {
  display: block;
  margin-bottom: 8px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.14em;
}

.help-title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 34px;
  font-weight: 600;
  line-height: 1.3;
}

.help-intro {
  margin: 10px 0 0;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 15px;
  line-height: 1.75;
}

.faq-list {
  margin-top: 14px;
  border-top: 1px solid var(--hairline-soft);
}

.faq-contact-row {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 4px;
}

.help-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 18px;
  margin-top: 26px;
  padding-top: 18px;
  border-top: 1px solid var(--hairline);
  color: var(--ink-faint);
  font-size: 12.5px;

  a {
    display: inline-flex;
    align-items: center;
    min-height: 32px;
    color: var(--green);
    text-decoration: none;

    &:hover {
      text-decoration: underline;
    }
  }
}

@media (max-width: 720px) {
  .help-title {
    font-size: 29px;
  }

  .help-links a {
    min-height: 44px;
  }
}
</style>
