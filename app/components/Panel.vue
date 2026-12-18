<script setup lang="ts">
import { computed, provide } from 'vue'
import { useSettingStore } from '@/core/stores/setting'
import { Close } from '@/base'
import { ShortcutKey } from '@/core/types'

const settingStore = useSettingStore()
let tabIndex = $ref(0)
provide(
  'tabIndex',
  computed(() => tabIndex)
)
</script>
<template>
  <Transition name="panel-fade">
    <div class="panel" v-bind="$attrs" v-show="settingStore.showPanel">
      <header class="panel__head">
        <div class="panel__title">
          <slot name="title"></slot>
        </div>
        <Close
          class="panel__close"
          :tooltip="`${$t('close')}(${settingStore.shortcutKeyMap[ShortcutKey.TogglePanel]})`"
          @click="settingStore.showPanel = false"
        />
      </header>
      <div class="panel__body">
        <slot></slot>
      </div>
    </div>
  </Transition>
</template>
<style scoped lang="scss">
.panel {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: var(--panel-width);
  height: 100%;
  overflow: hidden;
  color: var(--ink);
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
}

.panel__head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 56px;
  padding: 12px 12px 12px 18px;
  border-bottom: 1px solid var(--hairline-soft);
  background: var(--paper-raised);
}

.panel__title {
  flex: 1;
  min-width: 0;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}

.panel__close {
  flex-shrink: 0;
}

.panel__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.panel-fade-enter-active,
.panel-fade-leave-active {
  transition: opacity 0.18s ease;
}

.panel-fade-enter-from,
.panel-fade-leave-to {
  opacity: 0;
}
</style>
