<script setup lang="ts">
import type { Dict } from '@/core/types'
import { Checkbox } from '@/base'
import { withAppBaseURL } from '@/core/utils/base-url'
import { useBaseStore } from '@/core/stores/base.ts'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

interface IProps {
  item?: Partial<Dict>
  quantifier?: string
  isAdd: boolean
  showCheckbox?: boolean
  checked?: boolean
  selected?: boolean
  showProgress?: boolean
  isUser?: boolean //是否是用户的词典
  addLabel?: string
}

const props = withDefaults(defineProps<IProps>(), {
  showProgress: true,
  isUser: false,
  addLabel: '',
})

const emit = defineEmits<{
  check: []
  click: []
}>()

const store = useBaseStore()

const isActive = computed(() => {
  const item = props.item
  if (!item?.id) return false
  const itemIds = [item.id, item.enName].filter(Boolean).map(String)
  const matches = (current?: Partial<Dict> | null) => {
    if (!current?.id) return false
    return [current.id, current.enName].filter(Boolean).some(value => itemIds.includes(String(value)))
  }
  const wordCurrent = store.word.studyIndex >= 0 ? store.sdict : null
  const articleCurrent = store.article.studyIndex >= 0 ? store.sbook : null
  return matches(wordCurrent) || matches(articleCurrent)
})

const progress = computed(() => {
  const total = Number(props.item?.length) || 0
  if (total <= 0) return 0
  if (props.item?.complete) return 100
  const value = Number((((Number(props.item?.lastLearnIndex) || 0) / total) * 100).toFixed())
  return Math.min(100, Math.max(0, value))
})

const progressLabel = computed(() => {
  if (props.item?.complete || (progress.value >= 100 && !!props.item?.length)) return t('completed_label')
  return `${progress.value}%`
})

const coverSrc = computed(() => {
  return props.item?.cover ? withAppBaseURL(props.item.cover) : ''
})

const coverTone = computed(() => {
  if (isActive.value) return 'sage'
  const item = props.item
  const systemTone: Record<string, string> = {
    wordCollect: 'ochre',
    wordWrong: 'clay',
    wordKnown: 'slate',
    articleCollect: 'slate',
  }
  const identity = String(item?.enName ?? item?.id ?? '')
  if (systemTone[identity]) return systemTone[identity]
  const keys = ['ochre', 'slate', 'clay', 'neutral', 'sage'] as const
  const seed = String(item?.id ?? item?.enName ?? item?.name ?? '')
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0
  }
  return keys[hash % keys.length]
})

const coverLabel = computed(() => {
  const item = props.item
  if (!item) return 'WORDS'
  const systemLabels: Record<string, string> = {
    wordCollect: 'COLLECT',
    wordWrong: 'WRONG',
    wordKnown: 'KNOWN',
    articleCollect: 'SAVED',
  }
  const systemIdentity = String(item.enName ?? item.id ?? '')
  if (systemLabels[systemIdentity]) return systemLabels[systemIdentity]
  if (item.system) return 'SELF'
  if (item.custom) return 'CUSTOM'
  const raw = item.enName || item.category || ''
  return raw.toUpperCase().replace(/[-_]+/g, ' ').slice(0, 10) || 'WORDS'
})

const coverAriaLabel = computed(() => {
  const item = props.item
  if (!item) return ''
  const total = Number(item.length) || 0
  const learned = Number(item.lastLearnIndex) || 0
  const parts = [item.name || '']
  if (total > 0) parts.push(`${learned} / ${total} ${props.quantifier || ''}`.trim())
  if (isActive.value) parts.push(t('reading_now'))
  return parts.filter(Boolean).join(' · ')
})

function handleClick(e: MouseEvent) {
  if (props.showCheckbox) {
    e.stopPropagation()
    emit('check')
  } else {
    emit('click')
  }
}
</script>

<template>
  <div
    v-if="!isAdd"
    :id="`dict-${item?.id}`"
    class="book-item"
    :class="[
      `tone-${coverTone}`,
      {
        'is-active': isActive,
        'is-selected': selected || checked,
        'is-checkable': showCheckbox,
        'has-image': !!item?.cover,
      },
    ]"
  >
    <button
      type="button"
      class="book-cover"
      :aria-label="coverAriaLabel"
      :aria-pressed="showCheckbox ? checked : undefined"
      @click="handleClick"
    >
      <img v-if="item?.cover" class="book-cover-img" :src="coverSrc" alt="" />
      <template v-if="!item?.cover">
        <div class="book-top">
          <span v-if="isActive" class="book-flag">
            <i class="book-flag__dot" aria-hidden="true"></i>{{ $t('reading_now') }}
          </span>
          <span v-else class="book-cat">{{ coverLabel }}</span>
        </div>
        <div class="book-name">{{ item?.name }}</div>
        <div class="book-bottom" v-if="showProgress">
          <div class="book-progress" aria-hidden="true"><i :style="{ width: `${progress}%` }"></i></div>
          <div class="book-meta">{{ progressLabel }}</div>
        </div>
      </template>
      <template v-else>
        <div class="book-top">
          <span v-if="isActive" class="book-flag book-flag--chip">
            <i class="book-flag__dot" aria-hidden="true"></i>{{ $t('reading_now') }}
          </span>
          <span v-else class="book-cat book-cat--chip">{{ coverLabel }}</span>
        </div>
        <div class="book-bottom book-bottom--overlay" v-if="showProgress">
          <div class="book-progress" aria-hidden="true"><i :style="{ width: `${progress}%` }"></i></div>
          <div class="book-meta">{{ progressLabel }}</div>
        </div>
      </template>
    </button>
    <div v-if="showCheckbox" class="book-check" @click.stop>
      <Checkbox :model-value="checked" @update:model-value="emit('check')" />
    </div>
  </div>

  <button v-else type="button" class="book-add" id="no-book" :aria-label="addLabel || 'Add'" @click="handleClick">
    <slot name="add">
      <IconFluentAdd20Regular class="book-add__icon" aria-hidden="true" />
      <span v-if="addLabel" class="book-add__label">{{ addLabel }}</span>
    </slot>
  </button>
