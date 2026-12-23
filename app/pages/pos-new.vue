<template>
  <div class="fixed inset-0 w-full bg-gradient-to-br from-orange-50 via-amber-50/50 to-orange-50 flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]">
    <!-- App Header -->
    <AppHeader />

    <!-- Main Content - Full Width -->
    <div class="flex-1 flex flex-col min-h-0 overflow-hidden">

      <!-- Top Search & Categories Control Panel -->
      <div class="shrink-0 bg-white/80 backdrop-blur-md border-b border-orange-100/60 shadow-sm py-3 px-4 lg:px-6 z-20">
        <div class="max-w-7xl mx-auto w-full flex flex-col md:flex-row md:items-start justify-between gap-3">
          
          <!-- Search Bar -->
          <div class="flex items-center gap-1.5 sm:gap-2 w-full md:w-auto md:max-w-xl lg:max-w-2xl shrink-0">
            <div class="relative flex-1 min-w-0 md:w-72 lg:w-80" ref="searchWrapperRef">
              <Icon name="lucide:search" class="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none z-10" />
              <input
                id="searchQueryInput"
                name="searchQuery"
                v-model="searchQuery"
                @focus="openSearchDropdown"
                @input="onSearchInput"
                @keydown="onSearchKeydown"
                type="text"
                placeholder="Cari produk..."
                class="w-full pl-10 pr-10 py-2.5 bg-white border border-gray-200 rounded-xl shadow-sm text-sm font-semibold text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-200"
              />
              <button
                v-if="searchQuery"
                @click="searchQuery = ''; closeSearchDropdown()"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition p-0.5"
              >
                <Icon name="lucide:x-circle" class="w-4 h-4" />
              </button>

              <!-- Search Suggestions Dropdown -->
              <SearchAutocompleteDropdown
                v-if="isSearchDropdownOpen"
                :suggestions="searchSuggestions"
                :query="searchQuery"
                :highlighted-index="searchHighlightedIndex"
                @select="onSelectSearchSuggestion"
                @hover="(idx) => searchHighlightedIndex = idx"
              />
            </div>

            <!-- Sort Select Dropdown -->
            <div class="relative shrink-0">
              <select
                id="sortSelect"
                name="sortBy"
                v-model="sortBy"
                class="pl-2.5 sm:pl-3 pr-7 sm:pr-8 py-2.5 bg-white border border-gray-200 hover:border-orange-400 text-gray-600 rounded-xl shadow-sm text-xs font-bold focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all duration-200 appearance-none cursor-pointer"
                title="Urutkan Produk"
              >
                <option value="name-asc">Nama A-Z</option>
                <option value="name-desc">Nama Z-A</option>
                <option value="price-asc">Harga Terendah</option>
                <option value="price-desc">Harga Tertinggi</option>
                <option value="best-seller">🔥 Terlaris</option>
              </select>
              <Icon name="lucide:chevron-down" class="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
            
            <!-- Tombol Scan Barcode Kamera -->
            <button
              @click="isScannerOpen = true"
              type="button"
              class="px-2.5 sm:px-3 py-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-sm transition-all duration-200 active:scale-95 flex items-center gap-1.5 shrink-0 text-xs font-bold cursor-pointer"
              title="Scan Barcode Kamera"
            >
              <Icon name="lucide:scan-line" class="w-4 h-4" />
              <span class="hidden sm:inline">Scan Kamera</span>
            </button>

            <!-- Tombol kembali ke POS Biasa -->
            <button
              type="button"
              @click="switchToClassicPos"
              class="px-2.5 sm:px-3 py-2.5 bg-white border border-gray-200 hover:bg-orange-500 hover:text-white hover:border-orange-500 text-gray-500 rounded-xl shadow-sm transition-all duration-200 active:scale-95 flex items-center gap-1.5 shrink-0 text-xs font-bold cursor-pointer"
              title="Kembali ke POS Biasa dan simpan pilihan"
            >
              <Icon name="lucide:arrow-left" class="w-4 h-4 text-orange-600 group-hover:text-white" />
              <span class="hidden sm:inline">POS Biasa</span>
            </button>
          </div>

          <!-- Quick Categories & Sub-filters Panel -->
          <div class="flex-1 min-w-0">
            <QuickCategoryFilter
              v-model:category="selectedCategory"
              v-model:brand="selectedBrand"
              v-model:jenis="selectedJenis"
              @change-category="onCategoryChange"
            />
          </div>

        </div>
      </div>

      <!-- Products Grid - Full Width -->
      <div
        ref="productListScrollRef"
        class="flex-1 overflow-y-auto px-2 sm:px-3 lg:px-5 pt-3 overscroll-contain touch-pan-y"
        :style="{ 
          paddingBottom: `${(cartStore.items.length > 0 ? cartBarHeight + 16 : 24) + keyboardHeight}px`,
          transition: 'padding-bottom 300ms cubic-bezier(0.16, 1, 0.3, 1)'
        }"
      >
        <!-- Empty State -->
        <div
          v-if="!loading && filteredProducts.length === 0"
          class="flex flex-col items-center justify-center h-full text-center p-6"
        >
          <div class="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-3">
            <Icon
              :name="searchQuery ? 'lucide:search-x' : 'lucide:package-open'"
              class="w-8 h-8 text-gray-300"
            />
          </div>
          <p class="text-gray-500 font-bold text-sm">
            {{ searchQuery ? "Produk nggak ketemu" : "Belum ada produk" }}
          </p>
          <p class="text-xs text-gray-400 mt-1">
            {{ searchQuery ? "Coba cari dengan kata kunci lain." : "Daftar produk masih kosong." }}
          </p>
        </div>

        <!-- Loading State (delayed) -->
        <div
          v-show="showDelayedLoading"
          class="flex items-center justify-center h-full"
        >
          <div class="w-10 h-10 border-[3px] border-orange-500 border-t-transparent rounded-full animate-spin"></div>
        </div>

        <!-- Header Kolom Produk (Tabel untuk Mobile & Desktop) -->
        <div
          v-show="!showDelayedLoading && filteredProducts.length > 0"
          class="grid grid-cols-[1fr_90px_100px] sm:grid-cols-[36px_minmax(140px,1fr)_110px_140px_170px_200px] gap-2 sm:gap-3 px-3 sm:px-4 py-2 bg-orange-100/70 rounded-xl border border-orange-200/80 text-[10px] sm:text-[11px] font-extrabold text-orange-900 uppercase tracking-wider mb-1 max-w-7xl mx-auto w-full items-center shadow-2xs"
        >
          <div class="hidden sm:block"></div>
          <div>Nama Barang</div>
          <div class="hidden sm:block">Merek</div>
          <div class="hidden sm:block">Model</div>
          <div class="text-center">Harga</div>
          <div class="text-center">Aksi</div>
        </div>

        <!-- Product List View (Table Row Layout on Mobile & Desktop) -->
        <div
          v-show="!showDelayedLoading && filteredProducts.length > 0"
          class="flex flex-col gap-1.5 sm:gap-2 max-w-7xl mx-auto w-full pb-2"
        >
          <template v-for="row in displayRows" :key="row.key">
            <!-- Header kategori (level 1, saat "Semua") — warna band per kategori -->
            <div
              v-if="row.type === 'catHeader'"
              class="flex items-center flex-wrap gap-2 px-3 py-2 rounded-lg shadow-md"
              :class="row.palette.catBg"
            >
              <Icon :name="getCategoryIcon(row.category)" class="w-4 h-4 text-white/85 shrink-0" />
              <span class="text-sm font-black text-white uppercase tracking-wide leading-tight">{{ row.category }}</span>
              <span class="text-[10px] font-bold rounded-full px-1.5 py-0.5" :class="row.palette.catChip">{{ row.count }} unit</span>
            </div>
            <!-- Header merek (level 2): Kategori · Merek -->
            <div
              v-else-if="row.type === 'header'"
              class="flex items-center flex-wrap gap-1.5 px-3 py-1 rounded-lg border shadow-2xs backdrop-blur"
              :class="[row.palette.brandBg, row.palette.brandBorder]"
            >
              <Icon name="lucide:tag" class="w-3 h-3 shrink-0" :class="row.palette.brandText" />
              <span
                v-if="row.catLabel"
                class="text-[9px] sm:text-[10px] font-black uppercase tracking-wide leading-tight opacity-80"
                :class="row.palette.brandText"
              >{{ row.catLabel }} ·</span>
              <span class="text-[10px] sm:text-xs font-black uppercase tracking-wide leading-tight" :class="row.palette.brandText">{{ row.brand }}</span>
              <span class="text-[9px] sm:text-[10px] font-bold border rounded-full px-1.5 py-0.5" :class="row.palette.brandChip">{{ row.count }} unit</span>
              <span
                v-for="jc in row.jenisCounts"
                :key="jc.label"
                class="text-[9px] font-semibold border rounded-full px-1.5 py-0.5"
                :class="row.palette.brandChip"
              >
                {{ jc.label }}: {{ jc.count }}
              </span>
            </div>
            <!-- Baris produk -->
            <template v-else>
              <div
                v-for="product in [row.product]"
                :key="row.key"
                :class="[
              'group bg-white rounded-xl border border-gray-200/80 hover:border-orange-300/90 shadow-2xs hover:shadow-md transition-all duration-150 p-2.5 sm:p-3 lg:px-4 text-left relative overflow-hidden',
              'grid grid-cols-[1fr_90px_100px] sm:grid-cols-[36px_minmax(140px,1fr)_110px_140px_170px_200px] gap-2 sm:gap-3 items-center',
              product.stock === 0
                ? 'opacity-50 cursor-not-allowed bg-gray-50/70 grayscale'
                : 'hover:bg-orange-50/20 cursor-pointer active:scale-[0.995]'
            ]"
            @click="product.stock > 0 && addProductToCart(product, 'umum')"
          >
            <!-- Highlight bar on hover -->
            <div
              v-if="product.stock > 0"
              class="absolute left-0 top-0 bottom-0 w-1 bg-transparent group-hover:bg-orange-500 transition-colors"
            />

            <!-- 1. Icon Indicator (Desktop only) -->
            <div
              :class="[
                'hidden sm:flex w-9 h-9 rounded-lg items-center justify-center shrink-0 text-xs font-bold transition-colors',
                product.stock === 0
                  ? 'bg-red-50 text-red-500 border border-red-100'
                  : 'bg-orange-100/60 group-hover:bg-orange-500 text-orange-600 group-hover:text-white'
              ]"
            >
              <Icon
                :name="product.stock === 0 ? 'lucide:package-x' : 'lucide:package'"
                class="w-4 h-4"
              />
            </div>

            <!-- 2. Nama Barang & Badges (Stok, Merek, Model di Mobile) -->
            <div class="min-w-0 flex flex-col justify-center">
              <h3 class="font-bold text-xs sm:text-sm text-gray-800 group-hover:text-orange-600 transition-colors leading-snug truncate" :title="row.displayName">
                {{ row.displayName }}
              </h3>
              <div class="mt-0.5 flex flex-wrap items-center gap-1">
                <!-- Stok Badge -->
                <span
                  :class="[
                    'inline-flex items-center gap-1 font-bold px-1.5 py-0.2 rounded text-[10px]',
                    product.stock === 0
                      ? 'bg-red-100 text-red-700'
                      : product.stock < 5
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                  ]"
                >
                  <span
                    :class="[
                      'w-1.5 h-1.5 rounded-full',
                      product.stock === 0
                        ? 'bg-red-500'
                        : product.stock < 5
                          ? 'bg-amber-500 animate-pulse'
                          : 'bg-emerald-500'
                    ]"
                  />
                  {{ product.stock === 0 ? 'Habis' : `Stok: ${product.stock}` }}
                </span>

                <!-- Merek Badge on Mobile -->
                <span
                  v-if="product.brand && product.brand !== 'No Brand' && product.brand.trim() !== ''"
                  class="sm:hidden px-1.5 py-0.2 rounded bg-gray-100 text-gray-600 text-[10px] font-bold border border-gray-200/60 truncate max-w-[80px]"
                >
                  {{ product.brand }}
                </span>

                <!-- Model Badge on Mobile -->
                <span
                  v-if="product.model && product.model.trim() !== '' && product.model !== '-' && product.model.toLowerCase() !== 'standar' && product.model.toLowerCase() !== 'standard'"
                  class="sm:hidden px-1.5 py-0.2 rounded bg-gray-100 text-gray-500 text-[10px] font-semibold border border-gray-200/60 truncate max-w-[80px]"
                >
                  {{ product.model }}
                </span>
              </div>
            </div>

            <!-- 3. Merek (Desktop) -->
            <div class="hidden sm:block min-w-0 text-xs font-semibold text-gray-600">
              <span v-if="product.brand && product.brand !== 'No Brand' && product.brand.trim() !== ''" class="px-2 py-0.5 rounded-md bg-gray-100/90 border border-gray-200/60 inline-block truncate max-w-full text-[11px]">
                {{ product.brand }}
              </span>
              <span v-else class="text-gray-300 font-normal text-xs">-</span>
            </div>

            <!-- 4. Model (Desktop) -->
            <div class="hidden sm:block min-w-0 text-xs font-semibold text-gray-500">
              <span v-if="product.model && product.model.trim() !== '' && product.model !== '-' && product.model.toLowerCase() !== 'standar' && product.model.toLowerCase() !== 'standard'" class="px-2 py-0.5 rounded-md bg-gray-100/90 border border-gray-200/60 inline-block truncate max-w-full text-[11px]">
                {{ product.model }}
              </span>
              <span v-else class="text-gray-300 font-normal text-xs">-</span>
            </div>

            <!-- 5. Harga -->
            <div class="min-w-0 text-center">
              <p class="text-xs sm:text-base font-black text-orange-600 leading-tight">
                {{ formatCurrency(product.askingPrice) }}
              </p>
              <p class="text-[9px] sm:text-[11px] text-gray-400 font-semibold mt-0.5">
                Pas: <span class="text-gray-600 font-bold">{{ formatCurrency(product.fixedPrice) }}</span>
              </p>
              <p v-if="product.buyPrice" class="text-[9px] sm:text-[11px] text-gray-400 font-semibold mt-0.5">
                Modal: <span class="text-gray-600 font-bold">{{ formatCurrency(product.buyPrice) }}</span>
              </p>
              <!-- Harga teknisi di mobile (desktop sudah via tombol Tek) -->
              <p
                v-if="product.servicePrice"
                class="sm:hidden text-[9px] text-blue-400 font-semibold mt-0.5"
              >
                Tek: <span class="text-blue-600 font-bold">{{ formatCurrency(product.servicePrice) }}</span>
              </p>
            </div>

            <!-- 6. Aksi -->
            <div class="flex items-center justify-center gap-1 shrink-0">
              <button
                :disabled="product.stock === 0"
                @click.stop="addProductToCart(product, 'umum')"
                :class="[
                  'px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold rounded-lg sm:rounded-xl transition-all duration-150 flex items-center gap-1 shadow-2xs active:scale-95',
                  product.stock === 0
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed border border-gray-200'
                    : 'bg-orange-500 hover:bg-orange-600 text-white shadow-orange-500/20 group-hover:shadow-md'
                ]"
              >
                <Icon name="lucide:plus" class="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Tambah</span>
              </button>
            </div>
              </div>
            </template>
          </template>
        </div>
      </div>
    </div>

    <!-- Gradient Fade to prevent product cards from clashing with cart bar when scrolling -->
    <div
      v-if="cartStore.items.length > 0"
      class="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-orange-50 via-orange-50/90 to-transparent pointer-events-none z-30"
      :style="{ 
        transform: `translateY(-${keyboardHeight}px)`,
        transition: 'transform 300ms cubic-bezier(0.16, 1, 0.3, 1)'
      }"
    />

    <!-- ═══════════════ Floating Bottom Controls ═══════════════ -->
    <div
      ref="cartBarWrapper"
      class="absolute bottom-0 left-0 right-0 z-40 px-3 lg:px-5 pb-3 pointer-events-none"
      :style="{ 
        transform: `translateY(-${keyboardHeight}px)`,
        transition: 'transform 300ms cubic-bezier(0.16, 1, 0.3, 1)',
        paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))'
      }"
    >
      <div class="max-w-5xl mx-auto w-full flex flex-col gap-2.5 pointer-events-auto">

        <!-- Floating Cart Bar -->
        <Transition
          enter-active-class="transition-all duration-300 ease-out"
          enter-from-class="translate-y-4 opacity-0"
          enter-to-class="translate-y-0 opacity-100"
          leave-active-class="transition-all duration-200 ease-in"
          leave-from-class="translate-y-0 opacity-100"
          leave-to-class="translate-y-4 opacity-0"
        >
          <div
            v-if="cartStore.items.length > 0"
            class="bg-white/90 backdrop-blur-xl rounded-2xl shadow-[0_-2px_25px_rgba(0,0,0,0.08)] border border-white/60 px-4 py-3"
          >
            <!-- Mobile: 2 baris (info + bayar, lalu aksi harga). md ke atas: 1 baris -->
            <div class="flex flex-wrap md:flex-nowrap items-center gap-x-2 gap-y-2.5 md:gap-x-3">
              <!-- Left: Cart Info -->
              <div class="order-1 flex-1 flex items-center gap-3 min-w-0">
                <div class="hidden min-[390px]:block bg-orange-100 text-orange-600 rounded-xl p-2 shrink-0">
                  <Icon name="lucide:shopping-bag" class="w-5 h-5" />
                </div>
                <div class="min-w-0">
                  <p class="text-[11px] font-bold text-gray-400 uppercase tracking-wide">{{ cartStore.totalItems }} item</p>
                  <p class="text-lg font-black text-gray-800 truncate leading-tight">{{ formatCurrency(cartStore.totalRevenue) }}</p>
                  <!-- Preview untung (nominal) -->
                  <p
                    class="text-[11px] font-bold mt-0.5 leading-tight"
                    :class="cartStore.totalProfit >= 0 ? 'text-emerald-600' : 'text-red-500'"
                  >
                    {{ cartStore.totalProfit >= 0 ? 'Untung' : 'Rugi' }}: {{ formatCurrency(cartStore.totalProfit) }}
                  </p>
                </div>
              </div>
              <!-- Aksi harga & clear: baris kedua di mobile -->
              <div class="order-3 md:order-2 w-full md:w-auto flex items-center gap-1.5 sm:gap-2 md:shrink-0">
                <!-- Pas harga item terakhir -->
                <button
                  v-if="lastCartItem"
                  @click="pasLastItem"
                  class="px-2.5 sm:px-3 lg:px-4 py-2 sm:py-2.5 bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-700 border border-emerald-200 hover:border-emerald-400 font-bold text-xs lg:text-sm rounded-xl transition-all active:scale-95 flex-1 md:flex-none flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer"
                  :title="`Harga pas item terakhir (${lastCartItem.productName}): ${formatCurrency(lastCartItem.fixedPrice || lastCartItem.askingPrice)}`"
                >
                  <Icon name="lucide:badge-check" class="w-4 h-4" />
                  <span>Pas</span>
                </button>
                <!-- Teknisi harga item terakhir (jika ada) -->
                <button
                  v-if="lastCartItem && lastCartItem.servicePrice"
                  @click="serviceLastItem"
                  class="px-2.5 sm:px-3 lg:px-4 py-2 sm:py-2.5 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-700 border border-blue-200 hover:border-blue-400 font-bold text-xs lg:text-sm rounded-xl transition-all active:scale-95 flex-1 md:flex-none flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer"
                  :title="`Harga teknisi item terakhir (${lastCartItem.productName}): ${formatCurrency(lastCartItem.servicePrice)}`"
                >
                  <Icon name="lucide:wrench" class="w-4 h-4" />
                  <span>Teknisi</span>
                </button>
                <!-- Clear keranjang -->
                <button
                  @click="handleClearCart"
                  class="px-2.5 sm:px-3 lg:px-3.5 py-2 sm:py-2.5 bg-red-50 hover:bg-red-100 active:bg-red-200 text-red-600 border border-red-200 hover:border-red-300 font-bold text-xs lg:text-sm rounded-xl transition-all active:scale-95 flex-1 md:flex-none flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer"
                  title="Kosongkan Keranjang"
                >
                  <Icon name="lucide:trash-2" class="w-4 h-4" />
                  <span>Clear</span>
                </button>
              </div>
              <!-- Keranjang & Bayar -->
              <div class="order-2 md:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
                <!-- Buka Drawer Keranjang -->
                <button
                  @click="showCartDrawer = true"
                  class="px-2.5 sm:px-3 lg:px-4 py-2 sm:py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs lg:text-sm rounded-xl transition-all active:scale-95 flex items-center gap-1 sm:gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Icon name="lucide:list" class="w-4 h-4" />
                  <span class="hidden sm:inline">Keranjang</span>
                </button>
                <!-- Bayar -->
                <button
                  @click="openPaymentModal"
                  :disabled="cartStore.isProcessing"
                  class="px-3.5 sm:px-4 lg:px-5 py-2 sm:py-2.5 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:from-gray-300 disabled:to-gray-400 text-white font-bold text-xs lg:text-sm rounded-xl shadow-lg shadow-green-500/20 transition-all active:scale-95 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Icon
                    name="lucide:loader-2"
                    v-if="cartStore.isProcessing"
                    class="w-4 h-4 animate-spin"
                  />
                  {{ cartStore.isProcessing ? "Proses..." : "Bayar" }}
                </button>
              </div>
            </div>
          </div>
        </Transition>

      </div>
    </div>

    <!-- ═══════════════ Cart Drawer ═══════════════ -->
    <!-- Backdrop -->
    <Transition
      enter-active-class="transition-opacity duration-300 ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-200 ease-in"
      leave-to-class="opacity-0"
    >
      <div
        v-if="showCartDrawer"
        @click="showCartDrawer = false"
        class="absolute inset-0 z-50 bg-black/40 backdrop-blur-sm"
      />
    </Transition>
    <!-- Panel -->
    <Transition
      enter-active-class="transition-transform duration-300 ease-out"
      enter-from-class="translate-x-full"
      leave-active-class="transition-transform duration-200 ease-in"
      leave-to-class="translate-x-full"
    >
      <div
        v-if="showCartDrawer"
        class="absolute right-0 top-0 bottom-0 z-50 w-full max-w-md bg-white shadow-2xl flex flex-col"
        :style="{ 
          bottom: `${keyboardHeight}px`,
          transition: 'bottom 300ms cubic-bezier(0.16, 1, 0.3, 1)'
        }"
      >
        <!-- Drawer Header -->
        <div class="bg-gradient-to-r from-orange-500 to-orange-600 px-5 py-4 flex items-center justify-between shrink-0 pt-[calc(1rem+env(safe-area-inset-top))]">
          <div>
            <h2 class="text-lg font-bold text-white flex items-center gap-2">
              <Icon name="lucide:shopping-cart" class="w-5 h-5" />
              Keranjang
            </h2>
            <p class="text-sm text-orange-100">{{ cartStore.totalItems }} item</p>
          </div>
          <button
            @click="showCartDrawer = false"
            class="text-white/80 hover:text-white hover:bg-white/10 p-2 rounded-xl transition"
          >
            <Icon name="lucide:x" class="w-5 h-5" />
          </button>
        </div>

        <!-- Transaction DateTime -->
        <div class="border-b px-5 py-3 bg-orange-50/50 shrink-0">
          <div class="flex items-center gap-2 mb-1.5">
            <Icon name="lucide:calendar-days" class="w-3.5 h-3.5 text-orange-500" />
            <span class="text-xs font-bold text-gray-600">Waktu Transaksi</span>
          </div>
          <input
            id="transactionDateTimeDrawer"
            name="transactionDateTimeDrawer"
            v-model="transactionDateTime"
            type="datetime-local"
            @input="stopLiveClock"
            class="w-full px-3 py-2 border border-orange-200/60 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-orange-400 bg-white transition"
          />
        </div>

        <!-- Empty Cart -->
        <div
          v-if="cartStore.items.length === 0"
          class="flex-1 flex flex-col items-center justify-center text-gray-400 p-6"
        >
          <div class="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-3">
            <Icon name="lucide:shopping-bag" class="w-8 h-8 text-gray-300" />
          </div>
          <p class="font-semibold text-sm">Keranjang masih kosong</p>
          <p class="text-xs mt-1">Tap produk untuk menambahkan</p>
        </div>

        <!-- Cart Items -->
        <div v-else class="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 overscroll-contain">
          <div
            v-for="item in cartStore.items"
            :key="item.id"
            class="bg-gray-50/80 rounded-xl p-3.5 border border-gray-100"
          >
            <!-- Product Info -->
            <div class="flex items-start justify-between mb-2.5">
              <div class="min-w-0 flex-1">
                <p class="font-bold text-sm text-gray-800 leading-snug">{{ item.productName }}</p>
                <p class="text-[11px] text-gray-400 font-medium mt-0.5">
                  {{ item.brand }}{{ item.model && item.model !== '-' ? ` · ${item.model}` : '' }}
                  <span
                    v-if="item.servicePrice"
                    :class="item.stockType === 'service' ? 'bg-blue-100 text-blue-700' : 'bg-orange-100 text-orange-700'"
                    class="ml-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase inline-block"
                  >
                    {{ item.stockType === 'service' ? 'Teknisi' : 'Umum' }}
                  </span>
                </p>
              </div>
              <button
                @click="cartStore.removeFromCart(item.id)"
                class="text-gray-300 hover:text-red-500 p-1 -mr-1 transition shrink-0"
              >
                <Icon name="lucide:trash-2" class="w-4 h-4" />
              </button>
            </div>

            <!-- Qty & Price Row -->
            <div class="flex items-center gap-3 mb-2.5">
              <!-- Quantity + Tombol Harga Pas -->
              <div class="flex items-center gap-1.5 shrink-0">
                <div class="flex items-center bg-white border border-gray-200 rounded-lg overflow-hidden">
                  <button
                    @click="cartStore.updateQuantity(item.id, item.quantity - 1)"
                    class="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-500 font-bold transition"
                  >−</button>
                  <input
                    :id="'qty-' + item.id"
                    name="quantity"
                    :value="item.quantity"
                    @input="(e: any) => cartStore.updateQuantity(item.id, parseInt(e.target.value, 10) || 1)"
                    type="number"
                    min="1"
                    class="w-10 text-center text-sm font-bold border-l border-r border-gray-200 py-1 focus:outline-none bg-transparent"
                  />
                  <button
                    @click="cartStore.updateQuantity(item.id, item.quantity + 1)"
                    class="w-8 h-8 flex items-center justify-center hover:bg-gray-100 text-gray-500 font-bold transition"
                  >+</button>
                </div>
                <!-- Langsung pakai harga pas produk -->
                <button
                  v-if="item.fixedPrice"
                  type="button"
                  @click="setPriceToFixed(item.id)"
                  class="h-8 px-1.5 bg-emerald-50 hover:bg-emerald-100 active:bg-emerald-200 text-emerald-700 border border-emerald-200 hover:border-emerald-400 font-bold text-[10px] rounded-md transition active:scale-95 flex items-center gap-0.5 shrink-0 select-none touch-manipulation cursor-pointer"
                  :title="`Langsung pakai harga pas: ${formatCurrency(item.fixedPrice || 0)}`"
                >
                  <Icon name="lucide:badge-check" class="w-3 h-3" />
                  Pas
                </button>
                <!-- Langsung pakai harga teknisi produk -->
                <button
                  v-if="item.servicePrice"
                  type="button"
                  @click="setPriceToService(item.id)"
                  class="h-8 px-1.5 bg-blue-50 hover:bg-blue-100 active:bg-blue-200 text-blue-700 border border-blue-200 hover:border-blue-400 font-bold text-[10px] rounded-md transition active:scale-95 flex items-center gap-0.5 shrink-0 select-none touch-manipulation cursor-pointer"
                  :title="`Langsung pakai harga teknisi: ${formatCurrency(item.servicePrice || 0)}`"
                >
                  <Icon name="lucide:wrench" class="w-3 h-3" />
                  Tek
                </button>
              </div>

              <!-- Price Input -->
              <div class="flex items-center gap-1 flex-1 min-w-0">
                <button
                  type="button"
                  @click="adjustPrice(item.id, item.soldPrice, -getSmartStep(item.soldPrice))"
                  class="h-9 px-2 min-w-[38px] bg-orange-100 hover:bg-orange-200 active:bg-orange-300 text-orange-800 font-bold rounded-lg transition active:scale-95 flex items-center justify-center text-xs shrink-0 select-none touch-manipulation border border-orange-200"
                  :title="stepSentence(item.soldPrice, 'Kurang')"
                >
                  -{{ stepRb(item.soldPrice) }}
                </button>
                <div class="relative flex-1 min-w-0">
                  <span class="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400 font-bold select-none pointer-events-none">Rp</span>
                  <input
                    :id="'price-' + item.id"
                    name="price"
                    :value="item.soldPrice ? formatNumber(item.soldPrice) : ''"
                    @input="handlePriceInput(item.id, $event)"
                    type="text"
                    inputmode="numeric"
                    class="w-full pl-7 pr-2 py-1.5 border border-orange-200 rounded-lg font-bold text-sm text-right focus:outline-none focus:ring-2 focus:ring-orange-400 bg-orange-50/50 transition h-9"
                  />
                </div>
                <button
                  type="button"
                  @click="adjustPrice(item.id, item.soldPrice, getSmartStep(item.soldPrice))"
                  class="h-9 px-2 min-w-[38px] bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white font-bold rounded-lg transition active:scale-95 flex items-center justify-center text-xs shrink-0 select-none touch-manipulation shadow-xs"
                  :title="stepSentence(item.soldPrice, 'Tambah')"
                >
                  +{{ stepRb(item.soldPrice) }}
                </button>
              </div>
            </div>

            <!-- Below-cost warning -->
            <p
              v-if="item.soldPrice < item.buyPrice"
              class="text-[10px] text-red-500 font-bold flex items-center gap-1 mb-2"
            >
              <Icon name="lucide:alert-circle" class="w-3 h-3" />
              Di bawah modal ({{ formatCurrency(item.buyPrice) }})
            </p>

            <!-- Subtotal & Profit -->
            <div class="flex items-center justify-between text-xs bg-white/80 rounded-lg px-2.5 py-2 border border-gray-100/50">
              <div>
                <span class="text-gray-400 font-medium">Subtotal</span>
                <p class="font-bold text-gray-700">{{ formatCurrency(item.soldPrice * item.quantity) }}</p>
              </div>
              <div class="text-right">
                <span class="text-gray-400 font-medium">Untung</span>
                <p
                  class="font-bold"
                  :class="item.soldPrice - item.buyPrice > 0 ? 'text-emerald-600' : 'text-red-500'"
                >
                  {{ formatCurrency((item.soldPrice - item.buyPrice) * item.quantity) }}
                </p>
              </div>
            </div>
          </div>
        </div>

        <!-- Cart Summary -->
        <div class="border-t bg-gray-50/80 px-5 py-3 space-y-1.5 shrink-0">
          <div class="flex justify-between items-center text-sm">
            <span class="text-gray-500 font-medium">Total Item</span>
            <span class="font-bold text-gray-700">{{ cartStore.totalItems }}</span>
          </div>
          <div class="flex justify-between items-center">
            <span class="text-gray-500 font-medium text-sm">Omset</span>
            <span class="font-black text-lg text-gray-800">{{ formatCurrency(cartStore.totalRevenue) }}</span>
          </div>
          <div class="flex justify-between items-center bg-emerald-50 -mx-5 px-5 py-2.5 border-y border-emerald-100">
            <span class="text-emerald-700 font-bold text-sm">Untung Bersih</span>
            <div class="text-right">
              <span class="font-black text-lg text-emerald-600">{{ formatCurrency(cartStore.totalProfit) }}</span>
              <span
                v-if="cartStore.totalCost > 0"
                class="text-[10px] text-emerald-500 font-bold block leading-tight"
              >
                {{ ((cartStore.totalProfit / cartStore.totalCost) * 100).toFixed(1) }}% dari modal
              </span>
            </div>
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="px-5 py-3 space-y-2 shrink-0" style="padding-bottom: calc(0.75rem + env(safe-area-inset-bottom));">
          <button
            @click="openPaymentModal"
            :disabled="cartStore.items.length === 0 || cartStore.isProcessing"
            class="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 disabled:from-gray-300 disabled:to-gray-400 disabled:cursor-not-allowed text-white font-bold text-base rounded-xl shadow-lg shadow-green-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
          >
            <Icon
              name="lucide:loader-2"
              v-if="cartStore.isProcessing"
              class="w-5 h-5 animate-spin"
            />
            {{ cartStore.isProcessing ? "Memproses..." : "Bayar Sekarang" }}
          </button>
          <button
            @click="handleClearCart"
            :disabled="cartStore.items.length === 0"
            class="w-full py-2.5 bg-white hover:bg-red-50 border border-gray-200 hover:border-red-200 disabled:bg-gray-100 disabled:cursor-not-allowed text-gray-500 hover:text-red-500 font-semibold text-sm rounded-xl transition-all active:scale-[0.98]"
          >
            Kosongin Keranjang
          </button>
        </div>
      </div>
    </Transition>

    <!-- ═══════════════ Success Toast ═══════════════ -->
    <Transition name="fade">
      <div
        v-if="showSuccessMessage"
        class="absolute left-4 right-4 sm:left-6 sm:right-auto z-[60] flex items-center gap-2 px-5 py-3 bg-gray-800 text-white rounded-xl shadow-2xl font-semibold text-sm"
        :style="{ 
          transform: `translateY(-${keyboardHeight}px)`,
          transition: 'transform 300ms cubic-bezier(0.16, 1, 0.3, 1)',
          // Naik ke atas bar keranjang saat bar tampil, supaya tidak menutupinya
          bottom: cartStore.items.length > 0 ? `${cartBarHeight + 12}px` : 'calc(1.5rem + env(safe-area-inset-bottom))'
        }"
      >
        <Icon name="lucide:check-circle" class="w-4 h-4 text-green-400 shrink-0" />
        {{ successMessage }}
      </div>
    </Transition>

    <!-- ═══════════════ Payment Modal (preserved) ═══════════════ -->
    <Transition
      enter-active-class="transition-all duration-300 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition-all duration-200 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div v-if="showPaymentModal" class="absolute inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <div 
          class="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden"
          :style="{ 
            transform: `translateY(-${keyboardHeight / 2}px)`,
            transition: 'transform 300ms cubic-bezier(0.16, 1, 0.3, 1)'
          }"
        >

          <!-- Header -->
          <div class="bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-4 text-white flex justify-between items-center">
            <div class="flex items-center gap-2">
              <Icon name="lucide:banknote" class="w-6 h-6" />
              <h3 class="font-bold text-lg">Pembayaran Kasir</h3>
            </div>
            <button @click="closePaymentModal" class="text-white/80 hover:text-white p-1 hover:bg-white/10 rounded-full transition">
              <Icon name="lucide:x" class="w-5 h-5" />
            </button>
          </div>

          <!-- Content -->
          <div class="p-6 space-y-6">
            <!-- Total Tagihan -->
            <div class="bg-orange-50 rounded-xl p-4 border border-orange-100 flex justify-between items-center">
              <span class="text-sm font-semibold text-gray-600 uppercase tracking-wider">Total Tagihan</span>
              <span class="text-2xl font-black text-orange-600">{{ formatCurrency(cartStore.totalRevenue) }}</span>
            </div>

            <!-- Input Pembayaran -->
            <div class="space-y-2">
              <label class="text-sm font-bold text-gray-700 block">Jumlah Uang Diterima:</label>
              <div class="relative">
                <span class="absolute left-3 top-1/2 -translate-y-1/2 text-lg font-black text-gray-500">Rp</span>
                <input
                  id="paidAmountInput"
                  name="paidAmount"
                  :value="paidAmountInput"
                  @input="handlePaidAmountInput"
                  type="text"
                  inputmode="numeric"
                  placeholder="Masukkan nominal bayar..."
                  autofocus
                  class="w-full pl-10 pr-4 py-3 border-2 border-gray-200 rounded-xl text-right text-xl font-black text-gray-900 focus:outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-200 bg-gray-50/50 transition-all"
                />
              </div>
            </div>

            <!-- Saran Nominal -->
            <div class="space-y-2">
              <span class="text-xs font-bold text-gray-500 uppercase tracking-wider block">Saran Nominal Uang:</span>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="suggest in paymentSuggestions"
                  :key="suggest.value"
                  @click="selectSuggestion(suggest.value)"
                  class="px-3.5 py-2 bg-gray-100 hover:bg-orange-500 hover:text-white text-gray-700 text-xs font-bold rounded-lg border border-gray-200 hover:border-orange-500 transition active:scale-95 flex items-center justify-center gap-1 shadow-sm"
                >
                  <Icon v-if="suggest.label === 'Uang Pas'" name="lucide:check-circle" class="w-3.5 h-3.5" />
                  {{ suggest.label }}
                </button>
              </div>
            </div>

            <!-- Kembalian -->
            <div
              v-if="changeAmount >= 0"
              class="rounded-xl p-4 flex justify-between items-center transition-all"
              :class="changeAmount === 0 ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-blue-50 border border-blue-200 text-blue-800'"
            >
              <span class="text-sm font-bold uppercase tracking-wider">Kembalian</span>
              <span class="text-xl font-black">{{ formatCurrency(changeAmount) }}</span>
            </div>

            <div v-else-if="paidAmountValue > 0 && changeAmount < 0" class="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3 text-center text-xs font-bold flex items-center justify-center gap-2">
              <Icon name="lucide:alert-circle" class="w-4 h-4 shrink-0" />
              Uang kurang {{ formatCurrency(Math.abs(changeAmount)) }}!
            </div>
          </div>

          <!-- Footer -->
          <div class="bg-gray-50 px-6 py-4 border-t flex flex-wrap sm:flex-nowrap justify-end gap-2.5">
            <button
              @click="closePaymentModal"
              :disabled="cartStore.isProcessing || isPrintingStruk"
              class="px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-100 text-gray-700 font-bold rounded-xl transition active:scale-95 text-sm"
            >
              Batal
            </button>
            <button
              @click="handleCheckout(true)"
              :disabled="cartStore.isProcessing || isPrintingStruk || (paidAmountValue > 0 && changeAmount < 0)"
              class="px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-md transition active:scale-95 text-sm flex items-center justify-center gap-1.5"
              title="Bayar dan langsung cetak struk via Bluetooth"
            >
              <Icon :name="(cartStore.isProcessing && willPrintReceipt) || isPrintingStruk ? 'lucide:loader-2' : 'lucide:printer'" :class="{ 'animate-spin': (cartStore.isProcessing && willPrintReceipt) || isPrintingStruk }" class="w-4 h-4" />
              <span>Bayar & Cetak</span>
            </button>
            <button
              @click="handleCheckout(false)"
              :disabled="cartStore.isProcessing || isPrintingStruk || (paidAmountValue > 0 && changeAmount < 0)"
              class="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-bold rounded-xl shadow-sm transition active:scale-95 text-sm flex items-center justify-center gap-1.5"
            >
              <Icon :name="cartStore.isProcessing && !willPrintReceipt ? 'lucide:loader-2' : 'lucide:check'" :class="{ 'animate-spin': cartStore.isProcessing && !willPrintReceipt }" class="w-4 h-4" />
              <span>Bayar</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Barcode Scanner Modal Component -->
    <BarcodeScannerModal
      :is-open="isScannerOpen"
      :cart-items="cartStore.items"
      :total-amount="cartStore.totalRevenue"
      :last-scanned-item="lastScannedName"
      @close="isScannerOpen = false"
      @scan="handleCameraScan"
      @pay="openPaymentModal"
      @increment-qty="handleScannerIncrementQty"
      @decrement-qty="handleScannerDecrementQty"
      @remove-item="(id) => cartStore.removeFromCart(id)"
    />

    <!-- Tawaran Cetak Struk (muncul setelah checkout sukses) -->
    <Transition
      enter-active-class="transition-all duration-200 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition-all duration-150 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="showPrintOffer"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      >
        <div class="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-gray-100 flex flex-col gap-4">
          <div class="flex items-center gap-3">
            <div class="p-2.5 bg-green-100 text-green-600 rounded-xl">
              <Icon name="lucide:check-circle" class="w-6 h-6" />
            </div>
            <div>
              <h4 class="font-bold text-base text-gray-900">Transaksi Berhasil!</h4>
              <p class="text-xs text-gray-500">
                Total:
                <span class="font-bold text-gray-900">{{ formatCurrency(lastCheckoutSummary.totalAmount) }}</span>
                <template v-if="lastCheckoutSummary.paidAmount != null && lastCheckoutSummary.paidAmount > 0">
                  • Kembali:
                  <span class="font-bold text-orange-600">{{ formatCurrency(Math.max(0, lastCheckoutSummary.paidAmount - lastCheckoutSummary.totalAmount)) }}</span>
                </template>
              </p>
            </div>
          </div>

          <p v-if="isTrxFetchFailed" class="text-sm text-red-600 bg-red-50 rounded-lg p-3">
            Gagal menyiapkan data struk. Cetak ulang dari menu Profit → pilih transaksi ini.
          </p>

          <!-- Cetak utama (auto-detect: Thermer di iOS, Web Bluetooth di Chrome, Browser selainnya) -->
          <button
            @click="printReceipt(lastTransaction)"
            :disabled="isFetchingTrx || isTrxFetchFailed || !lastTransaction || isPrintingStruk"
            type="button"
            class="w-full px-4 py-3 bg-gradient-to-r disabled:from-gray-400 disabled:to-gray-400 disabled:cursor-not-allowed"
            :class="isIOSFlag
              ? 'from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600'
              : 'from-sky-600 to-sky-500 hover:from-sky-700 hover:to-sky-600'"
            :title="isIOSFlag ? 'Cetak Struk Thermal via Aplikasi Thermer' : 'Cetak langsung ke printer Bluetooth 80mm'"
          >
            <span class="w-full flex items-center justify-center gap-3 text-left">
              <Icon
                :name="isPrintingStruk ? 'lucide:loader-2' : 'lucide:printer'"
                :class="['w-5 h-5 shrink-0 text-white', { 'animate-spin': isPrintingStruk }]"
              />
              <span class="flex flex-col leading-tight">
                <span class="text-sm font-extrabold tracking-wide text-white">
                  {{ isPrintingStruk ? 'Mencetak...' : (isIOSFlag ? 'Cetak Struk (Thermer iOS)' : 'Cetak Struk Thermal') }}
                </span>
                <span class="text-[10px] font-medium" :class="isIOSFlag ? 'text-orange-100' : 'text-sky-100'">
                  {{ isIOSFlag ? 'Aplikasi Thermer • Bluetooth POS-80' : (hasBluetooth ? 'Printer Bluetooth 80mm' : 'Cetak via Browser (PDF)') }}
                </span>
              </span>
            </span>
          </button>

          <!-- Opsi sekunder -->
          <div class="flex items-center justify-center gap-2">
            <button
              v-if="!isIOSFlag"
              @click="printViaRawBT(lastTransaction)"
              :disabled="isFetchingTrx || isTrxFetchFailed || !lastTransaction"
              type="button"
              class="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
              title="Cetak via Aplikasi RawBT di Android"
            >
              <Icon name="lucide:smartphone" class="w-3.5 h-3.5 text-emerald-600" />
              <span>RawBT</span>
            </button>
            <button
              @click="printReceipt(lastTransaction, 'browser')"
              :disabled="isFetchingTrx || isTrxFetchFailed || !lastTransaction"
              type="button"
              class="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 border border-gray-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
              title="Cetak format Browser / PDF"
            >
              <Icon name="lucide:file-text" class="w-3.5 h-3.5 text-gray-500" />
              <span>PDF</span>
            </button>
            <button
              v-if="!isIOSFlag && hasBluetooth"
              @click="changePrinter(lastTransaction)"
              :disabled="isFetchingTrx || isTrxFetchFailed || !lastTransaction || isPrintingStruk"
              type="button"
              class="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 rounded-lg text-xs font-bold flex items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-xs disabled:opacity-50"
              title="Lupakan printer tersimpan dan pilih printer lain"
            >
              <Icon name="lucide:refresh-ccw" class="w-3.5 h-3.5 text-sky-600" />
              <span>Ganti Printer</span>
            </button>
          </div>

          <button
            @click="closePrintOffer"
            type="button"
            class="w-full py-2 text-gray-400 hover:text-gray-600 text-xs font-semibold text-center transition cursor-pointer"
          >
            Nanti saja — cetak ulang dari menu Profit
          </button>
        </div>
      </div>
    </Transition>

    <!-- Fallback modal: cetak gagal / Thermer belum terbuka -->
    <Transition
      enter-active-class="transition-all duration-200 ease-out"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition-all duration-150 ease-in"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="isFallbackModalOpen"
        class="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      >
        <div class="bg-white rounded-2xl w-full max-w-md p-6 shadow-2xl border border-gray-100 flex flex-col gap-4">
          <div class="flex items-center gap-3">
            <div class="p-2.5 bg-orange-100 text-orange-600 rounded-xl">
              <Icon name="lucide:alert-circle" class="w-6 h-6" />
            </div>
            <div>
              <h4 class="font-bold text-base text-gray-900">{{ isIOSFlag ? 'Thermer Belum Terbuka' : 'Gagal Cetak Bluetooth' }}</h4>
              <p class="text-xs text-gray-500">Pilih opsi pencetakan struk di bawah</p>
            </div>
          </div>

          <p v-if="strukPrintError" class="text-sm text-red-600 bg-red-50 rounded-lg p-3">
            {{ strukPrintError }}
          </p>

          <p class="text-sm text-gray-600 leading-relaxed">
            <template v-if="isIOSFlag">
              Jika aplikasi <strong class="text-gray-900">Thermer</strong> belum terinstal di iPhone Anda, unduh gratis dari App Store.
            </template>
            <template v-else>
              Pastikan printer Bluetooth sudah menyala dan dalam jangkauan. Anda bisa coba lagi atau cetak via browser.
            </template>
          </p>

          <div class="flex flex-col gap-2.5 pt-2">
            <button
              v-if="isIOSFlag"
              @click="openAppStore"
              class="w-full py-2.5 px-4 bg-orange-600 hover:bg-orange-700 active:scale-98 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Icon name="lucide:download" class="w-4 h-4" />
              <span>Buka Thermer di App Store</span>
            </button>

            <button
              v-else
              @click="retryStrukBluetooth"
              :disabled="isPrintingStruk"
              class="w-full py-2.5 px-4 bg-orange-600 hover:bg-orange-700 disabled:bg-orange-400 active:scale-98 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
            >
              <Icon :name="isPrintingStruk ? 'lucide:loader-2' : 'lucide:bluetooth'" :class="['w-4 h-4', { 'animate-spin': isPrintingStruk }]" />
              <span>{{ isPrintingStruk ? 'Mencetak...' : 'Coba Lagi (Bluetooth)' }}</span>
            </button>

            <button
              v-if="!isIOSFlag"
              @click="changePrinter()"
              :disabled="isPrintingStruk"
              class="w-full py-2.5 px-4 bg-white hover:bg-gray-50 active:scale-98 text-gray-800 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition border border-gray-300 cursor-pointer disabled:opacity-50"
            >
              <Icon name="lucide:refresh-ccw" class="w-4 h-4 text-gray-600" />
              <span>Ganti Printer</span>
            </button>

            <button
              @click="printFallbackBrowser"
              class="w-full py-2.5 px-4 bg-gray-100 hover:bg-gray-200 active:scale-98 text-gray-800 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition border border-gray-200 cursor-pointer"
            >
              <Icon name="lucide:file-text" class="w-4 h-4 text-gray-600" />
              <span>Cetak via Browser (PDF)</span>
            </button>

            <button
              @click="closeStrukFallback"
              class="w-full py-2 text-gray-400 hover:text-gray-600 text-xs font-semibold text-center transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import type { Ref } from "vue";
