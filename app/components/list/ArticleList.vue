<script setup lang="ts">
import type { Article } from '@/core/types'
import BaseList from './BaseList.vue'
import { BaseIcon, BaseInput } from '@/base'
import { useArticleOptions } from '@/core/hooks/dict.ts'

interface IProps {
  list: Article[]
  showTranslate?: boolean
  showDesc?: boolean
}

const props = withDefaults(defineProps<IProps>(), {
  list: () => [] as Article[],
  showTranslate: true,
  showDesc: false,
})

const emit = defineEmits<{
  click: [val: { item: Article; index: number }]
}>()

let searchKey = $ref('')
let localList = $computed(() => {
  if (searchKey) {
    //把搜索内容，分词之后，判断是否有这个词，比单纯遍历包含体验更好
    let t = searchKey.toLowerCase()
    let strings = t.split(' ').filter(v => v)
    let res = props.list.filter((item: Article) => {
      return strings.some(value => {
        return item.title.toLowerCase().includes(value) || item.titleTranslate.toLowerCase().includes(value)
      })
    })
    try {
      let d = Number(t)
      //如果是纯数字，把那一条加进去，下标要判断showDesc
      if (!isNaN(d)) {
        const idx = d + (props.showDesc ? 0 : -1)
        if (idx >= 0 && idx < props.list.length) {
          const item = props.list[idx]
          if (!res.includes(item)) {
            res.push(item)
          }
        }
      }
    } catch (err) {}
    return res.sort((a: Article, b: Article) => {
      //使完整包含的条目更靠前
      const aMatch = a.title.toLowerCase().includes(t)
      const bMatch = b.title.toLowerCase().includes(t)

      if (aMatch && !bMatch) return -1 // a 靠前
      if (!aMatch && bMatch) return 1 // b 靠前
      return 0 // 都匹配或都不匹配，保持原顺序
    }).map((item: Article) => ({
      ...item,
      _origIndex: props.list.findIndex((v: Article) => v.id === item.id),
    }))
  } else {
    return props.list
  }
})

const listRef: any = $ref(null as any)

function scrollToBottom() {
  listRef?.scrollToBottom()
}

function scrollToItem(index: number) {
  listRef?.scrollToItem(index)
}
const { isArticleCollect, toggleArticleCollect } = useArticleOptions()

defineExpose({ scrollToBottom, scrollToItem })
</script>

<template>
  <div class="list">
    <div class="search">
      <BaseInput clearable v-model="searchKey" :placeholder="$t('search_article_placeholder')">
        <template #subfix>
          <IconFluentSearch20Regular class="search-icon" aria-hidden="true" />
        </template>
      </BaseInput>
    </div>
    <BaseList ref="listRef" gutter="symmetric" @click="(e: any) => emit('click', e)" :list="localList" v-bind="$attrs">
      <template v-slot="{ item, index, active }">
        <div class="article-row" :class="{ 'is-active': active }" :aria-current="active ? 'true' : undefined">
          <div class="article-row__main">
            <div class="article-row__head">
              <span class="article-row__index">
                {{
                  item.id == -1
                    ? '—'
                    : (searchKey ? item._origIndex! + (showDesc ? 0 : 1) : index - (showDesc ? 1 : 0)) + '.'
                }}
              </span>
              <span class="article-row__title">{{ item.title }}</span>
            </div>
            <div class="article-row__translate" v-if="item.titleTranslate && showTranslate">
              {{ item.titleTranslate }}
            </div>
          </div>
          <div class="article-row__actions">
            <BaseIcon
              :class="!isArticleCollect(item) ? 'collect' : 'fill'"
              @click.stop="toggleArticleCollect(item)"
              :title="!isArticleCollect(item) ? $t('collect') : $t('uncollect')"
            >
              <IconFluentStar16Regular v-if="!isArticleCollect(item)" aria-hidden="true" />
              <IconFluentStar16Filled v-else aria-hidden="true" />
            </BaseIcon>
          </div>
        </div>
      </template>
    </BaseList>
  </div>
</template>

<style scoped lang="scss">
.list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
}

.search {
  box-sizing: border-box;
  width: 100%;
  padding: 0 8px;

  :deep(.base-input) {
    min-height: 36px;
    background: var(--paper);
  }
}

.search-icon {
  width: 16px;
  height: 16px;
  color: var(--ink-faint);
}

.article-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  box-sizing: border-box;
  width: 100%;
  padding: 10px 10px;
  border-radius: var(--radius-md);
  color: var(--ink);
  transition:
    background-color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    background: var(--paper-sunken);
  }

  &.is-active {
    background: var(--green-wash);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--green) 24%, transparent);

    .article-row__title {
      color: var(--green);
      font-weight: 600;
    }

    .article-row__index {
      color: var(--green);
    }
  }
}

.article-row__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.article-row__head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.article-row__index {
  flex: 0 0 26px;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 10px;
  line-height: 1.9;
  text-align: right;
}

.article-row__title {
  flex: 1;
  min-width: 0;
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 15px;
  font-weight: 500;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.article-row__translate {
  padding-left: 34px;
  color: var(--ink-soft);
  font-family: var(--font-ui);
  font-size: 12px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.article-row__actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;

  :deep(.icon-wrapper) {
    width: 30px;
    height: 30px;
    color: var(--ink-faint);
  }

  :deep(svg) {
    width: 15px;
    height: 15px;
  }

  :deep(.fill) {
    color: var(--green);
  }
}

@media (max-width: 720px) {
  .search {
    padding: 0;
  }

  .article-row {
    padding: 10px 8px;
  }

  .article-row__actions :deep(.icon-wrapper) {
    width: 40px;
    height: 40px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .article-row {
    transition-duration: 0.01ms;
  }
}
</style>
