<script setup lang="ts">
import { Bar } from 'vue-chartjs'
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

defineProps<{ data: object | null }>()

const options = {
  responsive: true,
  maintainAspectRatio: false,
  scales: {
    y: {
      min: 0,
      max: 100,
      ticks: {
        callback: (v: number | string) => `${v}%`,
        stepSize: 25,
      },
      grid: { color: '#f3f4f6' },
    },
    x: {
      ticks: { maxTicksLimit: 14, maxRotation: 45 },
      grid: { display: false },
    },
  },
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (ctx: any) => `${ctx.raw}% uptime`,
      },
    },
  },
}
</script>

<template>
  <Bar v-if="data" :data="data" :options="options" />
</template>
