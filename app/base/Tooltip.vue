<script lang="jsx">
import { Teleport, Transition } from 'vue'

export default {
  name: 'Tooltip',
  components: {
    Teleport,
    Transition,
  },
  props: {
    title: {
      type: String,
      default() {
        return ''
      },
    },
    disabled: {
      type: Boolean,
      default() {
        return false
      },
    },
  },
  data() {
    return {
      show: false,
    }
  },
  methods: {
    positionTip(triggerEl) {
      const tip = this.$refs?.tip
      if (!tip || !triggerEl?.getBoundingClientRect) return
      const rect = triggerEl.getBoundingClientRect()
      const tipRect = tip.getBoundingClientRect()
      const gap = 10
      const viewportPadding = 8
      let top = rect.top - tipRect.height - gap
      if (rect.top < tipRect.height + gap + viewportPadding) {
        top = rect.bottom + gap
      }
      const maxLeft = Math.max(viewportPadding, window.innerWidth - tipRect.width - viewportPadding)
      const centeredLeft = rect.left + rect.width / 2 - tipRect.width / 2
      const left = Math.min(Math.max(centeredLeft, viewportPadding), maxLeft)
      const maxTop = Math.max(viewportPadding, window.innerHeight - tipRect.height - viewportPadding)
      tip.style.top = `${Math.min(Math.max(top, viewportPadding), maxTop)}px`
      tip.style.left = `${left}px`
    },
    showPop(e) {
      if (this.disabled) return
      if (!this.title && !this.$slots?.reference) return
      e?.stopPropagation?.()
      const triggerEl = e?.currentTarget || e?.target
      this.show = true
      this.$nextTick(() => this.positionTip(triggerEl))
    },
    hidePop() {
      this.show = false
    },
  },
  render() {
    let DefaultNode = this.$slots.default?.()[0]
    let ReferenceNode = this.$slots?.reference?.()?.[0]
    if (!DefaultNode) return null
    return (
      <>
        <Transition name="tip-fade">
          <Teleport to="body">
            {this.show && (
              <div ref="tip" class="tip" role="tooltip">
                {ReferenceNode ? <ReferenceNode /> : this.title}
              </div>
            )}
          </Teleport>
        </Transition>

        <DefaultNode
          onMouseenter={e => this.showPop(e)}
          onMouseleave={() => this.hidePop()}
          onFocusin={e => this.showPop(e)}
          onFocusout={() => this.hidePop()}
        />
      </>
    )
  },
}
</script>
<style lang="scss" scoped>
.tip {
  position: fixed;
  top: -9999px;
  left: -9999px;
  z-index: 10001;
  max-width: min(280px, calc(100vw - 16px));
  padding: 8px 10px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  background: var(--paper-raised);
  color: var(--ink);
  box-shadow: var(--shadow-pop);
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 400;
  line-height: 1.55;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
  pointer-events: none;
}

.tip-fade-enter-active,
.tip-fade-leave-active {
  transition: opacity 0.15s ease;
}

.tip-fade-enter-from,
.tip-fade-leave-to {
  opacity: 0;
}
</style>
