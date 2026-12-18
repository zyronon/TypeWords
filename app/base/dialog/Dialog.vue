<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BaseButton from '../BaseButton.vue'
import { useI18n } from 'vue-i18n'
import { modalStack } from './stack.ts'

export interface ModalProps {
  modelValue?: boolean
  showClose?: boolean
  title?: string
  content?: string
  fullScreen?: boolean
  padding?: boolean
  footer?: boolean
  header?: boolean
  confirmButtonText?: string
  cancelButtonText?: string
  keyboard?: boolean
  closeOnClickBg?: boolean
  onConfirm?: any
  beforeClose?: any
  t?: any
}

const props = withDefaults(defineProps<ModalProps>(), {
  modelValue: undefined,
  showClose: true,
  closeOnClickBg: true,
  fullScreen: false,
  footer: false,
  header: true,
  confirmButtonText: '',
  cancelButtonText: '',
  keyboard: true,
})

//在Message.confirm里面，因为是一个新的vue实例，所有没有i18n，只能靠外面传
const localeT = $computed(() => {
  if (props.t) return props.t
  const { t: i18nT } = useI18n()
  return i18nT
})

const emit = defineEmits(['update:modelValue', 'close', 'ok', 'cancel'])

const visible = ref(false)
const closing = ref(false)
const zIndex = ref(999)
const confirmButtonLoading = ref(false)
const modalRef = ref<HTMLDivElement | null>(null)
let id: number = Date.now()
let titleId = `dialog-title-${id}`
let openTime = Date.now()
let previouslyFocused: HTMLElement | null = null
let closeTimer: ReturnType<typeof setTimeout> | null = null

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function getFocusable(): HTMLElement[] {
  const root = modalRef.value
  if (!root) return []
  return Array.from(root.querySelectorAll<HTMLElement>(focusableSelector)).filter(
    el => el.getClientRects().length > 0 && el.getAttribute('aria-hidden') !== 'true'
  )
}

function removeFromStack() {
  const index = modalStack.findIndex(item => item.id === id)
  if (index > -1) {
    modalStack.splice(index, 1)
  }
}

function clearCloseTimer() {
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
}

function open() {
  if (import.meta.server || typeof document === 'undefined') return
  clearCloseTimer()
  closing.value = false
  if (visible.value) return

  openTime = Date.now()
  id = Date.now() + Math.random()
  titleId = `dialog-title-${id}`
  modalStack.push({ id, close })
  zIndex.value = 999 + modalStack.length
  previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
  visible.value = true
  window.addEventListener('keydown', onKeyDown, true)

  nextTick(() => {
    const root = modalRef.value
    if (!root) return
    const autofocus = root.querySelector<HTMLElement>('[autofocus]')
    const target = autofocus || root
    target.focus({ preventScroll: true })
  })
}

async function close() {
  if (!visible.value || closing.value) return
  if (props.beforeClose) {
    const allowed = await props.beforeClose()
    if (!allowed) return
  }
  if (!visible.value || closing.value) return

  const stayTime = Date.now() - openTime
  const delay = Math.max(180, 220 - Math.min(stayTime, 220))
  closing.value = true
  clearCloseTimer()
  closeTimer = setTimeout(finishClose, delay)
}

function finishClose() {
  clearCloseTimer()
  if (!visible.value) return
  visible.value = false
  closing.value = false
  window.removeEventListener('keydown', onKeyDown, true)
  emit('update:modelValue', false)
  emit('close')
  removeFromStack()

  const target = previouslyFocused
  previouslyFocused = null
  nextTick(() => {
    if (modalStack.length > 0) {
      const roots = Array.from(document.querySelectorAll<HTMLElement>('.modal-root')).sort(
        (a, b) => Number(b.style.zIndex || 0) - Number(a.style.zIndex || 0)
      )
      const topRoot = roots[0]
      if (!topRoot) return
      if (target && topRoot.contains(target) && document.contains(target)) {
        target.focus({ preventScroll: true })
      } else {
        topRoot.querySelector<HTMLElement>('.modal')?.focus({ preventScroll: true })
      }
      return
    }
    if (target && document.contains(target)) {
      target.focus({ preventScroll: true })
    }
  })
}

watch(
  () => props.modelValue,
  n => {
    if (import.meta.server) return
    if (n) {
      open()
    } else if (visible.value) {
      close()
    }
  }
)

onMounted(() => {
  if (props.modelValue === true || props.modelValue === undefined) {
    open()
  }
})

onBeforeUnmount(() => {
  clearCloseTimer()
  window.removeEventListener('keydown', onKeyDown, true)
  removeFromStack()
  const target = previouslyFocused
  previouslyFocused = null
  if (visible.value && modalStack.length === 0 && target && document.contains(target)) {
    target.focus({ preventScroll: true })
  }
})

function onKeyDown(e: KeyboardEvent) {
  if (!visible.value) return
  const topItem = modalStack[modalStack.length - 1]
  if (topItem?.id !== id) return

  if (e.key === 'Escape' && props.keyboard) {
    e.preventDefault()
    e.stopPropagation()
    cancel()
    return
  }

  if (e.key === 'Tab') {
    const focusable = getFocusable()
    if (!focusable.length) {
      e.preventDefault()
      modalRef.value?.focus({ preventScroll: true })
      return
    }
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    const active = document.activeElement as HTMLElement | null
    const root = modalRef.value

    if (e.shiftKey) {
      if (!active || active === first || active === root || !root?.contains(active)) {
        e.preventDefault()
        last.focus()
      }
    } else if (!active || active === last || !root?.contains(active)) {
      e.preventDefault()
      first.focus()
    }
  }
}