import { watch, computed, ref, onActivated, onDeactivated, onMounted, onUnmounted } from "vue";
import { useCartStore } from "../stores/cart";
import { useCurrency } from "../../composables/useCurrency";
import { useDataCacheStore } from "../stores/data-cache";
import { useAudioBeep } from "~/composables/useAudioBeep";
import { useReceiptPrinter } from "~/composables/useReceiptPrinter";
import { getJenisList, matchesCategory, matchesJenis, getCategoryIcon, getCategoryPalette, DEFAULT_QUICK_CATEGORIES, type CategoryPalette } from "../utils/categoryJenis";
import { onPriceInput, getSmartStep, formatStepRb } from "../utils/priceInput";
import { useSearchAutocomplete } from "../composables/useSearchAutocomplete";
import { usePosViewPreference } from "~/composables/usePosViewPreference";
import { useQuickFilterState } from "~/composables/useQuickFilterState";

definePageMeta({
  layout: "default",
});

const cartStore = useCartStore();
const dataCacheStore = useDataCacheStore();
const { formatCurrency, formatNumber, parseFromDisplay } = useCurrency();
const { playSuccessBeep, playErrorBeep } = useAudioBeep();

const isScannerOpen = ref(false);
const lastScannedName = ref("");

let barcodeBuffer = "";
let barcodeTimer: any = null;

