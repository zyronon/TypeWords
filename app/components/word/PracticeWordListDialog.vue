<script setup lang="ts">
import WordItem from './WordItem.vue'
import { defineAsyncComponent } from 'vue'
import type { TaskWords } from '@/core'
import { Switch } from '@/base'

const Dialog = defineAsyncComponent(() => import('@/base/dialog/Dialog.vue'))

const model = defineModel()
defineProps<{
  data: TaskWords
}>()

let showTranslate = $ref(false)
</script>

<template>
  <Dialog v-model="model" :title="$t('task_words')" :footer="false" padding>
    <div class="task-dialog">
      <div class="task-dialog__bar">
        <span class="task-dialog__meta">
          {{ data.new.length + data.review.length }} {{ $t('word_unit') }}
        </span>
        <label class="task-toggle">
          <span>{{ $t('translate') }}</span>
          <Switch
            :model-value="showTranslate"
            :width="34"
            :aria-label="$t('translate')"
            @change="showTranslate = $event"
          />
        </label>
      </div>

      <div class="task-columns" :class="{ 'is-single': !data.review.length }">
        <section class="task-column">
          <header class="task-column__head">
            <h3 class="task-column__title">{{ $t('new_words') }}</h3>
            <span class="task-column__count">{{ data.new.length }}</span>
          </header>
          <div v-if="data.new.length" class="task-list">
            <WordItem
              v-for="(word, i) in data.new"
              :key="word.id ?? word.word ?? i"
              variant="desk"
              :item="word"
              :index="i + 1"
              :show-translate="showTranslate"
              :show-option="false"
            />
          </div>
          <div v-else class="task-empty">{{ $t('no_words_yet') }}</div>
        </section>

        <section v-if="data.review.length" class="task-column">
          <header class="task-column__head">
            <h3 class="task-column__title">{{ $t('review') }}</h3>
            <span class="task-column__count task-column__count--amber">{{ data.review.length }}</span>
          </header>
          <div class="task-list">
            <WordItem
              v-for="(word, i) in data.review"
              :key="word.id ?? word.word ?? i"
              variant="desk"
              :item="word"
              :index="i + 1"
              :show-translate="showTranslate"
              :show-option="false"
            />
          </div>
        </section>
      </div>
    </div>
  </Dialog>
</template>

<style scoped lang="scss">
.task-dialog {
  width: min(760px, calc(100vw - 64px));
  color: var(--ink);
}

.task-dialog__bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--hairline-soft);
}

.task-dialog__meta {
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.5;
  letter-spacing: 0.02em;
}

.task-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--ink-soft);
  font-size: 12px;
  line-height: 1.5;
  cursor: pointer;
  user-select: none;
}

.task-columns {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 0;
  margin-top: 4px;

  &.is-single {
    grid-template-columns: minmax(0, 1fr);
  }
}

.task-column {
  min-width: 0;
  padding: 14px 16px 2px 0;

  & + & {
    padding-right: 0;
    padding-left: 18px;
    border-left: 1px solid var(--hairline-soft);
  }
}

.task-column__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin-bottom: 8px;
}

.task-column__title {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--ink);
}

.task-column__count {
  font-family: var(--font-en);
  font-size: 20px;
  line-height: 1;
  color: var(--ink-soft);
  font-variant-numeric: lining-nums;

  &--amber {
    color: var(--amber);
  }
}

.task-list {
  max-height: min(52vh, 520px);
  overflow-y: auto;
  overflow-x: hidden;
  margin: 0 -6px;
  padding: 0 2px 4px;
}

.task-empty {
  padding: 28px 0;
  text-align: center;
  font-family: var(--font-serif);
  font-size: 15px;
  color: var(--ink-faint);
}

@media (max-width: 720px) {
  .task-dialog {
    width: 100%;
  }

  .task-columns {
    grid-template-columns: minmax(0, 1fr);
  }

  .task-column {
    padding: 12px 0 4px;

    & + & {
      padding-left: 0;
      border-left: 0;
      border-top: 1px solid var(--hairline-soft);
      margin-top: 8px;
    }
  }

  .task-list {
    max-height: none;
    overflow: visible;
  }

  .task-toggle {
    min-height: 44px;
  }
}
</style>
