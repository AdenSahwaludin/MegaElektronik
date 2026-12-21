<script setup lang="ts">
import { ref, watch, onMounted, onActivated, computed } from 'vue'
import { useCurrency } from '../../composables/useCurrency'
import { useDataCacheStore } from '../stores/data-cache'
import { getProductDisplayName } from '../utils/product'
import RevenueTrendChart from '../components/charts/RevenueTrendChart.vue'
import TopProductsChart from '../components/charts/TopProductsChart.vue'
import PriceDistributionChart from '../components/charts/PriceDistributionChart.vue'
import MarginBarChart from '../components/charts/MarginBarChart.vue'
import { useReceiptPrinter } from '~/composables/useReceiptPrinter'

definePageMeta({
  layout: "default",
});

const { formatCurrency } = useCurrency()
const dataCacheStore = useDataCacheStore()

// ── Test Print (cek koneksi printer Bluetooth, cetakan pendek hemat kertas) ──
const { printTest, isPrinting: isTestPrinting } = useReceiptPrinter()
const testPrintStatus = ref('')
const testPrintOk = ref(false)
const testPrintDiag = ref('')
const handleTestPrint = async () => {
  testPrintStatus.value = ''
  testPrintDiag.value = ''
  const result = await printTest()
  testPrintOk.value = result.ok
  testPrintStatus.value = result.ok
    ? 'Test print terkirim ke printer.'
    : (result.error || 'Gagal test print.')
  testPrintDiag.value = result.diag || ''
}

const formatModel = (model?: string | null) => {
  if (!model) return ''
  const trimmed = model.trim()
  if (
    trimmed === '' ||
    trimmed === '-' ||
    trimmed.toLowerCase() === 'standar' ||
    trimmed.toLowerCase() === 'standard'
  ) {
    return ''
  }
  return trimmed
}

const activeProductsWithStock = computed(() => {
  return (dataCacheStore.products || []).filter((p: any) => {
    const isActive =
      p.isActive !== false &&
      p.isActive !== 0 &&
      p.isActive !== 'false' &&
      p.isActive !== '0'
    if (!isActive) return false
    if (p.stock === null || p.stock === undefined) return false
    return true
  })
})

// Stok menipis (keputusan Aden 2026-12-06): hanya sisa 1 yang dianggap menipis.
// Pengecualian (keputusan Aden 2026-12-15): kulkas & TV sisa 1 dianggap
// normal, tidak masuk daftar menipis — keduanya hanya tampil saat habis
// (stok 0) di kotak Stok habis.
const isKulkasOrTv = (p: any) => /^(kulkas|tv)\b/i.test((p.name || '').trim())

const lowStockProducts = computed(() =>
  activeProductsWithStock.value
    .filter((p: any) => Number(p.stock) > 0 && Number(p.stock) <= 1 && !isKulkasOrTv(p))
    .sort((a: any, b: any) => (a.name || '').localeCompare(b.name || ''))
)

// Stok habis (sisa 0) - ditampilkan terpisah dari yang menipis.
const outOfStockProducts = computed(() =>
  activeProductsWithStock.value
    .filter((p: any) => Number(p.stock) === 0)
    .sort((a: any, b: any) => (a.name || '').localeCompare(b.name || ''))
)

// Kotak stok menipis/habis bisa dilipat (permintaan Aden 2026-12-14);
// bawaan tertutup supaya tidak memenuhi tampilan Analitik.
const showLowStock = ref(false)
const showOutOfStock = ref(false)

// Nama tampilan untuk daftar stok: nama + merek + model (yang belum tercantum).
const stockDisplayName = (p: any) => {
  let str = p.name || ''
  if (p.brand && p.brand.trim() !== '' && p.brand !== 'No Brand' && !str.toLowerCase().includes(p.brand.toLowerCase())) str += ' ' + p.brand
  const model = formatModel(p.model)
  if (model && !str.toLowerCase().includes(model.toLowerCase())) str += ' ' + model
  return str
}

// Non-aktifkan produk habis (stok 0)
const deactivatingIds = ref<number[]>([])

