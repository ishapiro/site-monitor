<script setup lang="ts">
import { Chart } from 'vue-chartjs'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  BarController,
  LineElement,
  PointElement,
  LineController,
  Tooltip,
} from 'chart.js'

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  BarController,
  LineElement,
  PointElement,
  LineController,
  Tooltip,
)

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
    y1: {
      position: 'right',
      beginAtZero: true,
      ticks: {
        callback: (v: number | string) => `${v}ms`,
      },
      grid: { display: false },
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
        label: (ctx: any) =>
          ctx.dataset.yAxisID === 'y1' ? `${ctx.raw}ms avg response` : `${ctx.raw}% uptime`,
      },
    },
  },
}
</script>

<template>
  <Chart v-if="data" type="bar" :data="data" :options="options" />
</template>