function handleGlobalKeydown(e: KeyboardEvent) {
  const tag = (e.target as HTMLElement)?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (e.key === 'Enter') {
    if (barcodeBuffer.length >= 2) {
      handleCameraScan(barcodeBuffer);
    }
    barcodeBuffer = '';
    return;
  }

  if (e.key.length === 1) {
    barcodeBuffer += e.key;
    clearTimeout(barcodeTimer);
    barcodeTimer = setTimeout(() => {
      barcodeBuffer = '';
    }, 200);
  }
}

function handleCameraScan(scannedCode: string) {
  const code = scannedCode.trim().toLowerCase();
  if (!code) return;

  const allProds = dataCacheStore.products || [];
  const prod = allProds.find((p: any) =>
    (p.barcode && p.barcode.toLowerCase() === code) ||
    (p.model && p.model.toLowerCase() === code) ||
    (p.name && p.name.toLowerCase() === code)
  );

  if (prod) {
    if (prod.stock <= 0) {
      playErrorBeep();
      showToast(`Stok ${prod.name} habis!`);
      return;
    }
    const added = cartStore.addToCart(prod);
    if (added) {
      playSuccessBeep();
      lastScannedName.value = prod.name;
      showToast(`+1 ${prod.name} ditambahkan ke keranjang`);
    } else {
      playErrorBeep();
      showToast(`Stok maksimal ${prod.name} sudah tercapai!`);
    }
  } else {
    playErrorBeep();
    showToast(`Barcode "${scannedCode}" tidak ditemukan`);
  }
}

