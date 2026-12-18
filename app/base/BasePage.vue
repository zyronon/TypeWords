<script setup lang="ts">
withDefaults(
  defineProps<{
    flush?: boolean
  }>(),
  {
    flush: false,
  }
)
</script>

<template>
  <div class="base-page">
    <div class="page" :class="{ 'is-flush': flush }">
      <slot></slot>
    </div>
  </div>
</template>

<style scoped lang="scss">
.base-page {
  display: flex;
  justify-content: center;
  width: 100%;
}

.page {
  box-sizing: border-box;
  width: 100%;
  max-width: 1080px;
  margin: 24px auto 0;
  padding: 0 56px 56px;

  &.is-flush {
    margin-top: 0;
    padding-top: 0;
  }
}

@media (max-width: 1080px) {
  .page {
    padding: 0 32px 48px;
  }
}

@media (max-width: 720px) {
  .page {
    margin-top: 18px;
    padding: 0 18px 40px;
  }
}
</style>
