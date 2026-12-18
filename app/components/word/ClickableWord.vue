<script setup lang="ts">
import { lookupWord } from '@/core/hooks/useWordLookup.ts'
import { usePlayWordAudio } from '@/core/hooks/sound.ts'

defineProps<{
  word: string
}>()

const playWordAudio = usePlayWordAudio()

function onClick(e: MouseEvent, word: string) {
  lookupWord(e, word, playWordAudio)
}
</script>

<template>
  <span class="clickable-word" @click="onClick($event, word)">{{ word }}</span>
</template>

<style scoped lang="scss">
.clickable-word {
  cursor: pointer;
  border-radius: 3px;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--green-wash);
    color: var(--ink);
  }
}
</style>