function handleScannerIncrementQty(cartItemId: any) {
  const item = cartStore.items.find(i => i.id === cartItemId || i.productId === cartItemId || (i as any).productId == cartItemId);
  if (item) {
    cartStore.updateQuantity(item.id, item.quantity + 1);
  }
}

function handleScannerDecrementQty(cartItemId: any) {
  const item = cartStore.items.find(i => i.id === cartItemId || i.productId === cartItemId || (i as any).productId == cartItemId);
  if (item) {
    cartStore.updateQuantity(item.id, item.quantity - 1);
  }
}

// Category & Brand & Jenis Selection State
// (dibagi antar tampilan POS lama & baru, tetap bertahan saat pindah)
const {
  category: selectedCategory,
  brand: selectedBrand,
  jenis: selectedJenis,
} = useQuickFilterState();

// Default sorting di POS New: Nama A-Z
const sortBy = ref("name-asc");

const onCategoryChange = (catName: string) => {
  if (catName) {
    sortBy.value = 'price-asc';
  } else {
    sortBy.value = 'name-asc';
  }
};

// Ketika filter (kategori/merek/jenis) aktif, otomatis default ke harga terendah (seperti di POS biasa)
watch(
  [selectedCategory, selectedBrand, selectedJenis],
  ([cat, brand, jenis], [oldCat, oldBrand, oldJenis]) => {
    const hasFilter = Boolean(cat || brand || jenis);
    const hadFilter = Boolean(oldCat || oldBrand || oldJenis);
    if (hasFilter && !hadFilter) {
      sortBy.value = 'price-asc';
    } else if (!hasFilter && hadFilter) {
      sortBy.value = 'name-asc';
    }
  }
);

