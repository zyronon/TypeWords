<template>
  <div class="question-form en-article-family">
    <div class="flex items-center justify-between">
      <div class="qf-title">{{ $t('multiple_choice') }}</div>
      <div v-if="false">
        <button v-if="!started" class="qf-action" @click="startExam">
          {{ $t('start') }}
        </button>
        <span v-if="started" class="qf-countdown">
          {{ $t('countdown') }}：{{ timeLeft }} {{ $t('seconds') }}
        </span>
      </div>
    </div>

    <form @submit.prevent>
      <QuestionItem
        v-for="(q, i) in questions"
        :key="i"
        ref="questionRefs1"
        :question-index="i + 1"
        :stem="q.stem"
        :options="q.options"
        :correct-answer="q.correctAnswer"
        :explanation="q.explanation"
        :immediate-feedback="props.immediateFeedback"
        :randomize="props.randomize"
        @answered="onAnswered"
      />
    </form>

    <div class="center items-center gap-2 mt-10">
      <button class="qf-action qf-action--primary" @click="submitAll">{{ $t('submit_exam') }}</button>
      <span class="qf-hint">{{ $t('exam_color_hint') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import QuestionItem from './QuestionItem.vue'
import { Toast } from '@/base'

interface IProps {
  questions: Array
  duration: Number
  immediateFeedback: Boolean
  randomize: Boolean
}

const props = withDefaults(defineProps<IProps>(), {
  questions: [],
  duration: 300,
  immediateFeedback: false,
  randomize: false,
})

const questionRefs = useTemplateRef('questionRefs1')
const started = ref(false)
const timeLeft = ref(props.duration || 300)
let timer = null

const startExam = () => {
  started.value = true
  timeLeft.value = props.duration || 300
  timer = setInterval(() => {
    timeLeft.value--
    if (timeLeft.value <= 0) {
      clearInterval(timer)
      submitAll()
    }
  }, 1000)
}

const onAnswered = res => {
  console.log('Answered:', res)
  // 可收集中间过程（非必须）
}

const submitAll = () => {
  console.log(questionRefs)
  questionRefs.value.forEach(q => q.submit())
  const results = questionRefs.value.map(q => q.getResult())
  const correctCount = results.filter(r => r.isCorrect).length
  const wrongCount = results.length - correctCount

  console.log('最终结果：', results)
  Toast.success(`共 ${results.length} 题，答对 ${correctCount}，答错 ${wrongCount}`)
}
</script>

<style scoped lang="scss">
.qf-title {
  color: var(--ink);
  font-family: var(--font-serif);
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 12px;
}

.qf-action {
  padding: 8px 16px;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md);
  background: var(--paper-raised);
  color: var(--ink);
  font-size: 13px;
  cursor: pointer;

  &:hover {
    border-color: var(--green);
    color: var(--green);
  }

  &--primary {
    border-color: var(--green);
    background: var(--green);
    color: var(--on-green);

    &:hover {
      background: var(--green-deep);
      color: var(--on-green);
    }
  }
}

.qf-hint {
  color: var(--ink-faint);
  font-size: 12.5px;
}

.qf-countdown {
  color: var(--red);
  font-family: var(--font-ui);
  font-weight: 600;
}
</style>
