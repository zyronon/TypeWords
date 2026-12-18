<script setup lang="ts">
import { _getAccomplishDays } from '@/core/utils'
import { BaseButton, BaseInput, InputNumber, Slider, Tooltip, Toast } from '@/base'
import { computed, defineAsyncComponent, watch } from 'vue'
import { useSettingStore } from '@/core/stores/setting'
import ChangeLastPracticeIndexDialog from './ChangeLastPracticeIndexDialog.vue'
import { useRuntimeStore } from '@/core/stores/runtime'

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

const settings = useSettingStore()
const runtimeStore = useRuntimeStore()

const model = defineModel()

const props = defineProps<{
  showLeftOption: boolean
  onConfirm?: () => Promise<void | boolean>
}>()

const emit = defineEmits<{
  ok: []
}>()

let show = $ref(false)
let tempPerDayStudyNumber = $ref(0)
let tempWordReviewRatio = $ref(0)
let tempLastLearnIndex = $ref(0)

const totalWords = computed(() => {
  return Number(runtimeStore.editDict.length || runtimeStore.editDict.words?.length || 0)
})

const sliderMax = computed(() => Math.max(1, runtimeStore.editDict.words?.length || totalWords.value || 1))

const estimatedDays = computed(() => {
  const remaining = Math.max(0, Number(runtimeStore.editDict.length || 0) - Number(tempLastLearnIndex || 0))
  return _getAccomplishDays(remaining, Number(tempPerDayStudyNumber) || 0)
})

const maxReviewWords = computed(() => {
  return Math.max(0, Math.floor((Number(tempPerDayStudyNumber) || 0) * (Number(tempWordReviewRatio) || 0)))
})

async function changePerDayStudyNumber() {
  runtimeStore.editDict.perDayStudyNumber = Number(tempPerDayStudyNumber)
  runtimeStore.editDict.lastLearnIndex = Number(tempLastLearnIndex)
  settings.wordReviewRatio = tempWordReviewRatio
  return props?.onConfirm?.()
}

watch(
  () => model.value,
  n => {
    if (n) {
      if (runtimeStore.editDict.id) {
        tempPerDayStudyNumber = runtimeStore.editDict.perDayStudyNumber
        tempLastLearnIndex = runtimeStore.editDict.lastLearnIndex
        if (tempLastLearnIndex >= runtimeStore.editDict.length) tempLastLearnIndex = runtimeStore.editDict.length
        tempWordReviewRatio = settings.wordReviewRatio
      } else {
        Toast.warning($t('please_select_dict'))
      }
    }
  }
)
</script>

<template>
  <Dialog
    v-model="model"
    :title="$t('learning_settings')"
    padding
    :footer="true"
    :onConfirm="changePerDayStudyNumber"
    @ok="emit('ok')"
  >
    <div class="settings-dialog" id="mode">
      <div class="settings-summary">
        <div class="summary-stat">
          <span class="summary-label">{{ $t('total_words') }}</span>
          <span class="summary-value">{{ totalWords }}<small>{{ $t('word_unit') }}</small></span>
        </div>
        <span class="summary-rule" aria-hidden="true"></span>
        <div class="summary-stat">
          <span class="summary-label">{{ $t('estimated') }}</span>
          <span class="summary-value">{{ estimatedDays }}<small>{{ $t('days_to_complete') }}</small></span>
        </div>
      </div>

      <section class="setting-group">
        <div class="setting-head">
          <span class="setting-label">{{ $t('daily_new_words') }}</span>
          <div class="num-field">
            <BaseInput
              v-model="tempPerDayStudyNumber"
              class="num-input"
              inputmode="numeric"
              :aria-label="$t('daily_new_words')"
            />
            <span class="num-unit">{{ $t('word_unit') }}</span>
          </div>
        </div>
        <div class="setting-slider">
          <Slider show-text :min="1" :max="500" v-model="tempPerDayStudyNumber" />
        </div>
      </section>

      <section class="setting-group">
        <div class="setting-head">
          <span class="setting-label">
            <span>{{ $t('review_ratio') }}</span>
            <Tooltip :title="$t('review_ratio_tooltip')">
              <button type="button" class="help-btn" :aria-label="$t('review_ratio_tooltip')">
                <IconFluentQuestionCircle20Regular aria-hidden="true" />
              </button>
            </Tooltip>
          </span>
          <div class="setting-trailing">
            <InputNumber :min="0" :max="10" v-model="tempWordReviewRatio" />
            <span class="setting-hint">{{ $t('max_review_words') }} {{ maxReviewWords || '-' }} {{ $t('word_unit') }}</span>
          </div>
        </div>
        <p v-if="!tempWordReviewRatio" class="setting-note">
          {{ $t('review_ratio_notice_1') }}
          {{ $t('review_ratio_notice_2') }}
        </p>
      </section>

      <section class="setting-group setting-group--last">
        <div class="setting-head">
          <span class="setting-label">{{ $t('learning_progress') }}</span>
          <div class="num-field">
            <BaseInput
              v-model="tempLastLearnIndex"
              class="num-input"
              inputmode="numeric"
              :aria-label="$t('start_position')"
            />
            <span class="num-unit">/ {{ totalWords }}</span>
          </div>
        </div>
        <div class="setting-slider">
          <Slider :min="0" show-text :max="sliderMax" v-model="tempLastLearnIndex" />
        </div>
        <div class="setting-action-row">
          <BaseButton type="info" size="small" @click="show = true">{{ $t('select_from_dict') }}</BaseButton>
        </div>
      </section>
    </div>
  </Dialog>
  <ChangeLastPracticeIndexDialog
    v-model="show"
    @ok="
      e => {
        tempLastLearnIndex = e
        show = false
      }
    "
  />
