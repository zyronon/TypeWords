<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useInit } from '@/core/composables/useInit.ts'
import useTheme from '@/core/hooks/theme.ts'

const settingStore = useSettingStore()
const { setTheme } = useTheme()
const init = useInit()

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

onMounted(() => {
  init()
})
</script>

<template>
  <slot></slot>
</template>
