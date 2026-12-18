<script setup lang="ts">
import type { Word } from '@/core/types'
import { onMounted, watch } from 'vue'
import SentenceHightLightWord from './SentenceHightLightWord.vue'

const props = withDefaults(
  defineProps<{
    word: Word
    showFull: boolean
    posSpace?: boolean // 词性是否需要固定占位
  }>(),
  {
    posSpace: true,
  }
)

watch(
  () => props.word.trans,
  () => {
    init()
  }
)

let posList = $ref<{ pos: string; trans: { cn: string; frequency?: number }[]; totalFreq: number }[]>([])
let noposTrans = $ref<{ cn: string; frequency?: number }[]>([])

function init() {
  const trans = props.word.trans
  let posMap = new Map<string, { pos: string; cn: string; frequency?: number }[]>()
  let emptyPos: { cn: string; frequency?: number }[] = []
  trans.forEach(item => {
    if (!item.pos && !item.cn.includes('【名】') && !item.cn.includes('（人名）')) {
      emptyPos.push(item)
      return
    }
    if (item.cn.includes('【名】') || item.cn.includes('（人名）')) return
    if (!posMap.has(item.pos)) {
      posMap.set(item.pos, [])
    }
    posMap.get(item.pos)?.push(item)
  })
  let list = Array.from(posMap, ([pos, trans]) => ({ pos: pos, trans: trans, totalFreq: 0 }))
  list.forEach(pos => {
    let totalFreq = 0
    pos.trans = pos.trans.sort((a, b) => b.frequency - a.frequency)
    pos.trans.forEach((tran, _) => {
      if (tran.frequency) {
        totalFreq += tran.frequency
      }
    })
    pos.totalFreq = totalFreq
  })
  list = list.sort((a, b) => b.totalFreq - a.totalFreq)
  posList = list
  noposTrans = emptyPos
}

onMounted(() => {
  init()
})
</script>
<template>
  <div class="trans-list">
    <div v-if="noposTrans.length" class="trans-row trans-row--nopos">
      <span class="trans-body">
        <span v-for="tran in noposTrans" :key="tran.cn">
          <SentenceHightLightWord
            :class="['rare', 'uncommon', 'common'][tran.frequency ?? 2]"
            :text="tran.cn"
            :word="word.word"
            :dictation="!props.showFull"
            :high-light="false"
          />
        </span>
      </span>
    </div>
    <div v-for="pos in posList" :key="pos.pos" class="trans-row">
      <span class="trans-pos" :class="{ 'is-compact': !posSpace }">{{ pos.pos }}</span>
      <span class="trans-body">
        <span v-for="tran in pos.trans" :key="tran.cn">
          <SentenceHightLightWord
            :class="['rare', 'uncommon', 'common'][tran.frequency ?? 2]"
            :text="tran.cn"
            :word="word.word"
            :dictation="!props.showFull"
            :high-light="false"
          />
        </span>
      </span>
    </div>
  </div>
</template>
<style scoped lang="scss">
.trans-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  min-width: 0;
}

.trans-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
  line-height: 1.65;
}

.trans-pos {
  flex: 0 0 2.4em;
  color: var(--green);
  font-family: var(--font-en);
  font-size: 0.82em;
  font-style: italic;
  line-height: 1.8;

  &.is-compact {
    flex-basis: auto;
    padding-right: 2px;
  }
}

.trans-body {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  min-width: 0;
  color: var(--ink-soft);
  font-family: var(--font-serif);
  font-size: 0.92em;
  line-height: 1.65;
  overflow-wrap: anywhere;
}

.rare {
  opacity: 0.62;
  font-weight: 400;
}

.uncommon {
  opacity: 0.82;
  font-weight: 400;
}

.common {
  opacity: 1;
}
</style>
