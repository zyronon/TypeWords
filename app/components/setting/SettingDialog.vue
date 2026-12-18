<script setup lang="ts">
import { defineAsyncComponent } from 'vue'
import { BaseIcon } from '@/base'
import CommonSetting from './CommonSetting.vue'
import WordSetting from './WordSetting.vue'
import ArticleSetting from './ArticleSetting.vue'
import SoundSetting from './SoundSetting.vue'
import { useDisableEventListener } from '@/core/hooks/event'

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

const props = defineProps<{
  type: 'article' | 'word'
  /** 外部传入时直接打开到指定 tab（3 = 音效设置） */
  initialTab?: number
}>()

const emit = defineEmits<{
  (e: 'open'): void
}>()

let tabIndex = $ref(props.type === 'word' ? 1 : 2)
let show = $ref(false)

useDisableEventListener(() => show)

/** 供外部调用：打开弹框并跳转到音效设置 tab */
function openSoundTab() {
  tabIndex = 3
  show = true
}

defineExpose({ openSoundTab })
</script>

<template>
  <Dialog v-model="show" :title="$t('settings')" padding>
    <div class="setting">
      <div class="setting__layout">
        <nav class="setting-tabs" role="tablist" :aria-label="$t('settings')">
          <button
            v-if="type === 'word'"
            type="button"
            role="tab"
            class="tab"
            :class="{ active: tabIndex === 1 }"
            :aria-selected="tabIndex === 1"
            @click="tabIndex = 1"
          >
            <IconFluentTextUnderlineDouble20Regular width="18" aria-hidden="true" />
            <span>{{ $t('word_settings') }}</span>
          </button>
          <button
            v-if="type === 'article'"
            type="button"
            role="tab"
            class="tab"
            :class="{ active: tabIndex === 2 }"
            :aria-selected="tabIndex === 2"
            @click="tabIndex = 2"
          >
            <IconFluentBookLetter20Regular width="18" aria-hidden="true" />
            <span>{{ $t('article_settings') }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="tab"
            :class="{ active: tabIndex === 0 }"
            :aria-selected="tabIndex === 0"
            @click="tabIndex = 0"
          >
            <IconFluentSettings20Regular width="18" aria-hidden="true" />
            <span>{{ $t('general_settings') }}</span>
          </button>
          <button
            type="button"
            role="tab"
            class="tab"
            :class="{ active: tabIndex === 3 }"
            :aria-selected="tabIndex === 3"
            @click="tabIndex = 3"
          >
            <IconClarityVolumeUpLine width="18" aria-hidden="true" />
            <span>{{ $t('sound_settings') }}</span>
          </button>
        </nav>
        <div class="setting__content" role="tabpanel">
          <CommonSetting v-if="tabIndex === 0" />
          <WordSetting v-if="tabIndex === 1" />
          <ArticleSetting v-if="tabIndex === 2" />
          <SoundSetting v-if="tabIndex === 3" />
        </div>
      </div>
    </div>
  </Dialog>
  <BaseIcon
    :title="$t('settings')"
    @click="
      () => {
        show = true
        tabIndex = props.initialTab ?? (props.type === 'word' ? 1 : 2)
      }
    "
  >
    <IconFluentSettings20Regular />
  </BaseIcon>
</template>

<style scoped lang="scss">
.setting {
  width: min(820px, calc(100vw - 80px));
  height: min(64vh, 580px);
  color: var(--ink);
}

.setting__layout {
  display: flex;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper);
}

.setting-tabs {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 0 0 184px;
  box-sizing: border-box;
  padding: 12px 10px;
  overflow-y: auto;
  border-right: 1px solid var(--hairline);
  background: var(--paper);
}

.tab {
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

.setting__content {
  flex: 1;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  padding: 4px 24px 20px;
  background: var(--paper-raised);

  :deep(.line) {
    border-bottom-color: var(--hairline-soft);
  }
}

@media (max-width: 720px) {
  .setting {
    width: 100%;
    height: min(70dvh, 560px);
  }

  .setting__layout {
    flex-direction: column;
  }

  .setting-tabs {
    flex: 0 0 auto;
    flex-direction: row;
    gap: 4px;
    padding: 8px 10px;
    overflow-x: auto;
    overflow-y: hidden;
    border-right: 0;
    border-bottom: 1px solid var(--hairline);
  }

  .tab {
    flex: 0 0 auto;
    width: auto;
    min-height: 44px;
    padding: 8px 12px;
    white-space: nowrap;

  }

  .setting__content {
    padding: 4px 16px 20px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tab,
  .tab svg {
    transition-duration: 0.01ms;
  }
}
</style>
