<script setup lang="ts">
import { useBaseStore } from '@/core/stores/base.ts'
import { BaseButton, Progress } from '@/base'
import type { PracticeData } from '@/core/composables/practice-words/practice-word-session.ts'
import { ShortcutKey } from '@/core/types/enum.ts'
import { emitter, useEvents } from '@/core/utils/eventBus.ts'
import { useSettingStore } from '@/core/stores/setting.ts'
import { usePracticeStore } from '@/core/stores/practice.ts'
import dayjs from 'dayjs'
import isBetween from 'dayjs/plugin/isBetween'
import { defineAsyncComponent, inject, watch } from 'vue'
import isoWeek from 'dayjs/plugin/isoWeek'
import { msToHourMinute } from '@/core/utils'
import ChannelIcons from '@/components/channel-icons/ChannelIcons.vue'
import { useI18n } from 'vue-i18n'

dayjs.extend(isoWeek)
dayjs.extend(isBetween)
const { t: $t } = useI18n()
const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

const props = defineProps({
  loading: Boolean,
})
const store = useBaseStore()
const settingStore = useSettingStore()
const statStore = usePracticeStore()
const model = defineModel({ default: false })
let list = $ref<boolean[]>([])
const practiceData = inject<PracticeData>('practiceData')!

function calcWeekList() {
  // 获取本周的起止时间
  const startOfWeek = dayjs().startOf('isoWeek') // 周一
  const endOfWeek = dayjs().endOf('isoWeek') // 周日
  // 初始化 7 天的数组，默认 false
  const weekList = Array(7).fill(false)

  store.sdict.statistics.forEach(item => {
    const date = dayjs(item.startDate)
    if (date.isBetween(startOfWeek, endOfWeek, null, '[]')) {
      let idx = date.day()
      // dayjs().day() 0=周日, 1=周一, ..., 6=周六
      // 需要转换为 0=周一, ..., 6=周日
      if (idx === 0) {
        idx = 6 // 周日放到最后
      } else {
        idx = idx - 1 // 其余前移一位
      }
      weekList[idx] = true
    }
  })
  list = weekList
}

// 监听 model 弹窗打开时重新计算
watch([model, () => props.loading], ([open, loading]) => {
  if (open && !loading) {
    console.log('计算本周学习记录')
    calcWeekList() // 计算本周学习记录
  }
})

const close = () => (model.value = false)

useEvents([
  //特意注释掉，因为在练习界面用快捷键下一组时，需要判断是否在结算界面
  // [ShortcutKey.NextChapter, close],
  [ShortcutKey.RepeatChapter, close],
])

function options(emitType: string) {
  emitter.emit(emitType)
  // “再来一组”由练习页成功初始化下一组后关闭；生成空任务时保留结算弹窗。
  if (emitType !== ShortcutKey.NextChapter) close()
}

// 计算学习进度百分比
const studyProgress = $computed(() => {
  if (!store.sdict.length) return 0
  return Math.round((store.sdict.lastLearnIndex / store.sdict.length) * 100)
})

// 计算正确率
const accuracyRate = $computed(() => {
  if (statStore.total === 0) return 100
  return Math.round(((statStore.total - statStore.wrong) / statStore.total) * 100)
})

