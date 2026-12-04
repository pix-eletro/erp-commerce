<script>
  import { inertia, router } from '@inertiajs/svelte'
  import AppShell from '@/components/AppShell.svelte'
  import { askConfirm } from '@/lib/confirmDialog.js'
  import {
    filterSales,
    formatSaleDate,
    loadSaleSorts,
    saleChannelOptions,
    salePaymentOptions,
    saveSaleSorts,
    sortSales,
    stackSaleSort,
  } from '@/lib/salesTable.js'

  export let sales = []
  export let errors = {}
  export let site = {}
  export let companyName = 'Pix Eletro'

  /** @type {{ key: string, dir: 'asc'|'desc' }[]} */
  let sorts = loadSaleSorts()
  let search = ''
  let channelFilter = ''
  let paymentFilter = ''

  $: saveSaleSorts(sorts)
  $: rows = Array.isArray(sales) ? sales : []
  $: channelOptions = saleChannelOptions(rows)
  $: paymentOptions = salePaymentOptions(rows)
  $: filtered = filterSales(rows, { query: search, channel: channelFilter, payment: paymentFilter })
  $: visible = sortSales(filtered, sorts)
  $: multiSort = sorts.length > 1
  $: hasFilters = search.trim() !== '' || channelFilter !== '' || paymentFilter !== ''
  /** @type {Record<string, number>} */
  $: sortRankByKey = Object.fromEntries(sorts.map((s, i) => [s.key, i + 1]))
  /** @type {Record<string, 'asc'|'desc'>} */
  $: sortDirByKey = Object.fromEntries(sorts.map((s) => [s.key, s.dir]))

  const saleColumns = [
    { key: 'soldAt', label: 'Data', thClass: 'px-2 py-1 w-24', btnClass: 'items-center' },
    { key: 'item', label: 'Item', thClass: 'px-2 py-1 min-w-[220px]', btnClass: 'items-center' },
    { key: 'client', label: 'Cliente', thClass: 'px-2 py-1 w-44', btnClass: 'items-center' },
    { key: 'channel', label: 'Canal', thClass: 'px-2 py-1 w-24', btnClass: 'items-center' },
    {
      key: 'gross',
      label: 'Bruto',
      thClass: 'px-2 py-1 w-24',
      btnClass: 'items-center justify-end',
    },
    {
      key: 'fee',
      label: 'Taxa',
      thClass: 'px-2 py-1 w-20',
      btnClass: 'items-center justify-end',
    },
    {
      key: 'net',
      label: 'Líquido',
      thClass: 'px-2 py-1 w-24',
      btnClass: 'items-center justify-end',
    },
    {
      key: 'payment',
      label: 'Pagamento',
      thClass: 'px-2 py-1 w-28',
      btnClass: 'items-center',
    },
  ]

  function toggleSort(key) {
    sorts = stackSaleSort(sorts, key)
  }

  function clearSorts() {
    sorts = [{ key: 'soldAt', dir: 'desc' }]
  }

  function clearFilters() {
    search = ''
    channelFilter = ''
    paymentFilter = ''
  }

  /** Template reads sortDirByKey[key] so Svelte invalidates the icon. */
  function iconForDir(dir) {
    if (dir === 'asc') return 'arrow_upward'
    if (dir === 'desc') return 'arrow_downward'
    return 'unfold_more'
  }

  async function cancelSale(id) {
    const ok = await askConfirm({
      title: 'Cancelar venda',
      message: 'Cancelar esta venda pendente?',
      detail: 'Todos os itens da composição voltam ao estoque.',
      confirmLabel: 'Cancelar venda',
      tone: 'warning',
      icon: 'cancel',
    })
    if (!ok) return
    router.post(`/sales/${id}/cancel`)
  }

  function paymentBadge(label, canCancel) {
    if (canCancel) return 'ahq-badge-pending'
    const l = (label || '').toLowerCase()
    if (l.includes('receb') || l.includes('pago')) return 'ahq-badge-live'
    if (l.includes('cancel')) return 'ahq-badge-error'
    return 'ahq-badge-sold'
  }
</script>

