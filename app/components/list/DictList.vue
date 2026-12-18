<script setup lang="ts">
import type { Dict } from '@/core/types'
import Book from '@/components/Book.vue'
import { useBaseStore } from '@/core/stores/base.ts'
import {
  getBookCoverLabel,
  getBookCoverTone,
  getBookProgress,
  isSameBookIdentity,
} from '@/core/utils/book-cover.ts'
import { useI18n } from 'vue-i18n'

const props = withDefaults(
  defineProps<{
    list?: Partial<Dict>[]
    selectId?: string | number
    quantifier?: string
    variant?: 'covers' | 'rows'
  }>(),
  {
    list: () => [],
    variant: 'covers',
  }
)

const emit = defineEmits<{
  selectDict: [val: { dict: any; index: number }]
  del: [val: { dict: any; index: number }]
  detail: []
  add: []
}>()

const { t } = useI18n()
const store = useBaseStore()

function formatCount(value: number) {
  return String(Math.max(0, Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function wordCount(dict: Partial<Dict>) {
  return Number(dict.length || dict.words?.length || 0)
}

function isActive(dict: Partial<Dict>) {
  const wordCurrent = store.word.studyIndex >= 0 ? store.sdict : null
  if (isSameBookIdentity(dict, wordCurrent)) return true
  if (props.selectId === undefined || props.selectId === null || props.selectId === '') return false
  const selectId = String(props.selectId)
  return [dict.id, dict.enName].some(value => value !== undefined && value !== null && String(value) === selectId)
}

function tone(dict: Partial<Dict>) {
  return getBookCoverTone(dict, isActive(dict))
}

function progressSource(dict: Partial<Dict>) {
  return isActive(dict) && store.word.studyIndex >= 0 ? store.sdict : dict
}

function progress(dict: Partial<Dict>) {
  return getBookProgress(progressSource(dict))
}

function progressLabel(dict: Partial<Dict>) {
  const source = progressSource(dict)
  if (source.complete || (progress(dict) >= 100 && !!source.length)) return t('completed_label')
  return `${progress(dict)}%`
}

function firstChar(name?: string) {
  return Array.from(String(name || '?'))[0] || '?'
}
</script>

<template>
  <div v-if="variant === 'covers'" class="dict-cover-grid">
    <Book
      v-for="(dict, index) in list"
      :key="dict.id ?? index"
      :is-add="false"
      @click="emit('selectDict', { dict, index })"
      :quantifier="quantifier"
      :item="dict"
    />
  </div>

  <ul v-else class="dict-rows">
    <li v-for="(dict, index) in list" :key="dict.id ?? index" class="dict-row-item">
      <button
        type="button"
        class="dict-row"
        :id="`dict-${dict.id}`"
        :class="{ 'is-active': isActive(dict) }"
        :aria-current="isActive(dict) ? 'true' : undefined"
        @click="emit('selectDict', { dict, index })"
      >
        <span class="mini-cover" :class="`tone-${tone(dict)}`" aria-hidden="true">
          <span class="mini-cover__char">{{ firstChar(dict.name) }}</span>
          <span class="mini-cover__bar"><i :style="{ width: `${progress(dict)}%` }"></i></span>
        </span>

        <span class="dict-row__main">
          <span class="dict-row__title-line">
            <span class="dict-row__name">{{ dict.name }}</span>
            <span v-if="isActive(dict)" class="reading-badge">
              <i aria-hidden="true"></i>{{ t('reading_now') }}
            </span>
          </span>
          <span v-if="dict.description" class="dict-row__desc">{{ dict.description }}</span>
          <span class="dict-row__meta">
            <span class="mono">{{ formatCount(wordCount(dict)) }} {{ quantifier || t('word_unit') }}</span>
            <span v-if="dict.tags?.length" class="dict-row__tags">{{ dict.tags.slice(0, 3).join(' · ') }}</span>
          </span>
        </span>

        <span class="dict-row__side">
          <span class="dict-row__progress">{{ progressLabel(dict) }}</span>
          <span class="dict-row__action">
            <span>{{ isActive(dict) ? t('view_action') : t('select_action') }}</span>
            <IconFluentArrowRight16Regular aria-hidden="true" />
          </span>
        </span>
      </button>
    </li>
  </ul>
</template>

<style scoped lang="scss">
.dict-cover-grid {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
}

.dict-rows {
  list-style: none;
  margin: 0;
  padding: 0;
  border-top: 1px solid var(--hairline-soft);
}

.dict-row-item {
  border-bottom: 1px solid var(--hairline-soft);
}

.dict-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  box-sizing: border-box;
  width: 100%;
  min-height: 76px;
  margin: 0;
  padding: 12px 14px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink);
  font-family: var(--font-ui);
  text-align: left;
  cursor: pointer;
  transition:
    background-color 0.18s ease,
    box-shadow 0.18s ease;

  &:hover {
    background: var(--paper-raised);

    .dict-row__action {
      color: var(--green);
    }

    .mini-cover {
      transform: translateY(-2px);
    }
  }

  &.is-active {
    background: var(--green-wash);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--green) 24%, transparent);

    .dict-row__name {
      color: var(--green);
      font-weight: 600;
    }

    .dict-row__action {
      color: var(--green);
    }
  }
}