const wrongEntries = $computed(() =>
  Object.entries(practiceData.wrongTimesMap)
    .filter(([, count]) => Number(count) > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
)

const wrongTotal = $computed(
  () => Object.values(practiceData.wrongTimesMap).filter(count => Number(count) > 0).length
)
</script>

<template>
  <Dialog v-model="model" :close-on-click-bg="false" :header="false" :keyboard="false" :show-close="false">
    <div class="result-sheet">
      <header class="result-head">
        <h2 class="result-title">{{ $t('daily_task_complete') }}</h2>
      </header>

      <div class="result-body" v-opacity="!loading">
        <div class="result-grid">
          <div class="result-stat">
            <span class="result-stat__label">{{ $t('study_duration') }}</span>
            <span class="result-stat__value">{{ msToHourMinute(statStore.spend, true) }}</span>
          </div>
          <div class="result-stat">
            <span class="result-stat__label">{{ $t('accuracy_rate') }}</span>
            <span class="result-stat__value">{{ accuracyRate }}<small>%</small></span>
          </div>
          <div class="result-stat">
            <span class="result-stat__label">{{ $t('new_words') }}</span>
            <span class="result-stat__value">{{ statStore.newWordNumber }}</span>
          </div>
          <div class="result-stat">
            <span class="result-stat__label">{{ $t('review') }}</span>
            <span class="result-stat__value">{{ statStore.reviewWordNumber }}</span>
          </div>
        </div>

        <section v-if="wrongEntries.length" class="result-section">
          <div class="section-head">
            <h3>{{ $t('wrong_words') }}</h3>
            <span class="section-count">{{ wrongTotal }}</span>
          </div>
          <div class="wrong-list">
            <span v-for="item in wrongEntries" :key="item[0]" class="wrong-chip">
              <span class="wrong-chip__word">{{ item[0] }}</span>
              <span class="wrong-chip__count">× {{ item[1] }}</span>
            </span>
          </div>
        </section>

        <div class="result-lower">
          <section class="result-card">
            <div class="section-head">
              <h3>{{ $t('weekly_record') }}</h3>
            </div>
            <div class="week-grid">
              <div v-for="(item, i) in list" :key="i" class="week-day" :class="{ 'is-done': item }">
                <span class="week-day__num">{{ i + 1 }}</span>
                <span class="week-day__dot" aria-hidden="true"></span>
              </div>
            </div>
          </section>

          <section class="result-card">
            <div class="section-head">
              <h3>{{ $t('study_progress') }}</h3>
              <span class="progress-value">{{ studyProgress }}%</span>
            </div>
            <Progress :percentage="studyProgress" size="large" :show-text="false" />
            <div class="progress-meta">
              <span>{{ $t('learned') }} · {{ store.sdict.lastLearnIndex }}</span>
              <span>{{ $t('total_words') }} · {{ store.sdict.length }}</span>
            </div>
          </section>
        </div>

        <div class="result-share">
          <span class="result-share__label">{{ $t('share') }}</span>
          <ChannelIcons type="horizontal" monochrome />
        </div>

        <div class="result-actions">
          <BaseButton
            type="info"
            :keyboard="settingStore.shortcutKeyMap[ShortcutKey.RepeatChapter]"
            @click="options(ShortcutKey.RepeatChapter)"
          >
            <IconFluentArrowClockwise20Regular width="17" aria-hidden="true" />
            {{ $t('relearn') }}
          </BaseButton>
          <BaseButton
            type="primary"
            :keyboard="settingStore.shortcutKeyMap[ShortcutKey.NextChapter]"
            @click="options(ShortcutKey.NextChapter)"
          >
            <IconFluentPlay20Regular width="17" aria-hidden="true" />
            {{ studyProgress === 100 ? $t('start_from_beginning') : $t('another_group') }}
          </BaseButton>
          <BaseButton type="info" @click="$router.back">
            <IconFluentHome20Regular width="17" aria-hidden="true" />
            {{ $t('back_to_home') }}
          </BaseButton>
        </div>
      </div>

      <div v-if="loading" class="result-loading" role="status" aria-live="polite">
        <IconEosIconsLoading class="result-loading__icon" width="26" aria-hidden="true" />
        <div class="result-loading__title">结算中…</div>
        <div class="result-loading__hint">请耐心等待，刷新页面可能导致数据丢失</div>
      </div>
    </div>
  </Dialog>
</template>
<style scoped lang="scss">
.result-sheet {
  position: relative;
  box-sizing: border-box;
  width: min(720px, calc(100vw - 84px));
  padding: 8px 8px 4px;
  color: var(--ink);
}

.result-head {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 8px 0 20px;
  text-align: center;
}

.result-title {
  margin: 0;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.35;
}

.result-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.result-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper);
  overflow: hidden;
}

