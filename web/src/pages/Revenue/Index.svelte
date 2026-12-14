<script>
  import { inertia } from '@inertiajs/svelte'
  import AppShell from '@/components/AppShell.svelte'
  import {
    compositionSliceAtAngle,
    compositionSlices,
    computeRevenueTotals,
    enrichRevenueRow,
    filterRevenueRows,
    formatRevenueBRL,
    formatRevenuePct,
    revenueCsv,
    revenueMonths,
    revenueYears,
    sortRevenueRows,
  } from '@/lib/revenueTable.js'

  export let months = []
  export let totals = {}
  export let site = {}
  export let companyName = 'Pix Eletro'

  let periodMode = 'active'
  let chartType = 'bar'
  let search = ''
  let sortKey = 'order'
  let sortDir = 'desc'
  let activeYear = 0
  let monthFilter = 'all'
  let selected = null
  let hoverChart = null
  let hoverSliceKey = null

  $: allRows = (Array.isArray(months) ? months : []).map(enrichRevenueRow)
  $: years = revenueYears(allRows)
  $: if (activeYear && !years.includes(activeYear)) activeYear = years[0] ?? 0
  $: monthOptions = revenueMonths(allRows, activeYear)
  $: if (monthFilter !== 'all' && !monthOptions.some((option) => option.month === monthFilter)) {
    monthFilter = 'all'
  }
  $: periodRows = filterRevenueRows(allRows, {
    year: activeYear,
    mode: periodMode,
    month: monthFilter,
  })
  $: visibleRows = sortRevenueRows(
    filterRevenueRows(periodRows, { query: search }),
    sortKey,
    sortDir,
  )
  $: summary = computeRevenueTotals(periodRows)
  $: slices = compositionSlices(summary)
  $: donutBackground = revenueDonut(summary.grossCents, slices)
  $: chartRows = sortRevenueRows(
    filterRevenueRows(allRows, { year: activeYear, mode: 'active' }),
    'order',
    'asc',
  )
  $: chartMax =
    chartRows.reduce(
      (max, row) => Math.max(max, row.grossCents, row.netCents, row.profitCents),
      0,
    ) || 1
  $: if (hoverChart != null && hoverChart >= chartRows.length) hoverChart = null
  $: hoveredChartRow = hoverChart == null ? null : (chartRows[hoverChart] ?? null)
  $: hoveredSlice = slices.find((slice) => slice.key === hoverSliceKey) ?? null

  const columns = [
    { key: 'order', label: 'Mês', align: 'left' },
    { key: 'sales', label: 'Vendas', align: 'right' },
    { key: 'grossCents', label: 'Bruto', align: 'right' },
    { key: 'feeCents', label: 'Taxas', align: 'right' },
    { key: 'netCents', label: 'Líquido', align: 'right' },
    { key: 'costCents', label: 'Custo', align: 'right' },
    { key: 'profitCents', label: 'Margem', align: 'right' },
  ]

  function revenueDonut(grossCents, parts) {
    if (!grossCents || grossCents <= 0) {
      return 'conic-gradient(rgb(var(--c-elevated)) 0 100%)'
    }
    const stops = []
    let acc = 0
    for (const slice of parts) {
      const start = acc
      acc = Math.min(100, acc + Math.max(0, slice.pct))
      stops.push(`${sliceColor(slice.key)} ${start.toFixed(2)}% ${acc.toFixed(2)}%`)
    }
    return `conic-gradient(${stops.join(', ')})`
  }

  function sliceColor(key) {
    if (key === 'profit') return 'rgb(var(--c-green))'
    if (key === 'cost') return 'rgb(var(--c-pending))'
    return 'rgb(var(--c-error))'
  }

  function barHeight(valueCents) {
    const ratio = Math.max(0, Number(valueCents) || 0) / chartMax
    return Math.max(2, Math.round(ratio * 100))
  }

  function linePoints(key) {
    const count = chartRows.length
    if (!count) return ''
    return chartRows
      .map((row, index) => {
        const x = count === 1 ? 50 : (index / (count - 1)) * 100
        const value = Math.max(0, Number(row[key]) || 0)
        const y = 37 - (value / chartMax) * 33
        return `${x.toFixed(2)},${y.toFixed(2)}`
      })
      .join(' ')
  }

  function lineX(index) {
    const count = chartRows.length
    return count < 2 ? 50 : (index / (count - 1)) * 100
  }

  /** Hover band around each point so the line chart has one target per month. */
  function lineBand(index) {
    const count = chartRows.length
    if (count < 2) return { x: 0, width: 100 }
    const step = 100 / (count - 1)
    const left = index === 0 ? 0 : step * (index - 0.5)
    const right = index === count - 1 ? 100 : step * (index + 0.5)
    return { x: left, width: right - left }
  }

  function tooltipLeft() {
    const count = chartRows.length
    if (!count || hoverChart == null) return 50
    const pct = ((hoverChart + 0.5) / count) * 100
    return Math.min(84, Math.max(16, pct))
  }

  function tooltipBottom() {
    if (!hoveredChartRow) return undefined
    return Math.min(62, barHeight(hoveredChartRow.grossCents))
  }

  function hoverDonut(event) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left - rect.width / 2
    const y = event.clientY - rect.top - rect.height / 2
    if (Math.hypot(x, y) < (rect.width / 2) * 0.62) {
      hoverSliceKey = null
      return
    }
    const angle = (Math.atan2(x, -y) * 180) / Math.PI
    hoverSliceKey = compositionSliceAtAngle(slices, angle)
  }

  function toggleSort(key) {
    if (sortKey === key) {
      sortDir = sortDir === 'asc' ? 'desc' : 'asc'
      return
    }
    sortKey = key
    sortDir = 'desc'
  }

  function sortIcon(key) {
    if (sortKey !== key) return 'unfold_more'
    return sortDir === 'asc' ? 'arrow_upward' : 'arrow_downward'
  }

  function exportCsv() {
    const blob = new Blob([`\uFEFF${revenueCsv(visibleRows)}`], {
      type: 'text/csv;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `faturamento-${monthFilter !== 'all' ? monthFilter : activeYear || 'todos'}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  function closeModal() {
    selected = null
  }
</script>

<AppShell {companyName} active="revenue">
  <header class="flex flex-col xl:flex-row xl:items-end xl:justify-between gap-4 mb-section-padding">
    <div>
      <div class="flex items-center gap-3 flex-wrap">
        <h1 class="font-headline-lg text-headline-lg-mobile text-primary">Faturamento</h1>
        <span class="ahq-badge bg-secondary/15 text-secondary">
          <span class="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse"></span>
          Atualizado
        </span>
      </div>
      <p class="text-on-surface-variant text-body-md mt-1">
        Receita mês a mês, sem vendas canceladas.
      </p>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      {#if years.length > 1}
        <div class="relative">
          <select
            bind:value={activeYear}
            aria-label="Filtrar por ano"
            class="ahq-select h-10 !w-auto min-w-[9.5rem] pr-9 text-sm font-medium cursor-pointer"
          >
            <option value={0}>Todos os anos</option>
            {#each years as year (year)}
              <option value={year}>Ano: {year}</option>
            {/each}
          </select>
          <span
            class="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
          >
            expand_more
          </span>
        </div>
      {/if}

      <div class="relative">
        <select
          bind:value={monthFilter}
          aria-label="Filtrar por mês"
          class="ahq-select h-10 !w-auto min-w-[10.5rem] pr-9 text-sm font-medium cursor-pointer"
        >
          <option value="all">Todos os meses</option>
          {#each monthOptions as option (option.month)}
            <option value={option.month}>{option.label}</option>
          {/each}
        </select>
        <span
          class="material-symbols-outlined text-[18px] text-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
        >
          expand_more
        </span>
      </div>

      <div class="inline-flex p-1 bg-surface-container-low border border-outline-variant rounded-xl">
        <button
          type="button"
          class="px-3 py-1.5 text-xs font-medium rounded-lg transition-colors {periodMode ===
          'active'
            ? 'bg-surface-container-high text-on-surface shadow-sm'
            : 'text-on-surface-variant hover:text-on-surface'}"
          on:click={() => (periodMode = 'active')}
        >
          Com vendas
        </button>
        <button
          type="button"
          class="px-3 py-1.5 text-xs font-medium rounded-lg transition-colors {periodMode ===
          'full'
            ? 'bg-surface-container-high text-on-surface shadow-sm'
            : 'text-on-surface-variant hover:text-on-surface'}"
          on:click={() => (periodMode = 'full')}
        >
          Ano completo
        </button>
      </div>

      <a href="/sales/new" use:inertia class="ahq-btn-dark h-10 text-sm">
        <span class="material-symbols-outlined text-[18px] mr-1.5">add</span>
        Nova venda
      </a>
      <button type="button" class="ahq-btn-ghost h-10 text-sm" on:click={exportCsv}>
        <span class="material-symbols-outlined text-[18px] mr-1.5">download</span>
        CSV
      </button>
    </div>
  </header>

  <section class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-stack-gap mb-section-padding">
    <div class="ahq-card rounded-2xl p-5 group">
      <div class="flex items-center justify-between mb-3">
        <span class="text-sm font-medium text-on-surface-variant">Vendas</span>
        <div
          class="w-8 h-8 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface-variant group-hover:scale-105 transition-transform"
        >
          <span class="material-symbols-outlined text-[18px]">sell</span>
        </div>
      </div>
      <div class="flex items-baseline justify-between gap-2">
        <div class="text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap text-primary">
          {summary.sales}
        </div>
        <span
          class="text-[11px] font-medium text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap"
        >
          Ticket: {formatRevenueBRL(summary.ticketCents)}
        </span>
      </div>
      <div class="mt-3 flex items-center gap-1.5 text-xs text-on-surface-variant">
        <span class="material-symbols-outlined text-[14px]">tag</span>
        <span>registradas no período</span>
      </div>
    </div>

    <div class="ahq-card rounded-2xl p-5 group">
      <div class="flex items-center justify-between mb-3">
        <span class="text-sm font-medium text-on-surface-variant">Faturamento</span>
        <div
          class="w-8 h-8 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface group-hover:scale-105 transition-transform"
        >
          <span class="material-symbols-outlined text-[18px]">trending_up</span>
        </div>
      </div>
      <div class="flex items-baseline justify-between gap-2">
        <div class="text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap text-primary">
          {formatRevenueBRL(summary.grossCents)}
        </div>
      </div>
      <div class="mt-3 flex items-center gap-1.5 text-xs text-on-surface-variant">
        <span class="material-symbols-outlined text-[14px]">bar_chart</span>
        <span>bruto acumulado</span>
      </div>
    </div>

    <div class="ahq-card rounded-2xl p-5 group">
      <div class="flex items-center justify-between mb-3">
        <span class="text-sm font-medium text-on-surface-variant">Líquido</span>
        <div
          class="w-8 h-8 rounded-xl bg-surface-container-high flex items-center justify-center text-on-surface-variant group-hover:scale-105 transition-transform"
        >
          <span class="material-symbols-outlined text-[18px]">account_balance_wallet</span>
        </div>
      </div>
      <div class="flex items-baseline justify-between gap-2">
        <div class="text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap text-primary">
          {formatRevenueBRL(summary.netCents)}
        </div>
        <span
          class="text-[11px] font-medium text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap"
        >
          −{formatRevenuePct(summary.feePct)} taxas
        </span>
      </div>
      <div class="mt-3 flex items-center gap-1.5 text-xs text-on-surface-variant">
        <span class="material-symbols-outlined text-[14px]">credit_card</span>
        <span>depois de taxas e frete</span>
      </div>
    </div>

    <div class="relative overflow-hidden ahq-card rounded-2xl p-5 border-secondary/40 bg-secondary/[0.04] group">
      <div class="flex items-center justify-between mb-3">
        <span class="text-sm font-medium text-on-surface">Margem</span>
        <div
          class="w-8 h-8 rounded-xl bg-secondary/10 flex items-center justify-center text-secondary group-hover:scale-105 transition-transform"
        >
          <span class="material-symbols-outlined text-[18px]">payments</span>
        </div>
      </div>
      <div class="flex items-baseline justify-between gap-2">
        <div class="text-2xl font-semibold tracking-tight tabular-nums whitespace-nowrap text-secondary">
          {formatRevenueBRL(summary.profitCents)}
        </div>
        <span class="ahq-badge bg-secondary/15 text-secondary tabular-nums">
          {formatRevenuePct(summary.marginPct)}
        </span>
      </div>
      <div class="mt-3 flex items-center gap-1.5 text-xs text-secondary font-medium">
        <span class="material-symbols-outlined text-[14px]">auto_awesome</span>
        <span>líquido − custo</span>
      </div>
    </div>
  </section>

  <section class="grid grid-cols-1 lg:grid-cols-3 gap-stack-gap mb-section-padding">
    <div class="lg:col-span-2 ahq-card rounded-2xl p-5 sm:p-6">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 class="text-base font-semibold text-primary">Evolução de receita</h2>
          <p class="text-xs text-on-surface-variant mt-0.5">
            Comparativo entre bruto, líquido e margem
          </p>
        </div>
        <div class="inline-flex p-0.5 bg-surface-container-low border border-outline-variant rounded-lg">
          <button
            type="button"
            class="px-2.5 py-1 text-xs font-medium rounded-md transition-colors {chartType ===
            'bar'
              ? 'bg-surface-container-high text-on-surface shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'}"
            on:click={() => (chartType = 'bar')}
          >
            Barras
          </button>
          <button
            type="button"
            class="px-2.5 py-1 text-xs font-medium rounded-md transition-colors {chartType ===
            'line'
              ? 'bg-surface-container-high text-on-surface shadow-sm'
              : 'text-on-surface-variant hover:text-on-surface'}"
            on:click={() => (chartType = 'line')}
          >
            Linhas
          </button>
        </div>
      </div>

      {#if chartRows.length === 0}
        <div class="h-56 flex flex-col items-center justify-center text-on-surface-variant gap-2">
          <span class="material-symbols-outlined text-3xl">insights</span>
          <p class="text-sm">Sem dados no período.</p>
        </div>
      {:else}
        <div class="relative">
          {#if chartType === 'bar'}
            <div class="h-56 sm:h-64 flex items-end justify-between gap-2 border-b border-outline-variant pb-2">
              {#each chartRows as row, index (row.month)}
                <div
                  class="flex-1 h-full flex items-end justify-center gap-[3px] rounded-t-lg transition-colors {hoverChart ===
                  index
                    ? 'bg-on-surface/[0.04]'
                    : ''}"
                  on:pointerenter={() => (hoverChart = index)}
                  on:pointerleave={() => (hoverChart = null)}
                >
                  <div
                    class="w-2 sm:w-2.5 rounded-t bg-on-surface/25 transition-all"
                    style={`height:${barHeight(row.grossCents)}%`}
                  ></div>
                  <div
                    class="w-2 sm:w-2.5 rounded-t bg-on-surface/60 transition-all"
                    style={`height:${barHeight(row.netCents)}%`}
                  ></div>
                  <div
                    class="w-2 sm:w-2.5 rounded-t bg-secondary transition-all"
                    style={`height:${barHeight(row.profitCents)}%`}
                  ></div>
                </div>
              {/each}
            </div>
          {:else}
            <svg
              viewBox="0 0 100 40"
              preserveAspectRatio="none"
              class="h-56 sm:h-64 w-full"
              role="img"
              aria-label="Evolução de receita por mês"
            >
              {#each [8, 16, 24, 32] as y}
                <line
                  x1="0"
                  x2="100"
                  y1={y}
                  y2={y}
                  class="stroke-outline-variant"
                  stroke-width="1"
                  vector-effect="non-scaling-stroke"
                  stroke-dasharray="2 3"
                />
              {/each}
              <polyline
                points={linePoints('grossCents')}
                fill="none"
                class="stroke-on-surface/40"
                stroke-width="2"
                vector-effect="non-scaling-stroke"
                stroke-linejoin="round"
              />
              <polyline
                points={linePoints('netCents')}
                fill="none"
                class="stroke-outline"
                stroke-width="2"
                vector-effect="non-scaling-stroke"
                stroke-linejoin="round"
              />
              <polyline
                points={linePoints('profitCents')}
                fill="none"
                class="stroke-secondary"
                stroke-width="2.5"
                vector-effect="non-scaling-stroke"
                stroke-linejoin="round"
              />
              {#if hoverChart != null}
                <line
                  x1={lineX(hoverChart)}
                  x2={lineX(hoverChart)}
                  y1="0"
                  y2="40"
                  class="stroke-outline"
                  stroke-width="1"
                  vector-effect="non-scaling-stroke"
                  stroke-dasharray="2 2"
                />
              {/if}
              {#each chartRows as row, index (row.month)}
                {@const band = lineBand(index)}
                <rect
                  x={band.x}
                  y="0"
                  width={band.width}
                  height="40"
                  fill="transparent"
                  on:pointerenter={() => (hoverChart = index)}
                  on:pointerleave={() => (hoverChart = null)}
                />
              {/each}
            </svg>
          {/if}

          {#if hoveredChartRow}
            <div
              class="pointer-events-none absolute z-10 w-max -translate-x-1/2 rounded-xl border border-outline-variant bg-surface-container-lowest/95 px-3 py-2 shadow-float"
              style={`left:${tooltipLeft()}%; ${
                chartType === 'bar'
                  ? `bottom:calc(${tooltipBottom()}% + 10px)`
                  : 'top:0'
              }`}
            >
              <p class="text-xs font-semibold text-primary whitespace-nowrap">
                {hoveredChartRow.label}
              </p>
              <p class="text-[10px] text-on-surface-variant whitespace-nowrap">
                {hoveredChartRow.sales}
                {hoveredChartRow.sales === 1 ? 'venda' : 'vendas'}
              </p>
              <div class="mt-1.5 space-y-1 text-[11px] whitespace-nowrap">
                <div class="flex items-center justify-between gap-4">
                  <span class="flex items-center gap-1.5 text-on-surface-variant">
                    <span class="w-2 h-2 rounded-full bg-on-surface/30"></span>
                    Bruto
                  </span>
                  <span class="font-medium text-on-surface tabular-nums">
                    {formatRevenueBRL(hoveredChartRow.grossCents)}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <span class="flex items-center gap-1.5 text-on-surface-variant">
                    <span class="w-2 h-2 rounded-full bg-on-surface/60"></span>
                    Líquido
                  </span>
                  <span class="font-medium text-on-surface tabular-nums">
                    {formatRevenueBRL(hoveredChartRow.netCents)}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-4">
                  <span class="flex items-center gap-1.5 text-on-surface-variant">
                    <span class="w-2 h-2 rounded-full bg-secondary"></span>
                    Margem
                  </span>
                  <span class="font-medium text-secondary tabular-nums">
                    {formatRevenueBRL(hoveredChartRow.profitCents)}
                  </span>
                </div>
              </div>
            </div>
          {/if}
        </div>

        <div class="mt-2 flex items-center justify-between gap-1">
          {#each chartRows as row (row.month)}
            <span class="flex-1 text-center text-[10px] text-on-surface-variant truncate">
              {row.label.split('/')[0]}
            </span>
          {/each}
        </div>

        <div class="mt-4 pt-3 border-t border-outline-variant flex flex-wrap items-center gap-4 text-xs">
          <span class="flex items-center gap-1.5 text-on-surface-variant">
            <span class="w-2.5 h-2.5 rounded-full bg-on-surface/30"></span>
            Bruto
          </span>
          <span class="flex items-center gap-1.5 text-on-surface-variant">
            <span class="w-2.5 h-2.5 rounded-full bg-on-surface/60"></span>
            Líquido
          </span>
          <span class="flex items-center gap-1.5 text-on-surface-variant">
            <span class="w-2.5 h-2.5 rounded-full bg-secondary"></span>
            Margem
          </span>
        </div>
      {/if}
    </div>

    <div class="ahq-card rounded-2xl p-5 sm:p-6 flex flex-col">
      <div>
        <h2 class="text-base font-semibold text-primary">Composição do faturamento</h2>
        <p class="text-xs text-on-surface-variant mt-0.5">
          Distribuição percentual do bruto acumulado
        </p>
      </div>

      <div
        class="relative w-40 h-40 my-5 mx-auto rounded-full"
        style={`background:${donutBackground}`}
        role="img"
        aria-label="Composição do faturamento"
        on:pointermove={hoverDonut}
        on:pointerleave={() => (hoverSliceKey = null)}
      >
        <div
          class="absolute inset-4 rounded-full bg-surface-container-lowest flex flex-col items-center justify-center px-2 text-center"
        >
          {#if hoveredSlice}
            <span class="text-[10px] uppercase tracking-wider text-on-surface-variant max-w-full truncate">
              {hoveredSlice.label}
            </span>
            <span class="text-sm font-semibold text-on-surface tabular-nums">
              {formatRevenueBRL(hoveredSlice.cents)}
            </span>
            <span class="text-[11px] font-medium text-secondary tabular-nums">
              {formatRevenuePct(hoveredSlice.pct)}
            </span>
          {:else}
            <span class="text-[10px] uppercase tracking-wider text-on-surface-variant">Margem</span>
            <span class="text-xl font-semibold text-secondary tabular-nums">
              {formatRevenuePct(summary.marginPct)}
            </span>
          {/if}
        </div>
      </div>

      <div class="space-y-2.5 pt-3 border-t border-outline-variant text-xs">
        {#each slices as slice (slice.key)}
          <div
            class="-mx-2 px-2 py-0.5 rounded-lg transition-colors {hoverSliceKey === slice.key
              ? 'bg-surface-container-high/60'
              : ''}"
            on:pointerenter={() => (hoverSliceKey = slice.key)}
            on:pointerleave={() => (hoverSliceKey = null)}
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span
                  class="w-2.5 h-2.5 rounded-full shrink-0"
                  style={`background:${sliceColor(slice.key)}`}
                ></span>
                <span class="text-on-surface-variant font-medium truncate">{slice.label}</span>
              </div>
              <div class="flex items-center gap-2 tabular-nums shrink-0">
                <span class="font-semibold text-on-surface">{formatRevenueBRL(slice.cents)}</span>
                <span class="text-on-surface-variant w-12 text-right">
                  {formatRevenuePct(slice.pct)}
                </span>
              </div>
            </div>
          </div>
        {/each}
      </div>
    </div>
  </section>

  {#if allRows.length === 0}
    <div class="ahq-card rounded-2xl p-10 text-center border-dashed">
      <span class="material-symbols-outlined text-4xl text-on-surface-variant mb-3">trending_up</span>
      <p class="text-on-surface-variant mb-4">Nenhuma venda registrada ainda.</p>
      <a href="/sales/new" use:inertia class="ahq-btn-primary">Registrar primeira venda</a>
    </div>
  {:else}
    <section class="ahq-card rounded-2xl overflow-hidden">
      <div
        class="p-5 sm:px-6 border-b border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div>
          <h2 class="text-base font-semibold text-primary">Detalhamento mensal</h2>
          <p class="text-xs text-on-surface-variant mt-0.5">
            Clique em um mês para ver o resumo do período
          </p>
        </div>
        <div class="relative w-full sm:w-64">
          <span
            class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px] pointer-events-none"
          >
            search
          </span>
          <input
            type="search"
            class="ahq-input h-10 pl-10 text-sm"
            placeholder="Filtrar mês (ex: dez, nov)…"
            aria-label="Filtrar mês"
            bind:value={search}
          />
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr
              class="border-b border-outline-variant bg-surface-container-low text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant select-none"
            >
              {#each columns as col (col.key)}
                <th
                  class="px-4 py-3 {col.key === 'order'
                    ? 'px-6'
                    : ''} {col.align === 'right' ? 'text-right' : 'text-left'}"
                >
                  <button
                    type="button"
                    class="inline-flex items-center gap-1.5 uppercase tracking-wider hover:text-on-surface transition-colors {col.align ===
                    'right'
                      ? 'justify-end w-full'
                      : ''}"
                    on:click={() => toggleSort(col.key)}
                  >
                    {col.label}
                    <span class="material-symbols-outlined text-[13px] opacity-60">
                      {sortIcon(col.key)}
                    </span>
                  </button>
                </th>
              {/each}
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant text-sm">
            {#if visibleRows.length === 0}
              <tr>
                <td colspan="7" class="py-10 text-center text-on-surface-variant text-sm">
                  Nenhum mês encontrado para "{search}".
                </td>
              </tr>
            {:else}
              {#each visibleRows as row (row.month)}
                <tr
                  role="button"
                  tabindex="0"
                  on:click={() => (selected = row)}
                  on:keydown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') selected = row
                  }}
                  class="group cursor-pointer hover:bg-surface-container-low/80 transition-colors {row.sales ===
                  0
                    ? 'opacity-50'
                    : ''}"
                >
                  <td class="px-6 py-3.5 font-medium text-on-surface whitespace-nowrap">
                    <div class="flex items-center gap-2.5">
                      <span
                        class="w-2 h-2 rounded-full {row.sales === 0 ? 'bg-outline' : 'bg-secondary'}"
                      ></span>
                      <span>{row.label}</span>
                      <span
                        class="material-symbols-outlined text-[14px] text-on-surface-variant opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        chevron_right
                      </span>
                    </div>
                  </td>
                  <td class="px-4 py-3.5 text-right tabular-nums text-on-surface-variant">
                    {row.sales}
                  </td>
                  <td class="px-4 py-3.5 text-right tabular-nums text-on-surface whitespace-nowrap">
                    {formatRevenueBRL(row.grossCents)}
                  </td>
                  <td class="px-4 py-3.5 text-right tabular-nums text-on-surface-variant whitespace-nowrap">
                    {formatRevenueBRL(row.feeCents)}
                  </td>
                  <td class="px-4 py-3.5 text-right tabular-nums text-on-surface whitespace-nowrap">
                    {formatRevenueBRL(row.netCents)}
                  </td>
                  <td class="px-4 py-3.5 text-right tabular-nums text-on-surface-variant whitespace-nowrap">
                    {formatRevenueBRL(row.costCents)}
                  </td>
                  <td class="px-4 py-3.5 text-right tabular-nums whitespace-nowrap">
                    <div class="inline-flex items-center justify-end gap-2">
                      <span class="font-semibold text-secondary">
                        {formatRevenueBRL(row.profitCents)}
                      </span>
                      {#if row.sales > 0}
                        <span class="ahq-badge bg-secondary/15 text-secondary tabular-nums">
                          {formatRevenuePct(row.marginPct)}
                        </span>
                      {/if}
                    </div>
                  </td>
                </tr>
              {/each}
            {/if}
          </tbody>
          <tfoot class="border-t-2 border-outline-variant bg-surface-container-low font-semibold text-sm">
            <tr>
              <td class="px-6 py-3.5 text-on-surface">Total</td>
              <td class="px-4 py-3.5 text-right tabular-nums text-on-surface">{summary.sales}</td>
              <td class="px-4 py-3.5 text-right tabular-nums text-on-surface whitespace-nowrap">
                {formatRevenueBRL(summary.grossCents)}
              </td>
              <td class="px-4 py-3.5 text-right tabular-nums text-on-surface-variant whitespace-nowrap">
                {formatRevenueBRL(summary.feeCents)}
              </td>
              <td class="px-4 py-3.5 text-right tabular-nums text-on-surface whitespace-nowrap">
                {formatRevenueBRL(summary.netCents)}
              </td>
              <td class="px-4 py-3.5 text-right tabular-nums text-on-surface-variant whitespace-nowrap">
                {formatRevenueBRL(summary.costCents)}
              </td>
              <td class="px-4 py-3.5 text-right tabular-nums text-secondary whitespace-nowrap">
                {formatRevenueBRL(summary.profitCents)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  {/if}

  {#if selected}
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        class="absolute inset-0 bg-black/60 backdrop-blur-sm"
        aria-label="Fechar resumo do mês"
        on:click={closeModal}
      ></button>
      <div
        class="relative bg-surface-container-lowest border border-outline-variant rounded-2xl max-w-md w-full p-6 shadow-float"
        role="dialog"
        aria-modal="true"
        aria-label={`Resumo de ${selected.label}`}
      >
        <div class="flex items-center justify-between pb-4 border-b border-outline-variant">
          <div class="flex items-center gap-2.5">
            <div
              class="w-9 h-9 rounded-xl bg-secondary/10 flex items-center justify-center text-secondary"
            >
              <span class="material-symbols-outlined text-[18px]">calendar_month</span>
            </div>
            <div>
              <h3 class="text-base font-semibold text-primary">{selected.label}</h3>
              <p class="text-xs text-on-surface-variant">Resumo financeiro do período</p>
            </div>
          </div>
          <button
            type="button"
            class="w-8 h-8 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            aria-label="Fechar"
            on:click={closeModal}
          >
            <span class="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div class="py-5 space-y-3 text-sm">
          <div class="flex items-center justify-between">
            <span class="text-on-surface-variant">Vendas</span>
            <span class="font-semibold text-on-surface tabular-nums">{selected.sales}</span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-on-surface-variant">Ticket médio</span>
            <span class="font-semibold text-on-surface tabular-nums">
              {formatRevenueBRL(selected.ticketCents)}
            </span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-on-surface-variant">Bruto</span>
            <span class="font-semibold text-on-surface tabular-nums">
              {formatRevenueBRL(selected.grossCents)}
            </span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-on-surface-variant">Taxas e frete</span>
            <span class="font-semibold text-on-surface tabular-nums">
              {formatRevenueBRL(selected.feeCents)}
            </span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-on-surface-variant">Líquido</span>
            <span class="font-semibold text-on-surface tabular-nums">
              {formatRevenueBRL(selected.netCents)}
            </span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-on-surface-variant">Custo</span>
            <span class="font-semibold text-on-surface tabular-nums">
              {formatRevenueBRL(selected.costCents)}
            </span>
          </div>
          <div class="pt-3 border-t border-outline-variant flex items-center justify-between">
            <span class="font-medium text-on-surface">Margem</span>
            <span class="flex items-center gap-2 tabular-nums">
              <span class="font-semibold text-secondary">
                {formatRevenueBRL(selected.profitCents)}
              </span>
              <span class="ahq-badge bg-secondary/15 text-secondary">
                {formatRevenuePct(selected.marginPct)}
              </span>
            </span>
          </div>
        </div>

        <div class="pt-3 border-t border-outline-variant flex justify-end">
          <button type="button" class="ahq-btn-dark h-9 text-xs px-4" on:click={closeModal}>
            Fechar
          </button>
        </div>
      </div>
    </div>
  {/if}
</AppShell>