const deactivateProduct = async (p: any) => {
  if (!confirm(`Non-aktifkan "${getProductDisplayName(p)}"?`)) return
  deactivatingIds.value.push(p.id)
  try {
    const res: any = await $fetch(`/api/products/${p.id}/deactivate`, { method: 'PATCH' })
    dataCacheStore.updateLocalProduct(res.product)
  } catch (error: any) {
    alert(error?.data?.statusMessage || 'Gagal menonaktifkan produk')
  } finally {
    deactivatingIds.value = deactivatingIds.value.filter((id) => id !== p.id)
  }
}

// State
const dateRange = ref('month')
const startDate = ref('')
const endDate = ref('')
const startMonth = ref('')
const endMonth = ref('')
const loading = ref(false)

onMounted(() => {
  const today = new Date().toISOString().slice(0, 10)
  startDate.value = today
  endDate.value = today
  dataCacheStore.fetchProducts()
  fetchAllAnalytics()
})

// Refresh when navigating back to this page (Keep-alive support)
onActivated(() => {
  dataCacheStore.fetchProducts()
  fetchAllAnalytics()
})

// Data refs
const summary = ref<any>(null)
const trendData = ref<any>(null)
const topProductsData = ref<any>(null)
const priceDistData = ref<any>(null)
const marginData = ref<any>(null)
const heatmapData = ref<any>(null)
const problemProducts = ref<any>(null)

const fetchAllAnalytics = async () => {
  const params: any = { dateRange: dateRange.value }
  if (dateRange.value === 'custom') {
    params.startDate = startDate.value
    params.endDate = endDate.value || startDate.value
  } else if (dateRange.value === 'custom_month') {
    const effectiveStartMonth = startMonth.value;
    const effectiveEndMonth = endMonth.value || startMonth.value;
    if (effectiveStartMonth) {
      params.startDate = `${effectiveStartMonth}-01`;
    }
    if (effectiveEndMonth) {
      const [year, month] = effectiveEndMonth.split("-");
      const lastDay = new Date(Number(year), Number(month), 0).getDate();
      params.endDate = `${effectiveEndMonth}-${lastDay}`;
    }
  }

  // Create a unique cache key based on query parameters
  const cacheKey = new URLSearchParams(params).toString();

  // SWR: Load from cache instantly if available
  const cached = dataCacheStore.getCachedAnalytics(cacheKey);
  if (cached) {
    summary.value = cached.summary;
    trendData.value = cached.trendData;
    topProductsData.value = cached.topProductsData;
    priceDistData.value = cached.priceDistData;
    marginData.value = cached.marginData;
    heatmapData.value = cached.heatmapData;
    problemProducts.value = cached.problemProducts;
    loading.value = false;
  } else {
    loading.value = true;
  }

  try {
    const [s, t, p, pd, m, h, pp] = await Promise.all([
      $fetch('/api/analytics/summary', { params }),
      $fetch('/api/analytics/revenue-trend', { params }),
      $fetch('/api/analytics/top-products', { params }),
      $fetch('/api/analytics/price-distribution', { params }),
      $fetch('/api/analytics/margin-by-product', { params }),
      $fetch('/api/analytics/transaction-heatmap', { params }),
      $fetch('/api/analytics/problem-products')
    ]);

    const freshData = {
      summary: s,
      trendData: t,
      topProductsData: p,
      priceDistData: pd,
      marginData: m,
      heatmapData: h,
      problemProducts: pp
    };

    // Cache fresh data
    dataCacheStore.setCachedAnalytics(cacheKey, freshData);

    // Update reactive refs
    summary.value = s;
    trendData.value = t;
    topProductsData.value = p;
    priceDistData.value = pd;
    marginData.value = m;
    heatmapData.value = h;
    problemProducts.value = pp;
  } catch (error) {
    console.error('Error fetching analytics:', error);
  } finally {
    loading.value = false;
  }
}

// Watch all date parameters
watch([dateRange, startDate, endDate, startMonth, endMonth], () => {
  fetchAllAnalytics()
})
</script>

