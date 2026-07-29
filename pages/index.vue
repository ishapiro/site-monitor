<script setup lang="ts">
interface Site {
  id: number
  url: string
  name: string
  is_up: number | null
  response_ms: number | null
  checked_at: number | null
  status_code: number | null
}

interface HistoryPoint {
  bucket_ts: number
  uptime_pct: number
  avg_ms: number | null
  check_count: number
}

type RangeKey = '7d' | '30d' | '1y'

const RANGES: { key: RangeKey, label: string, caption: string }[] = [
  { key: '7d', label: 'Last 7 Days', caption: 'Uptime % and avg response time, per hour — last 7 days' },
  { key: '30d', label: 'Last 30 Days', caption: 'Uptime % and avg response time, per day — last 30 days' },
  { key: '1y', label: 'Last Year', caption: 'Uptime % and avg response time, per week — last year' },
]

const { data: sites, status, refresh } = useFetch<Site[]>('/api/sites', { server: false })

onMounted(() => {
  const interval = setInterval(refresh, 60_000)
  onUnmounted(() => clearInterval(interval))
})

const selectedSiteUrl = ref<string | null>(null)
const activeRange = ref<RangeKey>('7d')
const history = ref<HistoryPoint[] | null>(null)
const historyLoading = ref(false)

async function loadHistory() {
  if (!selectedSiteUrl.value) return
  historyLoading.value = true
  history.value = null
  try {
    history.value = await $fetch<HistoryPoint[]>(
      `/api/history?url=${encodeURIComponent(selectedSiteUrl.value)}&range=${activeRange.value}`,
    )
  } finally {
    historyLoading.value = false
  }
}

function selectSite(url: string) {
  if (selectedSiteUrl.value === url) return
  selectedSiteUrl.value = url
  loadHistory()
}

function selectRange(key: RangeKey) {
  if (activeRange.value === key) return
  activeRange.value = key
  loadHistory()
}

const chartData = computed(() => {
  if (!history.value?.length) return null
  return {
    labels: history.value.map(h => formatBucket(h.bucket_ts)),
    datasets: [
      {
        label: 'Uptime %',
        data: history.value.map(h => h.uptime_pct),
        backgroundColor: history.value.map(h =>
          h.uptime_pct >= 99 ? '#22c55e' : h.uptime_pct > 0 ? '#eab308' : '#ef4444',
        ),
        borderRadius: 2,
        yAxisID: 'y',
        order: 2,
      },
      {
        type: 'line' as const,
        label: 'Avg response time',
        data: history.value.map(h => h.avg_ms),
        borderColor: '#3b82f6',
        backgroundColor: '#3b82f6',
        pointRadius: 2,
        tension: 0.3,
        yAxisID: 'y1',
        order: 1,
        spanGaps: true,
      },
    ],
  }
})

function formatBucket(ts: number) {
  if (activeRange.value === '7d') {
    return new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', hour12: true })
  }
  return new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric' })
}

function formatMs(ms: number | null) {
  return ms === null ? '—' : `${ms}ms`
}

function formatTime(ts: number | null) {
  if (!ts) return 'never'
  return new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })
}
</script>

<template>
  <div class="min-h-screen bg-gray-50 p-6">
    <div class="max-w-4xl mx-auto">
      <div class="flex items-center justify-between mb-6">
        <h1 class="text-2xl font-bold text-gray-900">Site Monitor</h1>
        <span class="text-sm text-gray-400">Auto-refreshes every 60s</span>
      </div>

      <!-- Site list -->
      <div class="bg-white rounded-lg shadow divide-y divide-gray-100">
        <div v-if="status === 'pending'" class="p-8 text-center text-gray-400">
          Loading...
        </div>
        <div v-else-if="!sites?.length" class="p-8 text-center text-gray-400">
          No sites monitored yet. Set up the GitHub Action to start.
        </div>
        <button
          v-for="site in sites"
          :key="site.id"
          class="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 text-left transition-colors"
          :class="selectedSiteUrl === site.url ? 'bg-blue-50 hover:bg-blue-50' : ''"
          @click="selectSite(site.url)"
        >
          <div class="flex items-center gap-3">
            <span
              class="w-2.5 h-2.5 rounded-full flex-shrink-0"
              :class="site.checked_at === null ? 'bg-gray-300' : site.is_up ? 'bg-green-500' : 'bg-red-500'"
            />
            <span class="font-medium text-gray-900">{{ site.name }}</span>
          </div>
          <div class="flex items-center gap-6 text-sm">
            <span
              v-if="site.checked_at !== null"
              class="font-semibold"
              :class="site.is_up ? 'text-green-600' : 'text-red-600'"
            >
              {{ site.is_up ? 'UP' : 'DOWN' }}
            </span>
            <span class="text-gray-400">{{ formatMs(site.response_ms) }}</span>
            <span class="text-gray-400 hidden sm:inline">Last checked {{ formatTime(site.checked_at) }}</span>
          </div>
        </button>
      </div>

      <!-- History chart -->
      <div v-if="selectedSiteUrl" class="mt-6 bg-white rounded-lg shadow p-6">
        <h2 class="text-lg font-semibold text-gray-900 mb-1">
          {{ selectedSiteUrl }}
        </h2>

        <div class="flex gap-1 mb-4 border-b border-gray-100">
          <button
            v-for="r in RANGES"
            :key="r.key"
            class="px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors"
            :class="activeRange === r.key
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-400 hover:text-gray-600'"
            @click="selectRange(r.key)"
          >
            {{ r.label }}
          </button>
        </div>

        <p class="text-sm text-gray-400 mb-4">
          {{ RANGES.find(r => r.key === activeRange)?.caption }}
        </p>

        <div v-if="historyLoading" class="h-64 flex items-center justify-center text-gray-400">
          Loading...
        </div>
        <div v-else-if="!history?.length" class="h-64 flex items-center justify-center text-gray-400">
          No history yet. Wait for the first check to run.
        </div>
        <div v-else class="h-64">
          <ClientOnly>
            <UptimeChart :data="chartData" />
          </ClientOnly>
        </div>
      </div>
    </div>
  </div>
</template>
