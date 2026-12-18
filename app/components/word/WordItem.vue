<script setup lang="ts">
import type { Word } from '@/core/types'
import { usePlayWordAudio } from '@/core/hooks/sound.ts'
import { BaseIcon, VolumeIcon } from '@/base'
import { useWordOptions } from '@/core/hooks/dict.ts'
import { openWordCollectPicker } from '@/core/hooks/useWordCollectPicker.ts'
import TranslationList from './TranslationList.vue'

const props = withDefaults(
  defineProps<{
    item: Word
    showTranslate?: boolean
    showWord?: boolean
    showTransPop?: boolean
    showOption?: boolean
    showCollectIcon?: boolean
    showMarkIcon?: boolean
    index?: number
    active?: boolean
    disabled?: boolean
    excludeDictId?: string
    variant?: 'default' | 'desk'
    clickable?: boolean
    compact?: boolean
  }>(),
  {
    showTranslate: true,
    showWord: true,
    showTransPop: true,
    showOption: true,
    showCollectIcon: true,
    showMarkIcon: true,
    active: false,
    disabled: false,
    variant: 'default',
    clickable: false,
    compact: false,
  }
)

const emit = defineEmits<{
  click: [event: MouseEvent | KeyboardEvent]
}>()

const playWordAudio = usePlayWordAudio()

const { isWordCollect, toggleWordCollect, isWordSimple, toggleWordSimple } = useWordOptions()

function openCollectPicker(e: MouseEvent) {
  openWordCollectPicker(props.item, e.currentTarget as HTMLElement, {
    excludeDictId: props.excludeDictId || undefined,
  })
}

function onRowKeydown(e: KeyboardEvent) {
  if (!props.clickable || e.target !== e.currentTarget) return
  emit('click', e)
}
</script>

<template>
  <div
    v-if="variant === 'desk'"
    class="word-row"
    :class="{ 'is-active': active, 'is-disabled': disabled, 'is-clickable': clickable, 'is-compact': compact }"
    :role="clickable ? 'button' : undefined"
    :tabindex="clickable ? 0 : undefined"
    @click="emit('click', $event)"
    @keydown.enter.prevent="onRowKeydown"
    @keydown.space.prevent="onRowKeydown"
  >
    <div class="word-row__lead">
      <slot name="prefix" :item="item"></slot>
      <span v-if="index !== undefined" class="word-row__index">{{ index }}</span>
      <div class="word-row__body">
        <div class="word-row__title">
          <span class="word-row__word" :class="!showWord && 'word-shadow'">{{ item.word }}</span>
          <span v-if="item.phonetic0" class="word-row__phonetic" :class="!showWord && 'word-shadow'">
            {{ item.phonetic0 }}
          </span>
          <VolumeIcon class="word-row__volume" :title="$t('word_pronunciation')" @click="playWordAudio(item.word)" />
        </div>
        <div v-if="showTranslate" class="word-row__trans">
          <TranslationList :pos-space="false" :word="item" :showFull="showWord" />
        </div>
      </div>
    </div>

    <div v-if="showOption" class="word-row__actions" @click.stop>
      <slot name="suffix" :item="item"></slot>
      <BaseIcon
        v-if="showCollectIcon"
        :class="!isWordCollect(item) ? 'collect' : 'fill'"
        @click.stop="toggleWordCollect(item)"
        :title="!isWordCollect(item) ? $t('collect') : $t('uncollect')"
      >
        <IconFluentStar16Regular v-if="!isWordCollect(item)" />
        <IconFluentStar16Filled v-else />
      </BaseIcon>

      <BaseIcon
        v-if="showMarkIcon"
        :class="!isWordSimple(item) ? 'collect' : 'fill'"
        @click.stop="toggleWordSimple(item)"
        :title="!isWordSimple(item) ? $t('mark_mastered') : $t('unmark_mastered')"
      >
        <IconFluentCheckmarkCircle16Regular v-if="!isWordSimple(item)" />
        <IconFluentCheckmarkCircle16Filled v-else />
      </BaseIcon>
    </div>
  </div>

  <div v-else class="common-list-item" :class="{ active, disabled }">
    <div class="left">
      <slot name="prefix" :item="item"></slot>
      <div class="title-wrapper">
        <div class="item-title">
          <span class="default-item-index text-sm translate-y-0.5" v-if="index != undefined">{{ index }}.</span>
          <span class="word" :class="!showWord && 'word-shadow'">{{ item.word }}</span>
          <span class="phonetic text-gray" :class="!showWord && 'word-shadow'">{{ item.phonetic0 }}</span>
          <VolumeIcon class="volume" @click="playWordAudio(item.word)"></VolumeIcon>
        </div>
        <TranslationList :pos-space="false" :word="item" :showFull="showWord" v-if="showTranslate" />
      </div>
    </div>
    <div class="right" v-if="showOption">
      <slot name="suffix" :item="item"></slot>
      <BaseIcon
        v-if="showCollectIcon"
        :class="!isWordCollect(item) ? 'collect' : 'fill'"
        @click.stop="toggleWordCollect(item)"
        :title="!isWordCollect(item) ? $t('collect') : $t('uncollect')"
      >
        <IconFluentStar16Regular v-if="!isWordCollect(item)" />
        <IconFluentStar16Filled v-else />
      </BaseIcon>

      <BaseIcon
        v-if="showMarkIcon"
        :class="!isWordSimple(item) ? 'collect' : 'fill'"
        @click.stop="toggleWordSimple(item)"
        :title="!isWordSimple(item) ? $t('mark_mastered') : $t('unmark_mastered')"
      >
        <IconFluentCheckmarkCircle16Regular v-if="!isWordSimple(item)" />
        <IconFluentCheckmarkCircle16Filled v-else />
      </BaseIcon>
    </div>
  </div>