// Products from cache store (filtered by isActive)
const products = computed(() => {
  return dataCacheStore.products.filter((p: any) => p.isActive !== false);
});
const loading = computed(() => dataCacheStore.loadingProducts);
const showDelayedLoading = ref(false);
const searchQuery = ref("");
const debouncedSearchQuery = ref("");
let searchDebounceTimer: any = null;

const {
  isDropdownOpen: isSearchDropdownOpen,
  highlightedIndex: searchHighlightedIndex,
  suggestions: searchSuggestions,
  searchWrapperRef,
  selectSuggestion: onSelectSearchSuggestion,
  handleKeydown: onSearchKeydown,
  openDropdown: openSearchDropdown,
  closeDropdown: closeSearchDropdown,
} = useSearchAutocomplete(searchQuery, products, {
  onSelect: (selectedText) => {
    if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
    debouncedSearchQuery.value = selectedText;
  },
});

watch(searchQuery, (newVal) => {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  if (!newVal || !newVal.trim()) {
    debouncedSearchQuery.value = "";
    return;
  }
  searchDebounceTimer = setTimeout(() => {
    debouncedSearchQuery.value = newVal;
  }, 150);
});

// Handler @input yang AMAN di PWA/ponsel: filter langsung dari nilai input
// (tanpa menunggu chain watch + setTimeout / v-model yang di sebagian
// keyboard ponsel telat, sehingga hasil terasa "harus Enter dulu").
const onSearchInput = (e: any) => {
  const val = e && typeof e === "object" && e.target ? e.target.value : e || "";
  const v = (val ?? "").trim();
  if (v) {
    if ((searchQuery.value || "") !== val) searchQuery.value = val;
    openSearchDropdown();
    debouncedSearchQuery.value = val;
  } else {
    debouncedSearchQuery.value = "";
    closeSearchDropdown();
  }
  if (searchDebounceTimer) {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = null;
  }
};