</template>

<style scoped lang="scss">
.book-item {
  --cover: var(--cover-neutral);
  --spine: var(--spine-neutral);
  position: relative;
  flex: 0 0 128px;
  width: 128px;
  display: flex;
  flex-direction: column;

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
}

.book-cover {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-sizing: border-box;
  width: 100%;
  height: 176px;
  margin: 0;
  padding: 15px 14px 13px 19px;
  overflow: hidden;
  appearance: none;
  text-align: left;
  font-family: var(--font-ui);
  color: var(--ink);
  background: var(--cover);
  border: 1px solid var(--cover-border);
  border-radius: 2px 6px 6px 2px;
  box-shadow: var(--cover-shadow);
  cursor: pointer;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    z-index: 2;
    width: 6px;
    background: var(--cover-spine-overlay);
  }

  &::after {
    content: '';
    position: absolute;
    left: 6px;
    top: 0;
    bottom: 0;
    z-index: 2;
    width: 1px;
    background: var(--cover-highlight);
  }

  &:hover {
    transform: translateY(-4px);
    box-shadow: var(--cover-shadow-hover);
  }

  &:active {
    transform: translateY(-2px);
  }

  &:focus-visible {
    outline: 2px solid var(--green);
    outline-offset: 3px;
  }
}

.book-cover-img {
  position: absolute;
  inset: 0;
  z-index: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 1px 5px 5px 1px;
}

.book-item.has-image .book-cover {
  padding: 10px 10px 10px 14px;
}

.book-top {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 16px;
  padding-left: 1px;
}

.book-flag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 500;
  line-height: 1.4;
  letter-spacing: 0.08em;
  color: var(--spine);
  white-space: nowrap;

  &__dot {
    width: 4px;
    height: 4px;
    border-radius: 50%;
    background: currentColor;
  }

  &--chip {
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--paper-raised);
    color: var(--green);
    box-shadow: 0 1px 2px rgba(20, 16, 11, 0.12);
  }
}

.book-cat {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-mono);
  font-size: 9.5px;
  line-height: 1.4;
  letter-spacing: 0.06em;
  color: var(--ink-soft);

  &--chip {
    padding: 2px 6px;
    border-radius: 999px;
    background: var(--paper-raised);
    box-shadow: 0 1px 2px rgba(20, 16, 11, 0.12);
    font-size: 9px;
  }
}

.book-name {
  position: relative;
  z-index: 1;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 4.5em;
  padding-left: 1px;
  font-family: var(--font-serif);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.48;
  letter-spacing: 0.01em;
  color: var(--ink);
  overflow-wrap: anywhere;
}

.book-bottom {
  position: relative;
  z-index: 1;
  padding-left: 1px;

  &--overlay {
    box-sizing: border-box;
    padding: 6px 8px;
    margin-top: auto;
    background: var(--paper-raised);
    border: 1px solid var(--hairline-soft);
    border-radius: 6px;
    box-shadow: 0 1px 2px rgba(20, 16, 11, 0.08);
  }
}

.book-progress {
  height: 3px;
  margin-bottom: 7px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--cover-progress-track);

  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--spine);
    transition: width 0.3s ease;
  }
}

.has-image .book-progress {
  background: var(--paper-sunken);
}

.book-meta {
  display: flex;
  justify-content: flex-end;
  font-family: var(--font-mono);
  font-size: 9.5px;
  line-height: 1.4;
  color: var(--ink-soft);
}

.book-item.is-active .book-cover {
  outline: 1px solid var(--green);
  outline-offset: 2px;
}

.book-item.is-selected .book-cover {
  outline: 2px solid var(--green);
  outline-offset: 2px;
}

.book-check {
  position: absolute;
  top: 9px;
  left: 12px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 5px;
  border: 1px solid var(--hairline);
  border-radius: 6px;
  background: var(--paper-raised);
  box-shadow: 0 1px 2px rgba(20, 16, 11, 0.1);
}

.book-item.is-checkable {
  .book-top {
    opacity: 0;
  }

  .book-check {
    display: inline-flex;
  }
}

.book-item:not(.is-checkable) .book-check {
  display: none;
}

.book-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  flex: 0 0 108px;
  width: 108px;
  height: 176px;
  margin: 0;
  padding: 8px;
  border: 1px dashed var(--hairline);
  border-radius: 4px;
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    color 0.18s ease,
    background-color 0.18s ease;

  &:hover {
    border-color: var(--green);
    color: var(--green);
    background: var(--paper-raised);
  }

  &__icon {
    width: 20px;
    height: 20px;
  }
}

@media (max-width: 720px) {
  .book-item {
    flex-basis: 118px;
    width: 118px;
  }

  .book-cover {
    height: 166px;
  }

  .book-add {
    flex-basis: 96px;
    width: 96px;
    height: 166px;
  }
}
</style>
