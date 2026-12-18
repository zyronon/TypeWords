<script setup lang="ts">
import { defineAsyncComponent, watch } from 'vue'
import { useSettingStore } from '@/core/stores/setting.ts'
import { useDisableEventListener } from '@/core/hooks/event'
import ConflictNoticeText from './ConflictNoticeText.vue'
import { BaseButton } from '@/base'

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

let settingStore = useSettingStore()
let show = $ref(false)
let countDown = $ref(3)

watch(
  () => settingStore.load,
  n => {
    if (n && settingStore.conflictNotice) {
      setTimeout(() => {
        show = true
      }, 300)
      let t = setInterval(() => {
        countDown--
        if (countDown === 0) {
          clearInterval(t)
        }
      }, 1000)
    }
  },
  { immediate: true }
)

useDisableEventListener(() => show)
</script>

<template>
  <Dialog v-model="show" :title="$t('important_notice')" padding :showClose="false" :closeOnClickBg="false">
    <div class="conflict-content">
      <ConflictNoticeText />

      <div class="conflict-actions">
        <BaseButton id="dialog-ok" type="primary" :disabled="countDown > 0" @click="show = settingStore.conflictNotice = false"
          >{{ $t('close') }} <span v-if="countDown">{{ countDown }}</span>
        </BaseButton>
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.conflict-content {
  display: flex;
  flex-direction: column;
  width: min(560px, calc(100vw - 76px));
  max-height: 60vh;
  overflow-y: auto;
  color: var(--ink-soft);
  font-size: 13.5px;
  line-height: 1.7;
}

.conflict-actions {
  display: flex;
  justify-content: flex-end;
  width: 100%;
  margin-top: 16px;
}

@media (max-width: 720px) {
  .conflict-content {
    width: 100%;
    max-height: 58dvh;
  }

  .conflict-actions :deep(.base-button) {
    min-height: 44px;
  }
}
</style>