<AppShell {companyName} active="sales">
  <div class="flex items-start justify-between gap-3 mb-section-padding flex-wrap">
    <div>
      <h1 class="font-headline-lg text-headline-lg-mobile text-primary">Vendas</h1>
      <p class="text-on-surface-variant text-body-md mt-1">Canais direto e marketplace.</p>
    </div>
    <a href="/sales/new" use:inertia class="ahq-btn-primary h-10 px-4 text-sm shrink-0">
      <span class="material-symbols-outlined text-[18px] mr-1">add</span>
      Nova
    </a>
  </div>

  {#if errors.form}
    <p class="mb-4 text-error text-sm ahq-card p-3 bg-error-container/30">{errors.form}</p>
  {/if}

  {#if rows.length === 0}
    <div class="ahq-card p-10 text-center border-dashed">
      <span class="material-symbols-outlined text-4xl text-on-surface-variant mb-3">sell</span>
      <p class="text-on-surface-variant mb-4">Nenhuma venda registrada.</p>
      <a href="/sales/new" use:inertia class="ahq-btn-primary">Registrar primeira venda</a>
    </div>
  {:else}
    <form
      on:submit|preventDefault
      class="flex flex-wrap items-center gap-2 mb-3"
      role="search"
      aria-label="Buscar vendas"
    >
      <div class="relative flex-1 min-w-[220px]">
        <span
          class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]"
        >
          search
        </span>
        <input
          type="search"
          class="ahq-input h-10 pl-10 w-full"
          placeholder="Buscar item, cliente, canal, valor…"
          bind:value={search}
          aria-label="Buscar vendas"
        />
      </div>
      {#if hasFilters}
        <button type="button" class="ahq-btn-ghost h-10 px-3 text-sm" on:click={clearFilters}>
          Limpar filtros
        </button>
      {/if}
    </form>

    <div class="flex flex-wrap items-center gap-2 mb-4">
      <button
        type="button"
        class="px-3 py-1.5 rounded-full border text-sm {channelFilter === ''
          ? 'bg-secondary text-on-secondary border-transparent font-semibold'
          : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'}"
        on:click={() => (channelFilter = '')}
      >
        Todos os canais
      </button>
      {#each channelOptions as opt (opt.value)}
        <button
          type="button"
          class="px-3 py-1.5 rounded-full border text-sm {channelFilter === opt.value
            ? 'bg-secondary text-on-secondary border-transparent font-semibold'
            : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'}"
          on:click={() => (channelFilter = channelFilter === opt.value ? '' : opt.value)}
        >
          {opt.label}
        </button>
      {/each}
      <span class="w-px h-6 bg-outline-variant mx-1" aria-hidden="true"></span>
      <button
        type="button"
        class="px-3 py-1.5 rounded-full border text-sm {paymentFilter === ''
          ? 'bg-secondary text-on-secondary border-transparent font-semibold'
          : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'}"
        on:click={() => (paymentFilter = '')}
      >
        Todo pagamento
      </button>
      {#each paymentOptions as opt (opt.value)}
        <button
          type="button"
          class="px-3 py-1.5 rounded-full border text-sm {paymentFilter === opt.value
            ? 'bg-secondary text-on-secondary border-transparent font-semibold'
            : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'}"
          on:click={() => (paymentFilter = paymentFilter === opt.value ? '' : opt.value)}
        >
          {opt.label}
        </button>
      {/each}
      <p class="text-sm text-on-surface-variant ml-auto">
        {visible.length}
        de {rows.length}
        {rows.length === 1 ? 'venda' : 'vendas'}
      </p>
      {#if multiSort}
        <button
          type="button"
          class="ahq-btn-ghost h-8 px-3 text-sm"
          title="Voltar à ordem por data"
          on:click={clearSorts}
        >
          Limpar ordem ({sorts.length})
        </button>
      {/if}
    </div>

    {#if visible.length === 0}
      <div class="ahq-card p-10 text-center text-on-surface-variant border-dashed">
        Nenhuma venda com esses filtros.
      </div>
    {:else}
      <div class="ahq-card overflow-x-auto">
        <table class="w-full text-sm text-left min-w-[880px]">
          <thead>
            <tr class="bg-surface-container-low text-on-surface-variant border-b border-outline-variant">
              {#each saleColumns as col (col.key)}
                <th class={col.thClass}>
                  <button
                    type="button"
                    class="w-full px-2 py-1.5 flex {col.btnClass} gap-0.5 font-medium text-[11px] uppercase hover:text-primary"
                    on:click={() => toggleSort(col.key)}
                  >
                    {col.label}
                    {#if multiSort && sortRankByKey[col.key]}
                      <span class="text-[10px] font-bold text-secondary">{sortRankByKey[col.key]}</span>
                    {/if}
                    <span class="material-symbols-outlined text-[14px]"
                      >{iconForDir(sortDirByKey[col.key])}</span
                    >
                  </button>
                </th>
              {/each}
              <th class="px-3 py-2.5 font-medium text-[11px] uppercase text-right w-40">Ações</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-outline-variant">
            {#each visible as sale (sale.id)}
              <tr class="hover:bg-surface-container-low/80">
                <td class="px-3 py-2.5 font-mono whitespace-nowrap">
                  {formatSaleDate(sale.soldAt)}
                </td>
                <td class="px-3 py-2.5 min-w-0">
                  <a
                    href={`/sales/${sale.id}`}
                    use:inertia
                    class="font-semibold text-primary hover:underline"
                  >
                    {sale.itemTitle || `#${sale.itemId}`}
                  </a>
                </td>
                <td class="px-3 py-2.5 min-w-0">
                  {#if sale.clientName}
                    <span class="text-on-surface">{sale.clientName}</span>
                  {:else}
                    <span class="text-on-surface-variant">—</span>
                  {/if}
                </td>
                <td class="px-3 py-2.5"><span class="ahq-badge-pending">{sale.channelLabel}</span></td>
                <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{sale.gross}</td>
                <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{sale.fee}</td>
                <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap font-semibold text-secondary">
                  {sale.net}
                </td>
                <td class="px-3 py-2.5">
                  <span class={paymentBadge(sale.paymentLabel, sale.canCancel)}>{sale.paymentLabel}</span>
                </td>
                <td class="px-3 py-2.5 text-right whitespace-nowrap">
                  {#if sale.canEdit}
                    <a
                      href={`/sales/${sale.id}/edit`}
                      use:inertia
                      class="text-secondary font-medium text-sm mr-2"
                    >
                      Editar
                    </a>
                  {/if}
                  {#if sale.canCancel}
                    <button
                      type="button"
                      class="text-error font-medium text-sm"
                      on:click={() => cancelSale(sale.id)}
                    >
                      Excluir
                    </button>
                  {:else}
                    <a
                      href={`/sales/${sale.id}/recibo.pdf`}
                      class="text-on-surface-variant text-sm hover:text-primary"
                      target="_blank"
                      rel="noreferrer"
                    >
                      Recibo
                    </a>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {/if}
</AppShell>