// Item terakhir yang ditambahkan ke keranjang (untuk tombol Pas & Teknisi di bar bawah)
const lastCartItem = computed(() =>
  cartStore.items.length > 0 ? cartStore.items[cartStore.items.length - 1] : null
);

// Tombol "Pas" di bar bawah: langsung pakai harga pas item terakhir
const pasLastItem = () => {
  const item = lastCartItem.value;
  if (!item) return;
  setPriceToFixed(item.id);
};

// Tombol "Teknisi" di bar bawah: langsung pakai harga teknisi item terakhir jika ada
const serviceLastItem = () => {
  const item = lastCartItem.value;
  if (!item || !item.servicePrice) return;
  setPriceToService(item.id);
};


const productListScrollRef = ref<HTMLElement | null>(null);
// Saat hasil pencarian berubah, balik daftar ke atas supaya produk hasil
// ketikan langsung terlihat (di mobile/PWA bagian bawah tertutup keyboard).
watch(debouncedSearchQuery, () => {
  if (productListScrollRef.value) productListScrollRef.value.scrollTop = 0;
});

// Best sellers data: { [productId]: totalQuantitySold }
const bestSellersMap = ref<Record<number, number>>({});
const loadingBestSellers = ref(false);

const fetchBestSellers = async () => {
  if (loadingBestSellers.value) return;
  loadingBestSellers.value = true;
  try {
    const data = await $fetch<Record<number, number>>('/api/products/best-sellers');
    bestSellersMap.value = data || {};
  } catch (err) {
    console.error('Error fetching best sellers:', err);
  } finally {
    loadingBestSellers.value = false;
  }
};

// Transaction Config
const transactionDateTime = ref("");
const isManualTime = ref(false);
const showCartDrawer = ref(false);

// Payment Config
const paidAmountInput = ref("");
const paidAmountValue = computed(() => parseFromDisplay(paidAmountInput.value));

const changeAmount = computed(() => {
  const paid = paidAmountValue.value;
  if (!paid) return -1;
  return paid - cartStore.totalRevenue;
});

const handlePaidAmountInput = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const value = parseFromDisplay(input.value);
  paidAmountInput.value = value > 0 ? formatNumber(value) : "";
};

// Payment Modal Config
const showPaymentModal = ref(false);

