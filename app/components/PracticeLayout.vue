<script setup lang="ts">
import { useSettingStore } from '@/core/stores/setting'

const settingStore = useSettingStore()
withDefaults(
  defineProps<{
    panelLeft: string
    variant?: 'words' | 'articles'
  }>(),
  {
    variant: 'articles',
  }
)
</script>

<template>
  <div
    class="practice-layout"
    :class="[
      `practice-layout--${variant}`,
      {
        'footer-hide': !settingStore.showToolbar,
        'has-inline-panel': settingStore.showPanel,
      },
    ]"
  >
    <div class="wrap" id="PracticeArea">
      <slot name="practice"></slot>
    </div>
    <div
      class="panel-wrap"
      :class="{ 'has-panel': settingStore.showPanel, 'is-hidden': !settingStore.showPanel }"
      :style="{ left: panelLeft }"
      @click.self="settingStore.showPanel = false"
    >
      <slot name="panel"></slot>
    </div>
    <div class="footer-wrap">
      <slot name="footer"></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.practice-layout {
  display: flex;
  justify-content: center;
  position: relative;
}

.wrap {
  transition: all var(--anim-time);
}

.footer-hide {
  .footer-wrap {
    bottom: -6rem;
  }
}

.footer-wrap {
  position: fixed;
  bottom: calc(env(safe-area-inset-bottom, 0px));
  transition: all var(--anim-time);
  z-index: 999;
}

.panel-wrap {
  position: fixed;
  top: 0.8rem;
  z-index: 1;
  height: calc(100vh - 1.8rem);
}

/* ───────── Word practice: quiet focus canvas ───────── */
.practice-layout--words {
  --panel-width: 20rem;
  --practice-gap: 24px;
  --practice-panel-space: calc(var(--panel-width) + 16px + var(--practice-gap));
  box-sizing: border-box;
  height: 100vh;
  min-height: 0;
  overflow: hidden;
  background: var(--paper);
  color: var(--ink);

  .wrap {
    flex: 0 0 min(50rem, 100%);
    width: min(50rem, 100%);
    height: 100%;
    min-width: 0;
    overflow-y: auto;
    overflow-x: hidden;
    scrollbar-width: thin;
    transition: none;
  }

  .panel-wrap {
    position: static;
    flex: 0 0 var(--practice-panel-space);
    width: var(--practice-panel-space);
    height: 100%;
    margin-left: var(--practice-gap);
    padding: 16px 16px 16px 0;
    box-sizing: border-box;
    transition: none;

    &.is-hidden {
      display: none;
    }

    :deep(.panel) {
      width: 100%;
      height: 100%;
    }
  }

  .footer-wrap {
    position: fixed;
    left: calc(50vw + var(--aside-width) / 2);
    bottom: max(16px, env(safe-area-inset-bottom, 0px));
    width: min(50rem, calc(100vw - var(--aside-width) - 48px));
    transform: translateX(-50%);
    transition:
      left 0.25s ease,
      bottom 0.25s ease;
    z-index: 900;
  }

  &.has-inline-panel .footer-wrap {
    left: calc(50vw + var(--aside-width) / 2 - (var(--practice-panel-space) + var(--practice-gap)) / 2);
  }

  &.footer-hide .footer-wrap {
    bottom: max(12px, env(safe-area-inset-bottom, 0px));
  }
}

/* ≤1439px: word panel becomes a paper sheet overlay */
@media (max-width: 1439px) {
  .practice-layout--words {
    .wrap {
      flex: 0 0 min(50rem, 100%);
    }

    .panel-wrap {
      position: fixed;
      inset: 0;
      left: 0 !important;
      right: 0 !important;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      width: auto;
      height: 100vh;
      margin: 0;
      padding: 16px;
      background: transparent;
      pointer-events: none;
      transition: background-color 0.2s ease;

      &.has-panel {
        background: var(--backdrop);
        pointer-events: auto;
      }

      &.is-hidden {
        display: flex;
      }

      :deep(.panel) {
        width: min(22rem, 100%);
        height: min(86vh, 680px);
        max-height: 680px;
        box-shadow: var(--shadow-dialog);
      }
    }
  }
}

@media (max-width: 1439px) and (min-width: 721px) {
  .practice-layout--words .footer-wrap,
  .practice-layout--words.has-inline-panel .footer-wrap {
    left: calc(50vw + var(--aside-width) / 2);
  }
}

@media (max-width: 768px) {
  .practice-layout--words {
    height: calc(100dvh - 58px);

    .wrap {
      flex: 0 0 100%;
      width: 100%;
    }

    .footer-wrap,
    &.has-inline-panel .footer-wrap {
      left: 50vw;
      bottom: max(10px, env(safe-area-inset-bottom, 0px));
      width: calc(100vw - 24px);
    }

    &.footer-hide .footer-wrap {
      bottom: max(8px, env(safe-area-inset-bottom, 0px));
    }
  }
}

@media (max-width: 720px) {
  .practice-layout--words .panel-wrap {
    align-items: flex-end;
    padding: 0;

    :deep(.panel) {
      width: 100%;
      height: min(86dvh, 680px);
      max-height: 680px;
      border-radius: 16px 16px 0 0;
      border-left: 0;
      border-right: 0;
      border-bottom: 0;
    }
  }
}

/* ───────── Article practice: preserve existing geometry ───────── */
.practice-layout--articles {
  .footer-hide {
    .footer-wrap {
      bottom: -6rem;
    }
  }
}

@media (max-width: 1439px) {
  .practice-layout--articles {
    .panel-wrap {
      position: fixed;
      top: 0;
      left: 0 !important;
      right: 0 !important;
      bottom: 0;
      height: 100vh;
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      box-sizing: border-box;
      pointer-events: none;

      &.has-panel {
        background: rgba(0, 0, 0, 0.5);
        pointer-events: auto;
      }

      &.is-hidden {
        display: flex;
      }
    }
  }
}

@media (max-width: 768px) {
  .practice-layout--articles {
    .wrap {
      height: calc(100vh - 6rem);
      width: 100vw;
      padding: 0 1rem;
      box-sizing: border-box;
    }

    .footer-hide {
      .wrap {
        height: calc(100vh - 2rem) !important;
      }

      .footer-wrap {
        bottom: calc(-8rem + env(safe-area-inset-bottom, 0px));
      }
    }

    .footer-wrap {
      bottom: calc(0.5rem + env(safe-area-inset-bottom, 0px));
      left: 0.5rem;
      right: 0.5rem;
      width: auto;
    }
  }
}

@media (max-width: 480px) {
  .practice-layout--articles {
    .wrap {
      height: calc(100vh - 5rem);
      padding: 0 0.5rem;
    }

    .footer-hide {
      .wrap {
        height: calc(100vh - 1.5rem) !important;
      }

      .footer-wrap {
        bottom: calc(-7rem + env(safe-area-inset-bottom, 0px));
      }
    }

    .footer-wrap {
      bottom: calc(0.3rem + env(safe-area-inset-bottom, 0px));
      left: 0.3rem;
      right: 0.3rem;
    }

    .panel-wrap {
      padding: 0.5rem;
      left: 0 !important;
      right: 0 !important;
    }
  }
}
</style>
