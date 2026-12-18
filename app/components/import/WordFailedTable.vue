<script setup lang="ts">
import { BaseButton, BaseInput, Checkbox, Toast } from '@/base'
import { MessageBox } from '@/core/utils/MessageBox.tsx'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

export type FailedWordRow = {
  id: string
  word: string
  checked: boolean
  editing: boolean
}

const props = defineProps<{
  rows: FailedWordRow[]
}>()

const emit = defineEmits<{
  'update:rows': [FailedWordRow[]]
}>()

const { t } = useI18n()
const checkedCount = computed(() => props.rows.filter(r => r.checked).length)

const allChecked = computed({
  get: () => props.rows.length > 0 && props.rows.every(r => r.checked),
  set: (val: boolean) => {
    emit(
      'update:rows',
      props.rows.map(r => ({ ...r, checked: val }))
    )
  },
})

function updateRows(rows: FailedWordRow[]) {
  emit('update:rows', rows)
}

function updateRow(id: string, patch: Partial<FailedWordRow>) {
  updateRows(props.rows.map(r => (r.id === id ? { ...r, ...patch } : r)))
}

function toggleRow(id: string, checked: boolean) {
  updateRow(id, { checked })
}

function deleteRow(id: string) {
  updateRows(props.rows.filter(r => r.id !== id))
}

function doBatchDelete() {
  const toDelete = props.rows.filter(r => r.checked)
  if (!toDelete.length) return Toast.warning('请先勾选要删除的单词')

  const remove = () => updateRows(props.rows.filter(r => !r.checked))

  if (toDelete.length > 10) {
    MessageBox.confirm(
      `确定删除已勾选的 ${toDelete.length} 个单词吗？`,
      '批量删除',
      () => void 0,
      () => void 0,
      null,
      { t, onConfirm: remove }
    )
    return
  }
  remove()
}

function startEdit(row: FailedWordRow) {
  updateRow(row.id, { editing: true })
}

function finishEdit(row: FailedWordRow, value: string) {
  const word = value.trim() || row.word
  updateRow(row.id, { word, editing: false })
}

function onEditKeydown(e: KeyboardEvent, row: FailedWordRow, value: string) {
  if (e.key === 'Enter') {
    finishEdit(row, value)
  }
}
</script>

<template>
  <div class="failed-table">
    <p class="failed-table-tip">
      以下单词未收录，可点击单词修改拼写后重试；勾选后可通过底部按钮处理
    </p>
    <div class="failed-table-toolbar">
      <Checkbox v-model="allChecked">全选</Checkbox>
      <BaseButton type="info" size="small" :disabled="!checkedCount" @click="doBatchDelete">
        批量删除
      </BaseButton>
      <span class="failed-table-count">已选 {{ checkedCount }} / {{ rows.length }}</span>
    </div>
    <div class="failed-table-head">
      <span class="col-check" />
      <span class="col-word">单词</span>
      <span class="col-action">操作</span>
    </div>
    <ul class="failed-table-body">
      <li v-for="row in rows" :key="row.id" class="failed-table-row">
        <div class="col-check">
          <Checkbox :model-value="row.checked" @update:model-value="toggleRow(row.id, $event)" />
        </div>
        <div class="col-word">
          <BaseInput
            v-if="row.editing"
            autofocus
            :model-value="row.word"
            @update:model-value="val => updateRow(row.id, { word: val })"
            @blur="finishEdit(row, row.word)"
            @keydown="onEditKeydown($event, row, row.word)"
          />
          <button v-else type="button" class="word-text" @click="startEdit(row)">
            {{ row.word }}
          </button>
        </div>
        <div class="col-action">
          <button type="button" class="delete-btn" title="删除" @click="deleteRow(row.id)">
            <IconFluentDelete20Regular />
          </button>
        </div>
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.failed-table {
  color: var(--ink);
}

.failed-table-tip {
  margin: 0 0 12px;
  color: var(--ink-soft);
  font-size: 12.5px;
  line-height: 1.65;
}

.failed-table-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}

.failed-table-count {
  margin-left: auto;
  color: var(--ink-faint);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.5;
}

.failed-table-head,
.failed-table-row {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 8px;
}

.failed-table-head {
  padding: 8px 10px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md) var(--radius-md) 0 0;
  background: var(--paper);
  color: var(--ink-faint);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.5;
  letter-spacing: 0.06em;
}

.failed-table-body {
  list-style: none;
  box-sizing: border-box;
  margin: 0;
  max-height: 16rem;
  overflow: auto;
  padding: 0 10px;
  border: 1px solid var(--hairline);
  border-top: 0;
  border-radius: 0 0 var(--radius-md) var(--radius-md);
  background: var(--paper-raised);
  scrollbar-width: thin;
}

.failed-table-row {
  min-height: 46px;
  padding: 7px 0;
  border-bottom: 1px solid var(--hairline-soft);

  &:last-child {
    border-bottom: none;
  }

  &:hover {
    background: color-mix(in srgb, var(--paper-sunken) 45%, transparent);
  }
}

.word-text {
  width: 100%;
  padding: 5px 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-en);
  font-size: 15px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
  transition: color 0.15s ease;

  &:hover {
    color: var(--green);
    text-decoration: underline;
    text-underline-offset: 2px;
  }
}

.delete-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  padding: 0;
  border: 0;
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--ink-faint);
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: var(--red-wash);
    color: var(--red);
  }
}

@media (max-width: 720px) {
  .failed-table-toolbar :deep(.base-button) {
    min-height: 44px;
  }

  .failed-table-row {
    min-height: 50px;
  }

  .delete-btn {
    width: 44px;
    height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .word-text,
  .delete-btn {
    transition-duration: 0.01ms;
  }
}
</style>