const openPaymentModal = () => {
  if (cartStore.items.length === 0) {
    return;
  }
  showCartDrawer.value = false; // Close drawer first
  paidAmountInput.value = "";
  showPaymentModal.value = true;
};

const closePaymentModal = () => {
  showPaymentModal.value = false;
};

const paymentSuggestions = computed(() => {
  const total = cartStore.totalRevenue;
  if (total <= 0) return [];

  const suggestions = new Set<number>();
  
  // 1. Uang Pas
  suggestions.add(total);

  // 2. Pembulatan Terdekat ke Rp 10.000
  const round10k = Math.ceil(total / 10000) * 10000;
  if (round10k > total) suggestions.add(round10k);

  // 3. Pembulatan Terdekat ke Rp 50.000
  const round50k = Math.ceil(total / 50000) * 50000;
  if (round50k > total) suggestions.add(round50k);

  // 4. Pembulatan Terdekat ke Rp 100.000
  const round100k = Math.ceil(total / 100000) * 100000;
  if (round100k > total) suggestions.add(round100k);

  // 5. Pecahan Lembar Uang Standar Besar
  const standardDenominations = [50000, 100000, 150000, 200000, 300000, 500000];
  for (const denom of standardDenominations) {
    if (denom > total) {
      suggestions.add(denom);
    }
  }

  // Convert to sorted array of objects
  return Array.from(suggestions)
    .sort((a, b) => a - b)
    .slice(0, 5) // Maksimal 5 saran agar tampilan rapi
    .map((val) => {
      let label = formatCurrency(val);
      if (val === total) {
        label = "Uang Pas";
      }
      return { value: val, label };
    });
});

const selectSuggestion = (val: number) => {
  paidAmountInput.value = formatNumber(val);
};

// Messages
const showSuccessMessage = ref(false);
const successMessage = ref("");

const getProductDisplayName = (product: any) => {
  if (!product) return '';
  let name = product.name || '';
  const brand = (product.brand || '').trim();
  if (brand && brand !== '-' && brand.toLowerCase() !== 'no brand') {
    if (!name.toLowerCase().includes(brand.toLowerCase())) {
      name += ` ${brand}`;
    }
  }
  // Model is intentionally omitted from the display name to be shown separately
  // otherName is intentionally omitted from the display name
  return name.trim();
};

const getProductSortName = (product: any) => {
  if (!product) return '';
  let name = getProductDisplayName(product);
  if (product.model && product.model.trim() !== '' && product.model !== '-' && product.model.toLowerCase() !== 'standar' && product.model.toLowerCase() !== 'standard') {
    name += ` ${product.model.trim()}`;
  }
  return name.trim();
};

// Computed
const filteredProducts = computed(() => {
  let result = products.value;

  if (selectedCategory.value) {
    result = result.filter((p: any) => matchesCategory(p, selectedCategory.value));
  }

  if (selectedBrand.value) {
    const brandLower = selectedBrand.value.trim().toLowerCase();
    result = result.filter((p: any) => {
      const b = (p.brand || '').trim().toLowerCase();
      return b === brandLower;
    });
  }

  if (selectedJenis.value) {
    result = result.filter((p: any) => matchesJenis(p, selectedCategory.value, selectedJenis.value));
  }

  if (debouncedSearchQuery.value.trim()) {
    const keywords = debouncedSearchQuery.value.toLowerCase().trim().split(/\s+/);
    result = result.filter((p: any) => {
      const searchStr = `${p.name || ''} ${p.brand || ''} ${p.model || ''} ${p.otherName || ''}`.toLowerCase();
      return keywords.every(k => searchStr.includes(k));
    });
  }
  
  return [...result].sort((a, b) => {
    const sortNameA = getProductSortName(a);
    const sortNameB = getProductSortName(b);

    if (sortBy.value === "best-seller") {
      const soldA = bestSellersMap.value[a.id] ?? 0;
      const soldB = bestSellersMap.value[b.id] ?? 0;
      if (soldB !== soldA) return soldB - soldA;
      // Secondary sort by composite name for equal sold counts
      return sortNameA.localeCompare(sortNameB, 'id', { sensitivity: 'base' });
    } else if (sortBy.value === "name-asc") {
      return sortNameA.localeCompare(sortNameB, 'id', { sensitivity: 'base' });
    } else if (sortBy.value === "name-desc") {
      return sortNameB.localeCompare(sortNameA, 'id', { sensitivity: 'base' });
    } else if (sortBy.value === "price-asc") {
      const priceDiff = (a.askingPrice || 0) - (b.askingPrice || 0);
      return priceDiff !== 0 ? priceDiff : sortNameA.localeCompare(sortNameB, 'id', { sensitivity: 'base' });
    } else if (sortBy.value === "price-desc") {
      const priceDiff = (b.askingPrice || 0) - (a.askingPrice || 0);
      return priceDiff !== 0 ? priceDiff : sortNameA.localeCompare(sortNameB, 'id', { sensitivity: 'base' });
    }
    return 0;
  });
});

// ═══ Group per kategori → merek ═══
// Saat "Semua": header kategori besar (urut sesuai tombol Quick Categories),
// di bawahnya header merek kecil berisi produk merek itu, sampai ganti kategori.
// Saat satu kategori dipilih: langsung header merek (kategori sudah pasti).
// Merek yang beda cuma kapital ("AQUA" vs "Aqua") dianggap sama.
type AcGroupRow =
  | { key: string; type: "catHeader"; category: string; count: number; palette: CategoryPalette }
  | {
      key: string;
      type: "header";
      brand: string;
      count: number;
      catLabel: string;
      palette: CategoryPalette;
      jenisCounts: { label: string; count: number }[];
    }
  | { key: string; type: "product"; product: any; displayName: string };

// Model yang layak ditampilkan (bukan kosong/'-'/standar)
const displayModelOf = (p: any) => {
  const m = (p.model || "").trim();
  return m &&
    m !== "-" &&
    !["standar", "standard"].includes(m.toLowerCase())
    ? m
    : "";
};

// Kategori pertama yang cocok dengan isi nama/brand/model produk
const categoryOfProduct = (p: any): string => {
  for (const cat of DEFAULT_QUICK_CATEGORIES) {
    if (matchesCategory(p, cat)) return cat;
  }
  return "Lainnya";
};

const brandHeaderKeyOf = (p: any) => {
  const b = (p.brand || "").trim();
  return !b || b === "-" || b.toLowerCase() === "no brand"
    ? "__tanpamerek"
    : b.toLowerCase();
};

const displayRows = computed<AcGroupRow[]>(() => {
  const rows: AcGroupRow[] = [];
  const isAllCats = !selectedCategory.value.trim();

  interface BrandSection {
    key: string;
    name: string;
    items: any[];
    nameCounts: Map<string, number>;
  }
  interface CatSection {
    category: string;
    count: number;
    brands: Map<string, BrandSection>;
    firstSeenCatName: string;
  }

  const sections: CatSection[] = [];
  const catIndex = new Map<string, CatSection>();
  const getCatSection = (category: string): CatSection => {
    let s = catIndex.get(category);
    if (!s) {
      s = { category, count: 0, brands: new Map(), firstSeenCatName: category };
      catIndex.set(category, s);
      sections.push(s);
    }
    return s;
  };

  for (const p of filteredProducts.value) {
    const catName = isAllCats ? categoryOfProduct(p) : "";
    const sec = getCatSection(catName);
    sec.count++;

    const rawBrand = (p.brand || "").trim();
    const fold = brandHeaderKeyOf(p);
    let bs = sec.brands.get(fold);
    if (!bs) {
      bs = {
        key: fold,
        name: fold === "__tanpamerek" ? "Tanpa Merek" : rawBrand,
        items: [],
        nameCounts: new Map(),
      };
      sec.brands.set(fold, bs);
    }
    bs.items.push(p);
    const n = (p.name || "").trim();
    bs.nameCounts.set(n, (bs.nameCounts.get(n) || 0) + 1);
  }

  // Urutan kategori: sesuai urutan tombol Quick Categories; "Lainnya" paling akhir
  const catOrder = (c: string) => {
    if (!c || c === "Lainnya") return DEFAULT_QUICK_CATEGORIES.length;
    const idx = DEFAULT_QUICK_CATEGORIES.findIndex(
      (x) => x.toLowerCase() === c.toLowerCase()
    );
    return idx === -1 ? DEFAULT_QUICK_CATEGORIES.length : idx;
  };
  sections.sort((a, b) => catOrder(a.category) - catOrder(b.category));

  for (const sec of sections) {
    if (isAllCats && sec.count > 0) {
      rows.push({
        key: `c-${sec.category}`,
        type: "catHeader",
        category: sec.category,
        count: sec.count,
        palette: getCategoryPalette(sec.category),
      });
    }

    const brandArr = Array.from(sec.brands.values());
    brandArr.sort((a, b) => {
      if (a.key === "__tanpamerek") return 1;
      if (b.key === "__tanpamerek") return -1;
      return a.name.localeCompare(b.name, "id", { sensitivity: "base" });
    });

    const secCat = isAllCats ? sec.category : selectedCategory.value;
    for (const bs of brandArr) {
      const jenisLabels = getJenisList(secCat);
      const jenisCounts = jenisLabels
        .map((label) => ({
          label,
          count: bs.items.filter((p) =>
            matchesJenis(p, secCat, label)
          ).length,
        }))
        .filter((jc) => jc.count > 0);
      rows.push({
        key: `${sec.category || "semua"}-h-${bs.key}`,
        type: "header",
        brand: bs.name,
        count: bs.items.length,
        // Saat Semua: tulis "Kategori · Merek" biar merek yang sama di
        // kategori berbeda jelas posisinya
        catLabel: isAllCats ? sec.category : "",
        palette: getCategoryPalette(secCat),
        jenisCounts,
      });

      for (const p of bs.items) {
        const n = (p.name || "").trim();
        const m = displayModelOf(p);
        const displayName =
          (bs.nameCounts.get(n) || 0) > 1 && m ? `${n} · ${m}` : n || p.name || "";
        rows.push({ key: `p-${p.id}`, type: "product", product: p, displayName });
      }
    }
  }
  return rows;
});

