<script setup lang="ts">
import { usePracticeStore } from '@/core/stores/practice.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import type { PracticeData } from '@/core/composables/practice-words/practice-word-session.ts'
import { ShortcutKey } from '@/core/types/enum.ts'
import type { PracticeFlowConfig, PracticeFlowCursor } from '@/core/composables/practice-words/practice-flow-types.ts'
import { BaseIcon, Tooltip } from '@/base'
import SettingDialog from '@/components/setting/SettingDialog.vue'
import VolumeSettingMiniDialog from '@/components/word/VolumeSettingMiniDialog.vue'
import StageProgress from '@/components/StageProgress.vue'
import { useI18n } from 'vue-i18n'
import {
  useInjectedDisplayActions,
  useInjectedDisplayPolicy,
} from '@/core/composables/practice-words/usePracticeDisplayPolicy.ts'
import { computed, type Ref } from 'vue'
import { getPracticeFlowDisplayState } from '@/core/composables/practice-words/practice-flow-display.ts'

const statStore = usePracticeStore()
const settingStore = useSettingStore()
const { t: $t } = useI18n()
const displayActions = useInjectedDisplayActions()
const effective = useInjectedDisplayPolicy()

const emit = defineEmits<{
  skipStep: []
}>()

let practiceData = inject<PracticeData>('practiceData')
const activeCursor = inject<Ref<PracticeFlowCursor>>('practiceFlowCursor')!
const activeFlowConfig = inject<Ref<PracticeFlowConfig>>('practiceFlowConfig')!
const bumpPracticeTimerActivity = inject<(() => void) | undefined>('bumpPracticeTimerActivity', undefined)

function onTimerRowClick() {
  if (statStore.timerPaused) {
    statStore.resumeTimer()
    bumpPracticeTimerActivity?.()
  } else {
    statStore.pauseTimer('manual')
  }
}

function format(val: number, suffix: string = '', check: number = -1) {
  return val === check ? '-' : val + suffix
}

const flowDisplay = computed(() =>
  getPracticeFlowDisplayState({
    config: activeFlowConfig.value,
    cursor: activeCursor.value,
    wordIndex: practiceData.index,
    wordCount: practiceData.words.length,
    translate: $t,
  })
)
const status = computed(() => flowDisplay.value.status)
const stages = computed(() => flowDisplay.value.stages)
const showSkipStep = computed(() => flowDisplay.value.showSkipStep)

const accuracyRate = computed(() => {
  if (statStore.total === 0) return 100
  return Math.max(0, Math.round(((statStore.total - statStore.wrong) / statStore.total) * 100))
})

const minutesSpent = computed(() => Math.floor(statStore.spend / 1000 / 60))
</script>

<template>
  <div class="footer" :class="{ 'is-collapsed': !settingStore.showToolbar }">
    <div v-if="settingStore.showToolbar" class="ledger">
      <div class="ledger-progress">
        <span class="ledger-status">{{ status }}</span>
        <StageProgress :stages="stages" class="ledger-progress__bar" />
        <BaseIcon
          class="collapse-btn"
          :title="`${$t('collapse')}(${settingStore.shortcutKeyMap[ShortcutKey.ToggleToolbar]})`"
          @click="settingStore.showToolbar = false"
        >
          <IconFluentChevronDown20Regular aria-hidden="true" />
        </BaseIcon>
      </div>

      <div class="ledger-stats">
        <div class="ledger-stat">
          <div class="ledger-stat__value">
            {{ practiceData.index + 1 }}<small>/ {{ practiceData.words.length }}</small>
          </div>
          <div class="ledger-stat__label">
            {{ $t('record') }}
            <span class="ledger-stat__extra">· {{ $t('wrong_words') }} {{ format(practiceData.wrongWords.length, '', 0) }}</span>
          </div>
        </div>

        <Tooltip title="点击可暂停或恢复学习计时">
          <button
            type="button"
            class="ledger-stat ledger-stat--button"
            :aria-pressed="statStore.timerPaused"
            @click="onTimerRowClick"
          >
            <span class="ledger-stat__value ledger-stat__value--time" :class="{ 'is-paused': statStore.timerPaused }">
              <IconFluentPause16Regular v-if="statStore.timerPaused" aria-hidden="true" />
              <template v-if="statStore.timerPaused">{{ $t('paused_label') }}</template>
              <template v-else>{{ minutesSpent }}<small>{{ $t('minutes') }}</small></template>
            </span>
            <span class="ledger-stat__label">{{ $t('time') }}</span>
          </button>
        </Tooltip>

        <div class="ledger-stat">
          <div class="ledger-stat__value">
            {{ accuracyRate }}<small>%</small>
          </div>
          <div class="ledger-stat__label">
            {{ $t('accuracy_rate') }}
            <span class="ledger-stat__extra">· {{ $t('total') }} {{ statStore.total }}</span>
          </div>
        </div>
      </div>

      <div class="ledger-tools">
        <div class="toolbar-icons" id="toolbar-icons">
          <SettingDialog type="word" />
          <VolumeSettingMiniDialog />
          <BaseIcon
            v-if="showSkipStep"
            @click="emit('skipStep')"
            :title="`${$t('skip_to_next_stage')}(${settingStore.shortcutKeyMap[ShortcutKey.NextStep]})`"
          >
            <IconFluentArrowRight16Regular aria-hidden="true" />
          </BaseIcon>
          <BaseIcon
            :class="{ 'is-on': effective.isWordMasked }"
            @click="displayActions.toggleDictation()"
            :title="`${$t('toggle_dictation_mode')}(${settingStore.shortcutKeyMap[ShortcutKey.ToggleDictation]})`"
          >
            <IconFluentEyeOff16Regular v-if="effective.isWordMasked" aria-hidden="true" />
            <IconFluentEye16Regular v-else aria-hidden="true" />
          </BaseIcon>
          <BaseIcon
            :class="{ 'is-on': effective.isShowTranslate }"
            :title="`${$t('toggle_translation')}(${settingStore.shortcutKeyMap[ShortcutKey.ToggleShowTranslate]})`"
            @click="displayActions.toggleTranslate()"
          >
            <IconPhTranslate v-if="effective.isShowTranslate" aria-hidden="true" />
            <IconFluentTranslateOff16Regular v-else aria-hidden="true" />
          </BaseIcon>
          <BaseIcon
            :class="{ 'is-on': settingStore.showPanel }"
            @click="settingStore.showPanel = !settingStore.showPanel"
            :title="`${$t('word_list')}(${settingStore.shortcutKeyMap[ShortcutKey.TogglePanel]})`"
          >
            <IconFluentTextListAbcUppercaseLtr20Regular aria-hidden="true" />
          </BaseIcon>
        </div>
      </div>
    </div>

    <div v-else class="footer-collapsed">
      <StageProgress compact :stages="stages" class="footer-collapsed__bar" />
      <BaseIcon
        class="footer-collapsed__toggle"
        :title="`${$t('expand')}(${settingStore.shortcutKeyMap[ShortcutKey.ToggleToolbar]})`"
        @click="settingStore.showToolbar = true"
      >
        <IconFluentChevronUp20Regular aria-hidden="true" />
      </BaseIcon>
    </div>
  </div>
