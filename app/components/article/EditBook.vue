<script setup lang="ts">
import type { Dict } from '@/core/types'
import { DictType, getDefaultDict } from '@/core/types'
import { cloneDeep, ensureCustomDictCopy } from '@/core/utils'
import { onMounted, reactive } from 'vue'
import { useRuntimeStore } from '@/core/stores/runtime.ts'
import { useBaseStore } from '@/core/stores/base.ts'
import { BaseButton, BaseInput, Form, FormItem, Textarea, Toast } from '@/base'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  isAdd: boolean
  isBook: boolean
  /** 创建副本时传入的预填数据，含已生成的 id/sourceId 等 */
  initialData?: Partial<Dict>
  submitMode?: 'store' | 'draft'
  fluid?: boolean
}>()
const emit = defineEmits<{
  submit: [dict?: Dict]
  close: []
}>()
const runtimeStore = useRuntimeStore()
const store = useBaseStore()
const DefaultDictForm = {
  id: '',
  name: '',
  description: '',
  category: '',
  tags: [],
  translateLanguage: 'zh-CN',
  language: 'en',
  type: DictType.article,
}
let dictForm: any = $ref(cloneDeep(DefaultDictForm))
const dictFormRef: any = $ref()
let loading = $ref(false)
const { t: $t } = useI18n()
const dictRules: any = reactive({
  name: [
    { required: true, message: $t('please_enter_name'), trigger: 'blur' },
    { max: 20, message: $t('name_max_20_chars'), trigger: 'blur' },
  ],
})

async function onSubmit() {
  await dictFormRef.validate(async valid => {
    if (valid) {
      let data: Dict = getDefaultDict(dictForm)
      data.type = props.isBook ? DictType.article : DictType.word
      let source = [store.article, store.word][props.isBook ? 0 : 1]
      if (props.submitMode === 'draft') {
        data.id = data.id || props.initialData?.id || 'pending-dict-' + Date.now()
        data.custom = true
        if (source.bookList.find(v => v.name === data.name)) {
          Toast.warning($t('name_already_exists'))
          return
        }
        emit('submit', getDefaultDict(data))
        return
      }
      //todo 可以检查的更准确些，比如json对比
      if (props.isAdd) {
        if (props.initialData?.id) {
          // 副本模式：保留已生成的 id 和 sourceId
          data.id = props.initialData.id
          data.sourceId = props.initialData.sourceId ?? ''
        } else {
          data.id = 'custom-dict-' + Date.now()
        }
        data.custom = true
        if (source.bookList.find(v => v.name === data.name)) {
          Toast.warning($t('name_already_exists'))
          return
        } else {
          source.bookList.push(cloneDeep(data))
          runtimeStore.editDict = data
          emit('submit', data)
          Toast.success($t('add_success'))
        }
      } else {
        const originalId = data.id
        data = ensureCustomDictCopy(data)
        let rIndex = source.bookList.findIndex(v => v.id === originalId)
        runtimeStore.editDict = data
        if (rIndex > -1) {
          source.bookList[rIndex] = getDefaultDict(data)
          emit('submit', data)
          Toast.success($t('edit_success'))
        } else {
          source.bookList.push(getDefaultDict(data))
          Toast.success($t('edit_and_add_to_dict'))
        }
      }
    } else {
      Toast.warning($t('please_fill_complete'))
    }
  })
}

onMounted(() => {
  if (props.initialData) {
    // 创建副本模式：用传入的初始数据填充表单
    dictForm = cloneDeep({ ...cloneDeep(DefaultDictForm), ...props.initialData })
  } else if (!props.isAdd) {
    dictForm = cloneDeep(runtimeStore.editDict)
  }
})
</script>

<template>
  <div class="edit-book" :class="{ 'is-fluid': fluid }">
    <Form ref="dictFormRef" class="edit-book__form" :rules="dictRules" :model="dictForm" label-width="0">
      <div class="edit-book__fields">
        <FormItem :label="$t('name')" prop="name">
          <BaseInput v-model="dictForm.name" :placeholder="$t('please_enter_name')" :maxlength="20" />
        </FormItem>
        <FormItem :label="$t('description')">
          <Textarea
            v-model="dictForm.description"
            :placeholder="$t('enter_description')"
            :autosize="{ minRows: 4, maxRows: 9 }"
          />
        </FormItem>
      </div>
      <div class="edit-book__footer">
        <BaseButton type="info" @click="emit('close')">{{ $t('cancel') }}</BaseButton>
        <BaseButton type="primary" :loading="loading" @click="onSubmit">{{ $t('confirm') }}</BaseButton>
      </div>
    </Form>
  </div>
</template>

<style scoped lang="scss">
.edit-book {
  width: min(30rem, 100%);
  margin: 0 auto;

  &.is-fluid {
    width: 100%;
    margin: 0;
  }
}

.edit-book__form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.edit-book__fields {
  display: flex;
  flex-direction: column;
  gap: 18px;

  :deep(.form-item) {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  :deep(.form-item > label) {
    width: auto !important;
    margin-top: 0 !important;
    justify-content: flex-start !important;
    align-items: center !important;
    color: var(--ink-soft);
    font-family: var(--font-ui);
    font-size: 12.5px;
    line-height: 1.5;
  }

  :deep(.form-error) {
    margin: 4px 0 0;
    color: var(--red);
    font-size: 12px;
  }
}

.edit-book__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

@media (max-width: 720px) {
  .edit-book__footer {
    :deep(.base-button) {
      min-height: 44px;
      flex: 1;
    }
  }
}
</style>
