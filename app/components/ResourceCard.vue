<script setup lang="ts">
import type { Resource } from '@/core/types'

defineProps<{
  resource: Resource
}>()

const emit = defineEmits(['openLink'])

function toneClass(difficulty?: string) {
  if (!difficulty) return 'tone-neutral'
  if (['入门', '基础'].includes(difficulty)) return 'tone-green'
  if (['进阶', '中级'].includes(difficulty)) return 'tone-amber'
  if (['高级', '全级别'].includes(difficulty)) return 'tone-red'
  return 'tone-neutral'
}
</script>

<template>
  <article class="resource-card" :class="{ 'resource-card--list': resource.type === 'list' }">
    <template v-if="resource.type !== 'list'">
      <header class="resource-card__head">
        <h3 class="resource-card__title">{{ resource.name }}</h3>
        <span v-if="resource.difficulty" class="resource-tag" :class="toneClass(resource.difficulty)">
          {{ resource.difficulty }}
        </span>
      </header>

      <dl class="resource-meta" v-if="resource.author || resource.features || resource.suitable || resource.description">
        <div v-if="resource.author" class="resource-meta__row">
          <dt>{{ $t('author') }}</dt>
          <dd>{{ resource.author }}</dd>
        </div>
        <div v-if="resource.features" class="resource-meta__row">
          <dt>{{ $t('features') }}</dt>
          <dd>{{ resource.features }}</dd>
        </div>
        <div v-if="resource.suitable" class="resource-meta__row">
          <dt>{{ $t('suitable_for') }}</dt>
          <dd>{{ resource.suitable }}</dd>
        </div>
        <div v-if="resource.description" class="resource-meta__row">
          <dt>{{ $t('description') }}</dt>
          <dd>{{ resource.description }}</dd>
        </div>
      </dl>

      <footer class="resource-card__foot" v-if="resource.link">
        <button type="button" class="resource-link" @click="emit('openLink', resource.link)">
          {{ $t('open_link') }}
          <IconFluentArrowRight16Regular width="15" aria-hidden="true" />
        </button>
      </footer>
    </template>

    <template v-else>
      <div v-for="item in resource.children" :key="item.name" class="resource-child">
        <div class="resource-child__main">
          <div class="resource-child__head">
            <span class="resource-child__name">{{ item.name }}</span>
            <span v-if="item.difficulty" class="resource-tag" :class="toneClass(item.difficulty)">{{ item.difficulty }}</span>
          </div>
          <div v-if="item.author" class="resource-child__desc">{{ $t('author') }} · {{ item.author }}</div>
          <div v-if="item.features" class="resource-child__desc">{{ item.features }}</div>
          <div v-if="item.suitable" class="resource-child__desc">{{ item.suitable }}</div>
          <div v-if="item.description" class="resource-child__desc">{{ item.description }}</div>
        </div>
      </div>
    </template>
  </article>
</template>

<style scoped lang="scss">
.resource-card {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  padding: 18px 18px 14px;
  background: var(--paper-raised);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  color: var(--ink);

  &--list {
    padding: 4px 18px;
  }

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
  }

  &__title {
    margin: 0;
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 17px;
    font-weight: 600;
    line-height: 1.45;
  }

  &__foot {
    display: flex;
    justify-content: flex-start;
    margin-top: auto;
    padding-top: 14px;
  }
}

.resource-tag {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 2px 8px;
  border: 1px solid var(--hairline);
  border-radius: 999px;
  font-family: var(--font-ui);
  font-size: 10.5px;
  line-height: 1.5;
  white-space: nowrap;

  &.tone-green {
    color: var(--green);
    background: var(--green-wash);
    border-color: color-mix(in srgb, var(--green) 22%, transparent);
  }

  &.tone-amber {
    color: var(--amber);
    background: var(--amber-wash);
    border-color: color-mix(in srgb, var(--amber) 22%, transparent);
  }

  &.tone-red {
    color: var(--red);
    background: var(--red-wash);
    border-color: color-mix(in srgb, var(--red) 22%, transparent);
  }

  &.tone-neutral {
    color: var(--ink-faint);
    background: var(--paper);
  }
}

.resource-meta {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;

  &__row {
    display: grid;
    grid-template-columns: 54px minmax(0, 1fr);
    gap: 8px;
    font-size: 12.5px;
    line-height: 1.65;

    dt {
      color: var(--ink-faint);
      font-size: 11px;
      line-height: 1.9;
    }

    dd {
      margin: 0;
      color: var(--ink-soft);
      overflow-wrap: anywhere;
    }
  }
}

.resource-link {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 32px;
  padding: 0;
  border: 0;
  border-bottom: 1px solid transparent;
  background: transparent;
  color: var(--green);
  font-family: var(--font-ui);
  font-size: 12.5px;
  line-height: 1.4;
  cursor: pointer;
  transition: border-color 0.15s ease;

  &:hover {
    border-bottom-color: var(--green);
  }
}

.resource-child {
  padding: 12px 0;
  border-bottom: 1px solid var(--hairline-soft);

  &:last-child {
    border-bottom: 0;
  }

  &__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
  }

  &__name {
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 14.5px;
    font-weight: 600;
    line-height: 1.55;
  }

  &__desc {
    margin-top: 2px;
    color: var(--ink-soft);
    font-size: 12px;
    line-height: 1.65;
  }
}

@media (max-width: 720px) {
  .resource-link {
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .resource-link {
    transition-duration: 0.01ms;
  }
}
</style>