</template>

<style scoped lang="scss">
.footer {
  width: 100%;
  position: relative;
  z-index: 20;
  color: var(--ink);
}

.ledger {
  box-sizing: border-box;
  width: 100%;
  padding: 10px 14px 10px 18px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sheet);
}

.ledger-progress {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 28px;
}

.ledger-status {
  flex-shrink: 0;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 11px;
  line-height: 1.4;
  letter-spacing: 0.06em;
  white-space: nowrap;
}

.ledger-progress__bar {
  flex: 1;
  min-width: 0;
}

.collapse-btn {
  flex-shrink: 0;
  width: 28px !important;
  height: 28px !important;
  margin-right: -4px;

  :deep(svg) {
    width: 16px;
    height: 16px;
  }
}

.ledger-stats {
  display: flex;
  align-items: flex-start;
  gap: 32px;
  margin-top: 2px;
}

.ledger-stat {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  &--button {
    align-items: flex-start;
    margin: 0;
    padding: 0;
    border: 0;
    background: transparent;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: pointer;
    border-radius: 6px;
    transition: color 0.15s ease;

    &:hover .ledger-stat__value {
      color: var(--green);
    }
  }

  &__value {
    display: inline-flex;
    align-items: baseline;
    gap: 3px;
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 24px;
    line-height: 1.1;
    font-variant-numeric: lining-nums;
    white-space: nowrap;
    transition: color 0.15s ease;

    small {
      color: var(--ink-faint);
      font-family: var(--font-ui);
      font-size: 11px;
      font-weight: 400;
    }

    &--time.is-paused {
      align-items: center;
      font-family: var(--font-ui);
      font-size: 15px;
      font-weight: 500;
      line-height: 1.65;
      color: var(--amber);

      svg {
        width: 15px;
        height: 15px;
      }
    }
  }

  &__label {
    color: var(--ink-faint);
    font-size: 10.5px;
    line-height: 1.5;
    letter-spacing: 0.02em;
    white-space: nowrap;
  }

  &__extra {
    color: var(--ink-faint);
    opacity: 0.85;
  }
}

.ledger-tools {
  display: flex;
  justify-content: center;
  margin-top: 4px;
  padding-top: 4px;
}

.toolbar-icons {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;

  > * {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  :deep(.icon-wrapper) {
    width: 36px;
    height: 36px;
  }

  :deep(.is-on) {
    color: var(--green);
  }
}

.footer-collapsed {
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: min(420px, 100%);
  margin: 0 auto;
  padding: 8px 8px 8px 16px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-sheet);
}

.footer-collapsed__bar {
  flex: 1;
  min-width: 0;
}

.footer-collapsed__toggle {
  flex-shrink: 0;
  width: 32px !important;
  height: 32px !important;

  :deep(svg) {
    width: 16px;
    height: 16px;
  }
}

@media (max-width: 768px) {
  .ledger {
    padding: 8px 12px 10px;
  }

  .ledger-progress {
    gap: 8px;
  }

  .ledger-stats {
    gap: 18px;
    justify-content: space-between;
  }

  .ledger-stat__value {
    font-size: 21px;
  }

  .ledger-stat__label {
    white-space: normal;
    font-size: 10px;
  }

  .ledger-tools {
    margin-top: 6px;
    padding-top: 6px;
    border-top: 1px solid var(--hairline-soft);
  }

  .toolbar-icons {
    display: grid;
    grid-template-columns: repeat(3, 44px);
    gap: 4px 10px;

    :deep(.icon-wrapper) {
      width: 44px;
      height: 44px;
    }
  }

  .footer-collapsed__toggle {
    width: 44px !important;
    height: 44px !important;
  }
}

@media (max-width: 480px) {
  .collapse-btn {
    width: 40px !important;
    height: 40px !important;
  }

  .ledger-stat__extra {
    display: none;
  }

  .ledger-stats {
    gap: 10px;
    justify-content: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage-fill,
  .ledger-stat__value {
    transition-duration: 0.01ms;
  }
}
</style>
