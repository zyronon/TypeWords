<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import BaseButton from './BaseButton.vue'

type TitleItemType = 'normal' | 'bold' | 'red' | 'redBold'
type TitleItem = { text: string; type?: TitleItemType }

const props = withDefaults(
  defineProps<{
    title?: string | TitleItem[]
    disabled?: boolean
  }>(),
  {
    title: '',
    disabled: false,
  }
)

const emit = defineEmits(['confirm'])

const show = ref(false)
const triggerRef = ref<HTMLElement | null>(null)
const tipRef = ref<HTMLElement | null>(null)

const titleItems = computed<TitleItem[]>(() => {
  if (typeof props.title === 'string') return [{ text: props.title, type: 'normal' }]
  return Array.isArray(props.title) ? props.title : []
})

function titleItemClass(type?: TitleItemType) {
  switch (type) {
    case 'bold':
      return 'is-bold'
    case 'red':
      return 'is-red'
    case 'redBold':
      return 'is-red is-bold'
    default:
      return ''
  }
}

function getTriggerElement(): HTMLElement | null {
  const wrapper = triggerRef.value
  if (!wrapper) return null
  return (wrapper.firstElementChild as HTMLElement | null) || wrapper
}

function positionTip() {
  const tip = tipRef.value
  const trigger = getTriggerElement()
  if (!tip || !trigger) return
  const rect = trigger.getBoundingClientRect()
  const tipRect = tip.getBoundingClientRect()
  const gap = 8
  const padding = 8
  const maxLeft = Math.max(padding, window.innerWidth - tipRect.width - padding)
  const centeredLeft = rect.left + rect.width / 2 - tipRect.width / 2
  const left = Math.min(Math.max(centeredLeft, padding), maxLeft)
  let top = rect.top - tipRect.height - gap
  if (top < padding) top = rect.bottom + gap
  const maxTop = Math.max(padding, window.innerHeight - tipRect.height - padding)
  tip.style.left = `${left}px`
  tip.style.top = `${Math.min(Math.max(top, padding), maxTop)}px`
}

function close(restoreFocus = false) {
  if (!show.value) return
  const shouldRestore = restoreFocus || !!tipRef.value?.contains(document.activeElement)
  show.value = false
  if (shouldRestore) {
    nextTick(() => getTriggerElement()?.focus({ preventScroll: true }))
  }
}

function showPop(e: MouseEvent) {
  if (props.disabled) {
    emit('confirm')
    return
  }
  e?.stopPropagation()
  show.value = true
  const fromKeyboard = e?.detail === 0
  nextTick(() => {
    positionTip()
    if (fromKeyboard) {
      tipRef.value?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    }
  })
}

function confirm() {
  show.value = false
  emit('confirm')
  nextTick(() => getTriggerElement()?.focus({ preventScroll: true }))
}

function cancel() {
  close(true)
}

function onDocumentClick(e: MouseEvent) {
  if (!show.value) return
  const target = e.target as Node | null
  if (target && (tipRef.value?.contains(target) || triggerRef.value?.contains(target))) return
  close(false)
}

function onDocumentKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    close(true)
  }
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onDocumentKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onDocumentKeydown)
})
</script>

<template>
  <div ref="triggerRef" class="pop-confirm" @click="showPop">
    <slot></slot>
    <Teleport to="body">
      <Transition name="pop-confirm-fade">
        <div
          v-if="show"
          ref="tipRef"
          class="pop-confirm-content"
          role="alertdialog"
          aria-modal="false"
          :aria-label="titleItems.map(item => item.text).join(' ')"
          @click.stop
        >
          <div class="title-content">
            <div v-for="(item, index) in titleItems" :key="index" class="title-item" :class="titleItemClass(item.type)">
              {{ item.text }}
            </div>
          </div>
          <div class="options">
            <BaseButton type="info" size="small" @click="cancel">{{ $t('cancel') }}</BaseButton>
            <BaseButton size="small" @click="confirm">{{ $t('confirm') }}</BaseButton>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped lang="scss">
.pop-confirm {
  display: inline-flex;
  max-width: 100%;
  line-height: 1;
}

.pop-confirm-content {
  position: fixed;
  top: -9999px;
  left: -9999px;
  z-index: 10001;
  box-sizing: border-box;
  width: min(232px, calc(100vw - 16px));
  padding: 12px 14px;
  background: var(--paper-raised);
  color: var(--ink);
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
  text-align: left;

  .title-content {
    .title-item {
      margin-bottom: 4px;
      font-size: 13px;
      line-height: 1.55;
      overflow-wrap: anywhere;

      &:last-child {
        margin-bottom: 0;
      }

      &.is-bold {
        font-weight: 600;
      }

      &.is-red {
        color: var(--red);
      }
    }
  }

  .options {
    margin-top: 12px;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
}

.pop-confirm-fade-enter-active,
.pop-confirm-fade-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.pop-confirm-fade-enter-from,
.pop-confirm-fade-leave-to {
  opacity: 0;
  transform: translateY(4px);
}
</style>
