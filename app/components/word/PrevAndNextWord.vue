<script setup lang="ts">
import type { Word } from '@/core/types/types.ts'
import type { PracticeData } from '@/core/composables/practice-words/practice-word-session.ts'
import { ShortcutKey } from '@/core'
import { Tooltip } from '@/base'
import { useSettingStore } from '@/core/stores/setting.ts'

const props = defineProps<{
  data: PracticeData
  isWordMasked: boolean
}>()

const emit = defineEmits<{
  prev: []
  next: [val: boolean]
  openNotice: []
}>()

const prevWord: Word | null = $computed(() => {
  return props.data.words?.[props.data.index - 1] ?? null
})
const nextWord: Word | null = $computed(() => {
  return props.data.words?.[props.data.index + 1] ?? null
})

const settingStore = useSettingStore()
</script>

<template>
  <div class="prev-next" v-if="settingStore.showNearWord">
    <div class="prev-next__side prev-next__side--prev">
      <Tooltip v-if="prevWord" :title="`${$t('previous_word')}(${settingStore.shortcutKeyMap[ShortcutKey.Previous]})`">
        <button type="button" class="word-nav" @click="emit('prev')">
          <IconFluentArrowLeft16Regular class="word-nav__arrow" aria-hidden="true" />
          <span class="word-nav__word">{{ prevWord.word }}</span>
        </button>
      </Tooltip>
    </div>

    <button
      v-if="settingStore.showConflictNotice2"
      type="button"
      class="conflict-link"
      @click="emit('openNotice')"
    >
      <IconFluentQuestionCircle20Regular aria-hidden="true" />
      <span>{{ $t('cannot_type_short') }}</span>
    </button>
    <span v-else class="prev-next__spacer" aria-hidden="true"></span>

    <div class="prev-next__side prev-next__side--next">
      <Tooltip v-if="nextWord" :title="`${$t('next_word')}(${settingStore.shortcutKeyMap[ShortcutKey.Next]})`">
        <button type="button" class="word-nav" @click="emit('next', false)">
          <span class="word-nav__word" :class="isWordMasked && 'word-shadow'">{{ nextWord.word }}</span>
          <IconFluentArrowRight16Regular class="word-nav__arrow" aria-hidden="true" />
        </button>
      </Tooltip>
    </div>
  </div>
</template>

<style scoped lang="scss">
.prev-next {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 40px;
  padding: 0 4px;
  box-sizing: border-box;
}

.prev-next__side {
  min-width: 0;
  display: flex;
  align-items: center;

  &--next {
    justify-content: flex-end;
  }
}

.word-nav {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  max-width: 100%;
  margin: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-en);
  font-size: 14px;
  line-height: 1.4;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    color: var(--ink);
    background: var(--paper-sunken);
  }

  &__word {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__arrow {
    flex-shrink: 0;
    width: 16px;
    height: 16px;
  }
}

.conflict-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  font-family: var(--font-ui);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  svg {
    width: 14px;
    height: 14px;
  }

  &:hover {
    color: var(--green);
    background: var(--paper-sunken);
  }
}

@media (max-width: 768px) {
  .prev-next {
    display: none;
  }
}
</style>