let timeInterval: any = null;

const updateTimeToNow = () => {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  transactionDateTime.value = now.toISOString().slice(0, 16);
};

const startLiveClock = () => {
  isManualTime.value = false;
  updateTimeToNow();
  if (timeInterval) clearInterval(timeInterval);
  timeInterval = setInterval(() => {
    if (!isManualTime.value) {
      updateTimeToNow();
    }
  }, 10000); 
};

const stopLiveClock = () => {
  isManualTime.value = true;
};

// Methods
let loadingTimer: any = null;
const fetchProducts = async (silent = false) => {
  if (!silent && !dataCacheStore.isProductsLoaded) {
    showDelayedLoading.value = false;
    if (loadingTimer) clearTimeout(loadingTimer);
    loadingTimer = setTimeout(() => {
      showDelayedLoading.value = true;
    }, 3000);
  }
  try {
    // Call cache store to fetch in background
    await dataCacheStore.fetchProducts(!silent);
  } catch (error) {
    console.error("Error loading products:", error);
    showToast("Yah, gagal muat produk nih");
  } finally {
    showDelayedLoading.value = false;
    if (loadingTimer) clearTimeout(loadingTimer);
  }
};



// (Removed server-side search fetch on searchQuery watch for client-side filtering)

const addProductToCart = (product: any, priceType: "umum" | "service" = "umum") => {
  if (product.stock > 0) {
    const price = priceType === "service" ? product.servicePrice : product.askingPrice;
    const added = cartStore.addToCart({ ...product, askingPrice: price }, priceType);
    if (!added) {
      showToast("Stok maksimal sudah tercapai!");
    }
  } else {
    showToast("Stok abis bos!");
  }
};

const handlePriceInput = (cartItemId: string, event: Event) => {
  // Kursor tetap di posisi digit yang diedit (tidak lompat ke akhir)
  onPriceInput(event, (value) => {
    cartStore.updateSoldPrice(cartItemId, value);
  });
};

const adjustPrice = (cartItemId: string, currentPrice: number, delta: number) => {
  const newPrice = Math.max(0, (currentPrice || 0) + delta);
  cartStore.updateSoldPrice(cartItemId, newPrice);
};

// Tombol -/+ harga unit smart: langkah menyesuaikan besaran harga
const stepRb = (price: number) => formatStepRb(getSmartStep(price));
const stepSentence = (price: number, aktivitas: string) =>
  `${aktivitas} Rp ${getSmartStep(price).toLocaleString("id-ID")}`;

// Tombol "Pas": langsung pakai harga pas produk
const setPriceToFixed = (cartItemId: string) => {
  const item = cartStore.items.find((i) => i.id === cartItemId);
  if (!item) return;
  const target = item.fixedPrice || item.askingPrice;
  if (target > 0) cartStore.updateSoldPrice(cartItemId, target);
};

// Tombol "Tek": langsung pakai harga teknisi produk
const setPriceToService = (cartItemId: string) => {
  const item = cartStore.items.find((i) => i.id === cartItemId);
  if (!item || !item.servicePrice) return;
  cartStore.updateSoldPrice(cartItemId, item.servicePrice);
};

const willPrintReceipt = ref(false);

const handleCheckout = async (shouldPrint = false) => {
  if (cartStore.isProcessing || isPrintingStruk.value) return;
  willPrintReceipt.value = shouldPrint;
  try {
    let finalDateStr = undefined;
    if (transactionDateTime.value) {
      const localDate = new Date(transactionDateTime.value);
      finalDateStr = localDate.toISOString();
    }

    const response = await cartStore.checkout(finalDateStr, paidAmountValue.value || null);
    paidAmountInput.value = "";
    closePaymentModal();
    showCartDrawer.value = false;
    startLiveClock();
    await fetchProducts();
    fetchBestSellers(); // Refresh best sellers after checkout

    if (shouldPrint && (response as any)?.transactionId) {
      showToast("✓ Transaksi berhasil, menghubungkan Bluetooth...");
      try {
        const trx = await $fetch<any>(`/api/transactions/${(response as any).transactionId}`);
        // Cetak Bluetooth langsung ke printer struk thermal (sama seperti Detail Transaksi)
        await printReceipt(trx, "bluetooth");
      } catch (err: any) {
        console.error("Gagal cetak bluetooth:", err);
      }
    } else {
      showToast("✓ Mantap, transaksi berhasil!");
    }
  } catch (error: any) {
    showToast("❌ Duh, " + (error.message || "transaksinya gagal nih"));
  } finally {
    willPrintReceipt.value = false;
  }
};

// ── Cetak struk setelah checkout (auto-detect: Thermer di iOS, Bluetooth di Chrome) ──
const {
  printReceipt,
  printViaRawBT,
  isPrinting: isPrintingStruk,
  isFallbackModalOpen,
  printError: strukPrintError,
  closeFallbackModal: closeStrukFallback,
  printFallbackBrowser,
  retryBluetooth: retryStrukBluetooth,
  changePrinter,
  openAppStore,
  hasBluetooth,
  isIOS: isIOSFlag,
} = useReceiptPrinter();
const showPrintOffer = ref(false);
const isFetchingTrx = ref(false);
const isTrxFetchFailed = ref(false);
const lastTransaction = ref<any>(null);
const lastCheckoutSummary = ref<{ totalAmount: number; paidAmount: number | null }>({
  totalAmount: 0,
  paidAmount: null,
});

const closePrintOffer = () => {
  showPrintOffer.value = false;
  lastTransaction.value = null;
};

const handleClearCart = () => {
  if (cartStore.items.length === 0) return;
  cartStore.clearCart();
  showToast("Keranjang berhasil dikosongkan");
};

const showToast = (message: string) => {
  successMessage.value = message;
  showSuccessMessage.value = true;
  setTimeout(() => {
    showSuccessMessage.value = false;
  }, 3000);
};

// Visual Viewport Handler to prevent keyboard pushing layout out of view on iOS/mobile
const keyboardHeight = ref(0);

const updateViewport = () => {
  if (typeof window !== 'undefined' && window.visualViewport) {
    const heightDiff = window.innerHeight - window.visualViewport.height;
    // Threshold of 30px to filter out minor address bar changes
    keyboardHeight.value = heightDiff > 30 ? Math.max(0, heightDiff) : 0;
  }
};

// Tinggi bar keranjang (beda di mobile & desktop), dipakai untuk posisi notifikasi
// dan jarak bawah daftar produk supaya tidak saling menutupi
const cartBarWrapper = ref<HTMLElement | null>(null);
const cartBarHeight = ref(100);
let cartBarObserver: ResizeObserver | null = null;

const observeCartBar = () => {
  if (!cartBarWrapper.value || typeof ResizeObserver === 'undefined') return;
  cartBarObserver = new ResizeObserver(() => {
    // offsetHeight 0 = halaman sedang disembunyikan (keep-alive)
    const height = cartBarWrapper.value?.offsetHeight;
    if (height) cartBarHeight.value = height;
  });
  cartBarObserver.observe(cartBarWrapper.value);
};

const handleWindowScroll = () => {
  if (typeof window !== 'undefined' && window.scrollY !== 0) {
    window.scrollTo(0, 0);
  }
};

let listenersActive = false;

const addViewportListeners = () => {
  if (typeof window === 'undefined' || listenersActive) return;
  window.addEventListener('scroll', handleWindowScroll);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateViewport);
    window.visualViewport.addEventListener('scroll', updateViewport);
    updateViewport();
  }
  listenersActive = true;
};

const removeViewportListeners = () => {
  if (typeof window === 'undefined' || !listenersActive) return;
  window.removeEventListener('scroll', handleWindowScroll);
  if (window.visualViewport) {
    window.visualViewport.removeEventListener('resize', updateViewport);
    window.visualViewport.removeEventListener('scroll', updateViewport);
  }
  listenersActive = false;
};

// POS View Preference State & Actions
const { setMode: setPosMode } = usePosViewPreference();

const switchToClassicPos = () => {
  setPosMode('classic');
  navigateTo('/');
};

// Lifecycle
onMounted(() => {
  setPosMode('new');
  startLiveClock();
  fetchProducts();
  fetchBestSellers();
  addViewportListeners();
  observeCartBar();
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', handleGlobalKeydown);
  }
});

onActivated(() => {
  setPosMode('new');
  fetchProducts();
  fetchBestSellers();
  addViewportListeners();
});

onDeactivated(() => {
  removeViewportListeners();
});

onUnmounted(() => {
  if (timeInterval) clearInterval(timeInterval);
  cartBarObserver?.disconnect();
  removeViewportListeners();
  if (typeof window !== 'undefined') {
    window.removeEventListener('keydown', handleGlobalKeydown);
  }
});
</script>

<style scoped>
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease, transform 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

/* Fix scroll di iPad/mobile */
.overscroll-contain {
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}

/* Hide scrollbar for categories */
.scrollbar-hide {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
.scrollbar-hide::-webkit-scrollbar {
  display: none;
}
</style>