<template>
  <div class="h-[100dvh] w-full bg-orange-50 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
    <!-- App Header -->
    <AppHeader />

    <!-- Main Content -->
    <div class="mt-3 flex-1 overflow-y-auto p-4 lg:p-6 relative">
      <!-- Loading Overlay -->
      <div v-if="loading && !summary" class="absolute inset-0 z-50 bg-orange-50/80 backdrop-blur-sm flex flex-col items-center justify-center">
        <div class="w-16 h-16 border-4 border-orange-600 border-t-transparent rounded-full animate-spin mb-4"></div>
        <p class="text-orange-700 font-black text-xl animate-pulse">Menghitung Analitik...</p>
      </div>

      <div class="max-w-7xl mx-auto">
        <!-- Low Stock Warning (Out of Stock Alert) -->
        <Transition
          enter-active-class="transition-all duration-300 ease-out"
          enter-from-class="opacity-0 -translate-y-4"
          enter-to-class="opacity-100 translate-y-0"
          leave-active-class="transition-all duration-200 ease-in"
          leave-from-class="opacity-100 translate-y-0"
          leave-to-class="opacity-0 -translate-y-4"
        >
          <div
            v-if="lowStockProducts.length > 0 || outOfStockProducts.length > 0"
            class="flex flex-col gap-3 mb-6"
          >
            <div
              v-if="lowStockProducts.length > 0"
              class="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-800 shadow-sm"
            >
              <button
                type="button"
                @click="showLowStock = !showLowStock"
                class="flex items-center gap-2 font-bold text-amber-900 w-full text-left cursor-pointer"
                :class="showLowStock ? 'mb-2.5' : ''"
              >
                <Icon name="lucide:alert-triangle" class="w-5 h-5 text-amber-600 shrink-0" />
                <span>Stok menipis — {{ lowStockProducts.length }} produk</span>
                <Icon
                  name="lucide:chevron-down"
                  class="w-5 h-5 text-amber-600 shrink-0 ml-auto transition-transform"
                  :class="showLowStock ? 'rotate-180' : ''"
                />
              </button>
              <div v-show="showLowStock" class="flex flex-wrap gap-1.5">
                <span
                  v-for="p in lowStockProducts"
                  :key="p.id || p.name"
                  class="bg-white/70 border border-amber-200 rounded-full px-2.5 py-1 text-xs font-medium text-amber-800"
                >
                  {{ stockDisplayName(p) }} <span class="text-amber-500">(sisa {{ p.stock }})</span>
                </span>
              </div>
            </div>
            <div
              v-if="outOfStockProducts.length > 0"
              class="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-800 shadow-sm"
            >
              <button
                type="button"
                @click="showOutOfStock = !showOutOfStock"
                class="flex items-center gap-2 font-bold text-red-900 w-full text-left cursor-pointer"
                :class="showOutOfStock ? 'mb-2.5' : ''"
              >
                <Icon name="lucide:alert-octagon" class="w-5 h-5 text-red-600 shrink-0" />
                <span>Stok habis — {{ outOfStockProducts.length }} produk</span>
                <Icon
                  name="lucide:chevron-down"
                  class="w-5 h-5 text-red-600 shrink-0 ml-auto transition-transform"
                  :class="showOutOfStock ? 'rotate-180' : ''"
                />
              </button>
              <div v-show="showOutOfStock" class="flex flex-wrap gap-1.5">
                <span
                  v-for="p in outOfStockProducts"
                  :key="p.id || p.name"
                  class="bg-white/70 border border-red-200 rounded-full px-2.5 py-1 text-xs font-medium text-red-800"
                >
                  {{ stockDisplayName(p) }}
                </span>
              </div>
            </div>
          </div>
        </Transition>
        <div class="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
          <h1 class="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Icon name="lucide:pie-chart" class="w-8 h-8 text-orange-600" />
            Analisis Keuangan
          </h1>

          <div class="flex flex-wrap items-center gap-2">
            <button
              @click="handleTestPrint"
              :disabled="isTestPrinting"
              type="button"
              class="px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white rounded-lg text-sm font-semibold flex items-center gap-2 transition active:scale-95 cursor-pointer shadow-sm disabled:cursor-not-allowed"
              title="Cetak struk percobaan pendek ke printer Bluetooth"
            >
              <Icon :name="isTestPrinting ? 'lucide:loader-2' : 'lucide:printer'" :class="['w-4 h-4', { 'animate-spin': isTestPrinting }]" />
              <span>{{ isTestPrinting ? 'Mencetak...' : 'Test Print' }}</span>
            </button>
            <span v-if="testPrintStatus" :class="testPrintOk ? 'text-emerald-600' : 'text-red-600'" class="text-xs font-semibold">{{ testPrintStatus }}</span>
            <span v-if="testPrintDiag" class="text-xs text-gray-500 w-full">Info koneksi: {{ testPrintDiag }}</span>

            <div class="flex items-center gap-2">
              <label class="text-sm font-semibold text-gray-700">Periode:</label>
              <select
                v-model="dateRange"
                class="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none bg-white font-semibold"
              >
                <option value="all">Semua Waktu</option>
                <option value="month">Bulan Ini</option>
                <option value="last_month">Bulan Kemarin</option>
                <option value="custom_month">Custom Bulan</option>
                <option value="custom">Custom Tanggal</option>
              </select>
            </div>

            <div v-if="dateRange === 'custom'" class="flex items-center gap-2 animate-in fade-in slide-in-from-right-2 duration-300">
              <input 
                type="date" 
                v-model="startDate" 
                class="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none text-sm font-semibold"
              />
              <span class="text-gray-400">s/d</span>
              <input 
                type="date" 
                v-model="endDate" 
                class="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none text-sm font-semibold"
              />
            </div>

            <div v-else-if="dateRange === 'custom_month'" class="flex items-center gap-2 animate-in fade-in slide-in-from-right-2 duration-300">
              <input 
                type="month" 
                v-model="startMonth" 
                class="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none text-sm font-semibold"
              />
              <span class="text-gray-400">s/d</span>
              <input 
                type="month" 
                v-model="endMonth" 
                class="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none text-sm font-semibold"
              />
            </div>

            <button 
              @click="fetchAllAnalytics"
              class="p-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition ml-auto"
              :disabled="loading"
            >
              <Icon name="lucide:refresh-cw" :class="{ 'animate-spin': loading }" class="w-5 h-5 text-gray-600" />
            </button>
          </div>
        </div>

        <!-- KPI Cards -->
        <div v-if="summary" class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div class="bg-white p-4 rounded-xl shadow-sm border-l-4 border-emerald-500">
            <p class="text-xs text-gray-500 uppercase font-bold mb-1">Produk Paling Untung</p>
            <p v-if="summary.mostProfitable" class="text-lg font-black text-gray-900 truncate" :title="summary.mostProfitable.name">
              {{ summary.mostProfitable.name }}
            </p>
            <p v-if="summary.mostProfitable" class="text-xs font-bold text-emerald-600">
              +{{ formatCurrency(summary.mostProfitable.profit) }} profit
            </p>
            <p v-else class="text-lg font-black text-gray-400">Belum ada data</p>
          </div>
          <div class="bg-white p-4 rounded-xl shadow-sm border-l-4 border-blue-500">
            <p class="text-xs text-gray-500 uppercase font-bold mb-1">Avg. Per Transaksi</p>
            <p class="text-xl font-black text-gray-900">{{ formatCurrency(summary.aov) }}</p>
            <p class="text-[10px] text-gray-400 font-bold">Rata-rata nilai belanja</p>
          </div>
          <div class="bg-white p-4 rounded-xl shadow-sm border-l-4 border-orange-500">
            <p class="text-xs text-gray-500 uppercase font-bold mb-1">Avg. Untung / Hari</p>
            <p class="text-xl font-black text-gray-900">{{ formatCurrency(summary.avgProfitPerDay) }}</p>
            <p class="text-[10px] text-gray-400 font-bold">Rata-rata profit harian</p>
          </div>
          <div class="bg-white p-4 rounded-xl shadow-sm border-l-4 border-purple-500">
            <p class="text-xs text-gray-500 uppercase font-bold mb-1">Avg. Transaksi / Hari</p>
            <p class="text-xl font-black text-gray-900">
              {{ (Math.round(summary.avgTransactionsPerDay * 2) / 2).toLocaleString('id-ID') }}
            </p>
            <p class="text-[10px] text-gray-400 font-bold">Rata-rata nota per hari</p>
          </div>
        </div>

        <!-- Charts Grid -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-10">
          <!-- Revenue Trend -->
          <div class="bg-white p-6 rounded-xl shadow-sm col-span-1 lg:col-span-2">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:trending-up" class="w-5 h-5 text-orange-500" />
              Tren Pendapatan & Profit
            </h3>
            <RevenueTrendChart v-if="trendData" :labels="trendData.labels" :datasets="trendData.datasets" />
          </div>

          <!-- Top Products by Qty -->
          <div class="bg-white p-6 rounded-xl shadow-sm">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:package-check" class="w-5 h-5 text-orange-500" />
              Produk Terlaris (Unit)
            </h3>
            <TopProductsChart v-if="topProductsData" :labels="topProductsData.byQuantity.labels" :data="topProductsData.byQuantity.data" label="Unit Terjual" />
          </div>

          <!-- Top Products by Revenue -->
          <div class="bg-white p-6 rounded-xl shadow-sm">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:dollar-sign" class="w-5 h-5 text-orange-500" />
              Produk Paling Menghasilkan (Omset)
            </h3>
            <TopProductsChart v-if="topProductsData" :labels="topProductsData.byRevenue.labels" :data="topProductsData.byRevenue.data" label="Total Omset" :isCurrency="true" />
          </div>

          <!-- Price Distribution -->
          <div class="bg-white p-6 rounded-xl shadow-sm">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:tag" class="w-5 h-5 text-orange-500" />
              Distribusi Tipe Harga Jual
            </h3>
            <PriceDistributionChart v-if="priceDistData" :labels="priceDistData.labels" :data="priceDistData.data" />
          </div>

          <!-- Profit Analysis -->
          <div class="bg-white p-6 rounded-xl shadow-sm">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:banknote" class="w-5 h-5 text-emerald-500" />
              Analisis Total Profit per Produk (Rp)
            </h3>
            <MarginBarChart v-if="marginData" :labels="marginData.labels" :data="marginData.data" :soldCounts="marginData.soldCounts" />
          </div>

          <!-- Time Distribution -->
          <div class="bg-white p-6 rounded-xl shadow-sm">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:clock" class="w-5 h-5 text-orange-500" />
              Pola Jam Transaksi
            </h3>
            <TopProductsChart v-if="heatmapData" :labels="heatmapData.hours.labels" :data="heatmapData.hours.data" label="Jumlah Transaksi" />
          </div>

           <!-- Day Distribution -->
           <div class="bg-white p-6 rounded-xl shadow-sm">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:calendar" class="w-5 h-5 text-orange-500" />
              Pola Hari Transaksi
            </h3>
            <TopProductsChart v-if="heatmapData" :labels="heatmapData.days.labels" :data="heatmapData.days.data" label="Jumlah Transaksi" />
          </div>

          <!-- Out of Stock Products -> Non Aktif -->
          <div class="bg-white p-6 rounded-xl shadow-sm col-span-1 lg:col-span-2">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:package-x" class="w-5 h-5 text-gray-500" />
              Produk Habis ({{ outOfStockProducts.length }})
            </h3>
            <div class="overflow-x-auto max-h-96 overflow-y-auto">
              <table class="w-full text-sm text-left">
                <thead class="bg-gray-50 text-gray-600 font-bold border-b sticky top-0">
                  <tr>
                    <th class="px-4 py-3">Nama Produk</th>
                    <th class="px-4 py-3 text-right">Stok</th>
                    <th class="px-4 py-3 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100">
                  <tr v-for="p in outOfStockProducts" :key="p.id" class="hover:bg-gray-50 transition">
                    <td class="px-4 py-3 font-semibold text-gray-800">
                      <div>{{ getProductDisplayName(p) }}</div>
                      <div v-if="formatModel(p.model)" class="text-xs text-gray-500 font-normal mt-0.5">
                        {{ formatModel(p.model) }}
                      </div>
                    </td>
                    <td class="px-4 py-3 text-right text-red-600 font-bold">{{ p.stock ?? 0 }}</td>
                    <td class="px-4 py-3 text-center">
                      <button
                        class="px-3 py-1.5 rounded-lg bg-red-500 hover:bg-red-600 text-white text-xs font-bold transition disabled:opacity-50"
                        :disabled="deactivatingIds.includes(p.id)"
                        @click="deactivateProduct(p)"
                      >
                        {{ deactivatingIds.includes(p.id) ? 'Memproses...' : 'Non Aktif' }}
                      </button>
                    </td>
                  </tr>
                  <tr v-if="outOfStockProducts.length === 0">
                    <td colspan="3" class="px-4 py-10 text-center text-gray-400">Tidak ada produk habis yang masih aktif ✨</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <!-- Problem Products Table -->
          <div class="bg-white p-6 rounded-xl shadow-sm col-span-1 lg:col-span-2">
            <h3 class="font-bold text-gray-800 mb-4 flex items-center gap-2">
              <Icon name="lucide:alert-triangle" class="w-5 h-5 text-red-500" />
              Produk Butuh Perhatian
            </h3>
            <div class="overflow-x-auto">
              <table class="w-full text-sm text-left">
                <thead class="bg-gray-50 text-gray-600 font-bold border-b">
                  <tr>
                    <th class="px-4 py-3">Nama Produk</th>
                    <th class="px-4 py-3 text-right">Stok</th>
                    <th class="px-4 py-3 text-right">Avg. Margin</th>
                    <th class="px-4 py-3 text-right">Total Terjual</th>
                    <th class="px-4 py-3 text-center">Terakhir Laku</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-100">
                  <tr v-for="p in problemProducts" :key="p.id" class="hover:bg-red-50 transition">
                    <td class="px-4 py-3 font-semibold text-gray-800">
                      <div>{{ getProductDisplayName(p) }}</div>
                      <div v-if="formatModel(p.model)" class="text-xs text-gray-500 font-normal mt-0.5">
                        {{ formatModel(p.model) }}
                      </div>
                    </td>
                    <td class="px-4 py-3 text-right">
                      <span :class="p.stock < 5 ? 'text-red-600 font-bold' : 'text-gray-700'">{{ p.stock }}</span>
                    </td>
                    <td class="px-4 py-3 text-right">
                      <span :class="p.avgMargin < 10 ? 'text-red-600 font-bold' : 'text-gray-700'">{{ p.avgMargin.toFixed(1) }}%</span>
                    </td>
                    <td class="px-4 py-3 text-right text-orange-600 font-bold">{{ p.soldCount }} unit</td>
                    <td class="px-4 py-3 text-center text-gray-500">
                      {{ p.lastSold ? new Date(p.lastSold).toLocaleDateString('id-ID') : 'Belum Pernah' }}
                      <p v-if="p.daysSinceLastSold > 30" class="text-[10px] text-red-500 font-bold">Lama nggak laku!</p>
                    </td>
                  </tr>
                  <tr v-if="problemProducts && problemProducts.length === 0">
                    <td colspan="5" class="px-4 py-10 text-center text-gray-400">Semua aman, nggak ada produk bermasalah! ✨</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <!-- Best Seller Spotlight -->
        <div v-if="summary && summary.bestSeller" class="mt-8 bg-gradient-to-r from-orange-500 to-orange-600 rounded-2xl p-8 text-white shadow-lg flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <p class="text-orange-100 font-bold uppercase tracking-wider text-sm mb-2">Produk Bintang Periode Ini</p>
            <h2 class="text-3xl font-black mb-1">{{ summary.bestSeller.name }}</h2>
            <p class="text-orange-100 text-lg">Terjual sebanyak <span class="font-bold text-white">{{ summary.bestSeller.qty }} unit</span></p>
          </div>
          <div class="bg-white/20 p-4 rounded-full backdrop-blur-sm">
            <Icon name="lucide:award" class="w-16 h-16" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.max-w-7xl {
  padding-bottom: 2rem;
}
</style>
