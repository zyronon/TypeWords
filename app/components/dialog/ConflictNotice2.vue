<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useDisableEventListener } from '@/core/hooks/event'
import ConflictNoticeText from './ConflictNoticeText.vue'

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

let settingStore = useSettingStore()
const model = defineModel()

useDisableEventListener(model)
</script>

<template>
  <Dialog
    v-model="model"
    :title="$t('important_notice')"
    footer
    padding
    :cancel-button-text="$t('dont_show')"
    :confirm-button-text="$t('close')"
    @cancel="settingStore.showConflictNotice2 = false"
  >
    <div class="conflict-content">
      <ConflictNoticeText />
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.conflict-content {
  width: min(560px, calc(100vw - 76px));
  max-height: 58vh;
  overflow-y: auto;
  color: var(--ink-soft);
  font-size: 13.5px;
  line-height: 1.7;
}

@media (max-width: 720px) {
  .conflict-content {
    width: 100%;
    max-height: 56dvh;
  }
}
</style>