.result-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 16px 8px 14px;
  border-left: 1px solid var(--hairline-soft);
  text-align: center;

  &:first-child {
    border-left: 0;
  }

  &__label {
    color: var(--ink-faint);
    font-family: var(--font-ui);
    font-size: 10.5px;
    line-height: 1.5;
    letter-spacing: 0.04em;
  }

  &__value {
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 26px;
    font-weight: 500;
    line-height: 1.2;
    font-variant-numeric: lining-nums;
    white-space: nowrap;

    small {
      margin-left: 2px;
      color: var(--ink-faint);
      font-family: var(--font-ui);
      font-size: 12px;
      font-weight: 400;
    }
  }
}

.result-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;

  h3 {
    margin: 0;
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.5;
  }
}

.section-count {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
}

.wrong-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.wrong-chip {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  padding: 4px 9px;
  border: 1px solid var(--hairline-soft);
  border-radius: 999px;
  background: var(--paper);
  line-height: 1.5;

  &__word {
    color: var(--ink);
    font-family: var(--font-en);
    font-size: 13.5px;
  }

  &__count {
    color: var(--ink-faint);
    font-family: var(--font-mono);
    font-size: 10.5px;
  }
}

.result-lower {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
  gap: 12px;
}

.result-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-sizing: border-box;
  padding: 14px 16px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  background: var(--paper);
}

.week-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  gap: 5px;
}

.week-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 0 5px;
  border: 1px solid var(--hairline-soft);
  border-radius: var(--radius-md);
  background: var(--paper-raised);
  color: var(--ink-faint);

  &__num {
    font-family: var(--font-mono);
    font-size: 10.5px;
    line-height: 1.3;
  }

  &__dot {
    width: 5px;
    height: 5px;
    border-radius: 999px;
    background: var(--hairline);
  }

  &.is-done {
    border-color: color-mix(in srgb, var(--green) 32%, transparent);
    background: var(--green-wash);
    color: var(--green);

    .week-day__dot {
      background: var(--green);
    }
  }
}

.progress-value {
  color: var(--green);
  font-family: var(--font-en);
  font-size: 18px;
  font-weight: 500;
  line-height: 1.2;
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;
}

.result-share {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 30px;
  padding-top: 2px;

  &__label {
    color: var(--ink-faint);
    font-size: 10.5px;
    letter-spacing: 0.08em;
  }

  :deep(.icon-wrapper) {
    width: 30px;
    height: 30px;
  }
}

.result-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid var(--hairline-soft);
  margin-top: 2px;
  padding-top: 16px;
}

.result-loading {
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: var(--radius-lg);
  background: color-mix(in srgb, var(--paper-raised) 92%, transparent);
  backdrop-filter: blur(2px);
  text-align: center;

  &__icon {
    color: var(--green);
    animation: result-spin 0.9s linear infinite;
  }

  &__title {
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 16px;
    font-weight: 600;
  }

  &__hint {
    color: var(--ink-faint);
    font-size: 12px;
  }
}

@keyframes result-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 720px) {
  .result-sheet {
    width: 100%;
    padding: 0;
  }

  .result-title {
    font-size: 22px;
  }

  .result-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .result-stat {
    border-left: 0;
    border-top: 1px solid var(--hairline-soft);

    &:nth-child(-n + 2) {
      border-top: 0;
    }

    &:nth-child(even) {
      border-left: 1px solid var(--hairline-soft);
    }
  }

  .result-lower {
    grid-template-columns: minmax(0, 1fr);
  }

  .result-actions {
    flex-direction: column;
    align-items: stretch;

    :deep(.base-button) {
      width: 100%;
      min-height: 44px;
    }
  }
}

@media (prefers-reduced-motion: reduce) {
  .result-loading__icon {
    animation: none;
  }
}
</style>