</template>

<style scoped lang="scss">
.word-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  box-sizing: border-box;
  width: 100%;
  padding: 10px 10px;
  border-radius: var(--radius-md);
  color: var(--ink);
  transition: background-color 0.15s ease;

  &.is-clickable {
    cursor: pointer;
  }

  &.is-clickable:hover {
    background: var(--paper-sunken);
  }

  &.is-active {
    background: var(--green-wash);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--green) 24%, transparent);

    .word-row__word {
      color: var(--green);
      font-weight: 600;
    }

    .word-row__index {
      color: var(--green);
      font-weight: 500;
    }

    .word-row__phonetic {
      color: color-mix(in srgb, var(--ink-faint) 82%, var(--green));
    }
  }

  &.is-disabled {
    opacity: 0.5;
  }
}

.word-row__lead {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.word-row__index {
  flex: 0 0 28px;
  padding-top: 3px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10.5px;
  line-height: 1.5;
  text-align: right;
}

.word-row__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.word-row__title {
  display: flex;
  align-items: baseline;
  flex-wrap: nowrap;
  gap: 2px 8px;
  min-width: 0;
}

.word-row__word {
  flex: 0 0 auto;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-en);
  font-size: 19px;
  font-weight: 500;
  line-height: 1.35;
  letter-spacing: -0.01em;
  color: var(--ink);
}

.word-row__phonetic {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.5;
  color: var(--ink-faint);
}

.word-row__volume {
  flex-shrink: 0;
  align-self: center;
  width: 26px !important;
  height: 26px !important;
  margin-left: -2px;
  color: var(--ink-faint);

  :deep(svg) {
    width: 15px;
    height: 15px;
  }

  &:hover {
    color: var(--green);
  }
}

.word-row__trans {
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;

  :deep(.pos) {
    min-width: auto;
    padding-right: 4px;
    font-family: var(--font-en);
    font-style: italic;
    font-size: 12.5px;
    color: var(--green);
  }
}

.word-row.is-compact {
  .word-row__title {
    flex-wrap: wrap;
    row-gap: 1px;
  }

  .word-row__volume {
    order: 1;
  }

  .word-row__phonetic {
    order: 2;
    flex: 1 0 100%;
    overflow: visible;
    text-overflow: clip;
    white-space: nowrap;
    font-size: 10.5px;
    line-height: 1.45;
  }

  .word-row__actions {
    margin-top: -2px;
  }
}

.word-row__actions {
  display: flex;
  align-items: center;
  gap: 0;
  flex-shrink: 0;

  :deep(.icon-wrapper) {
    width: 30px;
    height: 30px;
  }

  :deep(svg) {
    width: 16px;
    height: 16px;
  }
}

@media (max-width: 720px) {
  .word-row {
    padding: 10px 6px;
  }

  .word-row__actions :deep(.icon-wrapper) {
    width: 40px;
    height: 40px;
  }
}

.default-item-index {
  color: var(--ink-faint);
}
</style>