async function ok() {
  if (confirmButtonLoading.value) return
  if (props.onConfirm) {
    confirmButtonLoading.value = true
    try {
      const res = await props.onConfirm()
      if (res === false) return
    } finally {
      confirmButtonLoading.value = false
    }
  }
  emit('ok')
  await close()
}

async function cancel() {
  emit('cancel')
  await close()
}
</script>

<template>
  <Teleport to="body">
    <div
      class="modal-root"
      :class="{ 'is-closing': closing, 'is-fullscreen': fullScreen }"
      :style="{ zIndex }"
      v-if="visible"
    >
      <div class="modal-mask" v-if="!fullScreen" @click="closeOnClickBg && close()"></div>
      <div
        class="modal"
        ref="modalRef"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        :aria-labelledby="header && props.title ? titleId : undefined"
        :aria-label="!header || !props.title ? props.title || props.content || undefined : undefined"
        :class="[fullScreen ? 'full' : 'window', content && 'has-content']"
      >
        <button
          v-if="showClose"
          type="button"
          class="modal-close"
          :aria-label="localeT('close')"
          :title="localeT('close')"
          @click="close"
        >
          <IconFluentDismiss20Regular width="20" aria-hidden="true" />
        </button>
        <div class="modal-header" v-if="header">
          <h2 class="modal-title" :id="titleId">{{ props.title }}</h2>
        </div>
        <div class="modal-body" :class="{ padding }">
          <slot></slot>
          <div v-if="content" class="modal-content">{{ content }}</div>
        </div>
        <div class="modal-footer" v-if="footer">
          <div class="footer-left">
            <slot name="footer-left"></slot>
          </div>
          <div class="footer-right">
            <BaseButton type="info" :disabled="confirmButtonLoading" @click="cancel">
              {{ cancelButtonText || localeT('cancel') }}
            </BaseButton>
            <BaseButton id="dialog-ok" :loading="confirmButtonLoading" @click="ok">
              {{ confirmButtonText || localeT('confirm') }}
            </BaseButton>
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped lang="scss">
@keyframes modal-mask-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes modal-in {
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.985);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@keyframes sheet-in {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.modal-root {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;

  .modal-mask {
    position: fixed;
    inset: 0;
    background: var(--backdrop);
    animation: modal-mask-in 0.22s ease both;
    transition: opacity 0.18s ease;
  }

  &.is-closing {
    .modal-mask {
      opacity: 0;
    }

    .modal {
      opacity: 0;
      transform: translateY(6px) scale(0.985);
    }
  }

  .modal {
    position: relative;
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    background: var(--paper-raised);
    color: var(--ink);
    border: 1px solid var(--hairline);
    transition:
      opacity 0.18s ease,
      transform 0.18s ease;
    outline: none;

    &:focus {
      outline: none;
    }
  }

  .window {
    width: fit-content;
    min-width: min(360px, calc(100vw - 32px));
    max-width: calc(100vw - 32px);
    max-height: calc(100vh - 32px);
    border-radius: var(--radius-xl);
    box-shadow: var(--shadow-dialog);
    animation: modal-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .window.has-content {
    width: min(420px, calc(100vw - 32px));
  }

  .full {
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    border: 0;
    border-radius: 0;
    animation: modal-in 0.22s cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .modal-close {
    position: absolute;
    top: 14px;
    right: 14px;
    z-index: 5;
    width: 34px;
    height: 34px;
    padding: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 0;
    border-radius: var(--radius-md);
    background: transparent;
    color: var(--ink-faint);
    cursor: pointer;
    transition:
      background-color 0.18s ease,
      color 0.18s ease;

    &:hover {
      background: var(--paper-sunken);
      color: var(--ink);
    }
  }

  .modal-header {
    padding: 22px 56px 0 24px;
    flex-shrink: 0;

    .modal-title {
      margin: 0;
      font-family: var(--font-serif);
      font-size: 20px;
      font-weight: 600;
      line-height: 1.4;
      letter-spacing: 0.01em;
      color: var(--ink);
      overflow-wrap: anywhere;
    }
  }

  .modal-body {
    box-sizing: border-box;
    width: 100%;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 14px 24px 22px;
    color: var(--ink);
    font-size: 14px;
    line-height: 1.6;

    &.padding {
      padding-top: 16px;
    }
  }

  .modal-header + .modal-body {
    padding-top: 14px;
  }

  .modal-content {
    padding-top: 12px;
    max-height: 60vh;
    overflow-y: auto;
    white-space: pre-wrap;
    color: var(--ink);
  }

  .modal-footer {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 2px 24px 20px;
    .footer-left {
      display: flex;
      align-items: center;
      min-width: 0;
    }

    .footer-right {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 8px;
      margin-left: auto;
      flex-wrap: wrap;
    }
  }
}

@media (max-width: 720px) {
  .modal-root {
    align-items: flex-end;
    padding: 0;

    .window {
      width: 100%;
      min-width: 0;
      max-width: 100%;
      max-height: 90vh;
      border-radius: var(--radius-xl) var(--radius-xl) 0 0;
      border-left: 0;
      border-right: 0;
      border-bottom: 0;
      animation: sheet-in 0.24s cubic-bezier(0.2, 0.8, 0.2, 1) both;
    }

    .window.has-content {
      width: 100%;
    }

    .full {
      width: 100%;
      height: 100%;
      border-radius: 0;
    }

    .modal-close {
      top: 6px;
      right: 6px;
      width: 44px;
      height: 44px;
    }

    .modal-header {
      padding: 18px 56px 0 18px;
    }

    .modal-body {
      padding: 12px 18px 20px;
    }

    .modal-footer {
      padding: 2px 18px calc(16px + env(safe-area-inset-bottom, 0px));

      .footer-right :deep(.base-button) {
        min-height: 44px;
      }
    }
  }
}
</style>