</template>

<style scoped lang="scss">
.settings-dialog {
  width: min(520px, calc(100vw - 64px));
  color: var(--ink);
}

.settings-summary {
  display: flex;
  align-items: stretch;
  gap: 18px;
  padding: 2px 0 16px;
  border-bottom: 1px solid var(--hairline-soft);
}

.summary-stat {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.summary-label {
  color: var(--ink-faint);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.12em;
}

.summary-value {
  display: flex;
  align-items: baseline;
  gap: 4px;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 30px;
  line-height: 1.05;
  font-variant-numeric: lining-nums;

  small {
    color: var(--ink-faint);
    font-family: var(--font-ui);
    font-size: 11.5px;
    font-weight: 400;
  }
}

.summary-rule {
  width: 1px;
  background: var(--hairline);
}

.setting-group {
  padding: 16px 0;
  border-bottom: 1px solid var(--hairline-soft);

  &--last {
    padding-bottom: 4px;
    border-bottom: 0;
  }
}

.setting-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
  min-height: 38px;
}

.setting-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.5;
}

.help-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--ink-faint);
  cursor: help;
  transition: color 0.15s ease;

  svg {
    width: 16px;
    height: 16px;
  }

  &:hover {
    color: var(--green);
  }
}

.setting-trailing {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px 10px;
}

.setting-hint {
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: nowrap;
}

.num-field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.num-input {
  width: 76px;

  :deep(.base-input) {
    min-height: 36px;
    padding: 0 6px;
    background: var(--paper);
  }

  :deep(.inner) {
    height: 34px;
    text-align: center;
    font-family: var(--font-en);
    font-size: 18px;
    font-variant-numeric: lining-nums;
  }
}

.num-unit {
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: nowrap;
}

.setting-slider {
  margin-top: 8px;
}

.setting-note {
  margin: 6px 0 0;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.6;
}

.setting-action-row {
  display: flex;
  justify-content: flex-start;
  margin-top: 10px;
}

@media (max-width: 720px) {
  .settings-dialog {
    width: 100%;
  }

  .settings-summary {
    gap: 14px;
  }

  .summary-value {
    font-size: 26px;
  }

  .setting-head {
    align-items: flex-start;
    flex-wrap: wrap;
  }

  .setting-trailing {
    justify-content: flex-start;
  }

  .num-input :deep(.base-input) {
    min-height: 40px;
  }

  .num-input :deep(.inner) {
    height: 38px;
  }

  .setting-action-row :deep(.base-button) {
    min-height: 44px;
  }

  .help-btn {
    width: 32px;
    height: 32px;
  }
}
</style>
