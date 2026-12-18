<script setup lang="ts">
import { BasePage } from '@/base'
import About from '@/components/About.vue'
import { APP_NAME, Origin } from '@/core/config/env.ts'

let route = useRoute()
const { t } = useI18n()

const title = APP_NAME + ' — ' + t('about_page_title')
useSeoMeta({
  title: title,
  description: t('about_page_desc'),
  ogTitle: title,
  ogDescription: t('about_page_desc'),
  ogUrl: Origin + route.fullPath,
  twitterTitle: title,
  twitterDescription: t('about_page_desc'),
})
</script>

<template>
  <BasePage>
    <About />
  </BasePage>
</template>
