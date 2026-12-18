<template>
  <div class="stage-progress" :class="{ 'is-compact': compact }" role="progressbar" aria-label="progress">
    <template v-for="(stage, stageIndex) in props.stages" :key="stageIndex">
      <template v-if="stage?.children?.length && stage.active">
        <div class="stage-group" :style="{ flex: `${Math.max(stage.ratio, 1)} 1 0%` }">
          <template v-for="(child, childIndex) in stage.children" :key="childIndex">
            <Tooltip :title="child.name">
              <span class="stage-seg" :style="{ flex: `${Math.max(child.ratio, 1)} 1 0%` }">
                <i
                  class="stage-fill"
                  :class="{ 'is-active': child.active }"
                  :style="{ width: `${clamp(child.percentage)}%` }"
                ></i>
              </span>
            </Tooltip>
          </template>
        </div>
      </template>
      <template v-else>
        <Tooltip :title="stage.name">
          <span class="stage-seg" :style="{ flex: `${Math.max(stage.ratio, 1)} 1 0%` }">
            <i
              class="stage-fill"
              :class="{ 'is-active': stage.active && props.stages.length > 1 }"
              :style="{ width: `${clamp(stage.percentage)}%` }"
            ></i>
          </span>
        </Tooltip>
      </template>
    </template>
  </div>
</template>
<script setup lang="ts">
import { Tooltip } from '@/base'

const props = withDefaults(
  defineProps<{
    stages: {
      name: string
      active?: boolean
      percentage: number
      ratio: number
      children: {
        active: boolean
        name: string
        percentage: number
        ratio: number
      }[]
    }[]
    compact?: boolean
  }>(),
  {
    compact: false,
  }
)

function clamp(value: number) {
  return Math.min(100, Math.max(0, Number(value) || 0))
}
</script>
<style scoped lang="scss">
.stage-progress {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  height: 4px;
}

.stage-group {
  display: flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
  height: 100%;
}

.stage-seg {
  position: relative;
  display: block;
  min-width: 4px;
  height: 100%;
  overflow: hidden;
  border-radius: 999px;
  background: var(--paper-sunken);

  .stage-fill {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--green-muted);
    transition: width 0.3s ease;

    &.is-active {
      background: var(--green);
    }
  }
}

.stage-progress.is-compact {
  height: 6px;
  gap: 5px;

  .stage-fill {
    background: var(--ink-faint);
  }

  .stage-fill.is-active {
    background: var(--green);
  }
}
</style>