.mini-cover {
  position: relative;
  flex: 0 0 36px;
  width: 36px;
  height: 48px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--cover-border);
  border-radius: 2px 4px 4px 2px;
  background: var(--cover);
  box-shadow: 1px 2px 4px -2px rgba(20, 16, 11, 0.22);
  transition: transform 0.18s ease;

  --cover: var(--cover-neutral);
  --spine: var(--spine-neutral);

  &.tone-sage {
    --cover: var(--cover-sage);
    --spine: var(--spine-sage);
  }

  &.tone-ochre {
    --cover: var(--cover-ochre);
    --spine: var(--spine-ochre);
  }

  &.tone-slate {
    --cover: var(--cover-slate);
    --spine: var(--spine-slate);
  }

  &.tone-clay {
    --cover: var(--cover-clay);
    --spine: var(--spine-clay);
  }

  &.tone-neutral {
    --cover: var(--cover-neutral);
    --spine: var(--spine-neutral);
  }

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 4px;
    background: var(--cover-spine-overlay);
  }

  &::after {
    content: '';
    position: absolute;
    left: 4px;
    top: 0;
    bottom: 0;
    width: 1px;
    background: var(--cover-highlight);
  }
}

.mini-cover__char {
  padding-left: 4px;
  font-family: var(--font-serif);
  font-size: 14px;
  font-weight: 600;
  line-height: 1;
  color: var(--ink);
  opacity: 0.88;
}

.mini-cover__bar {
  position: absolute;
  left: 4px;
  right: 0;
  bottom: 0;
  height: 2px;
  background: var(--cover-progress-track);

  i {
    display: block;
    height: 100%;
    background: var(--spine);
  }
}

.dict-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.dict-row__title-line {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 10px;
  min-width: 0;
}

.dict-row__name {
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.35;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.reading-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--green-wash);
  color: var(--green);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.6;
  letter-spacing: 0.04em;

  i {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
  }
}

.dict-row__desc {
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
  color: var(--ink-soft);
  font-size: 12.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.dict-row__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px 12px;
  color: var(--ink-faint);
  font-size: 11.5px;
  line-height: 1.5;

  .mono {
    font-family: var(--font-mono);
    font-size: 11px;
    letter-spacing: 0.01em;
  }
}

.dict-row__tags {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.dict-row__side {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}

.dict-row__progress {
  min-width: 38px;
  text-align: right;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.5;
}

.dict-row__action {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 62px;
  justify-content: flex-end;
  color: var(--ink-soft);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
  transition: color 0.18s ease;

  svg {
    width: 14px;
    height: 14px;
  }
}

@media (max-width: 720px) {
  .dict-row {
    gap: 12px;
    min-height: 68px;
    padding: 10px 8px;
  }

  .mini-cover {
    flex-basis: 32px;
    width: 32px;
    height: 44px;
  }

  .dict-row__name {
    font-size: 16px;
  }

  .dict-row__desc {
    display: none;
  }

  .dict-row__progress {
    display: none;
  }

  .dict-row__side {
    gap: 4px;
  }

  .dict-row__action {
    min-width: 0;

    svg {
      width: 16px;
      height: 16px;
    }
  }
}
</style>
