<script>
  import AppShell from '@/components/AppShell.svelte'

  export let months = []
  export let totals = {}
  export let site = {}
  export let companyName = 'Pix Eletro'

  $: rows = Array.isArray(months) ? months : []
  $: t = totals || {}
</script>

<AppShell {companyName} active="revenue">
  <section class="mb-section-padding">
    <h1 class="font-headline-lg text-headline-lg-mobile text-primary">Faturamento</h1>
    <p class="text-on-surface-variant text-body-md mt-1">
      Receita mês a mês, sem vendas canceladas.
    </p>
  </section>

  <section class="grid grid-cols-2 md:grid-cols-4 gap-stack-gap mb-section-padding">
    <div class="ahq-card p-4 flex flex-col gap-1">
      <span class="ahq-label">Vendas</span>
      <span class="ahq-value">{t.sales ?? 0}</span>
      <div class="mt-2 flex items-center gap-1 text-[10px] text-on-surface-variant">
        <span class="material-symbols-outlined text-[14px]">sell</span>
        <span>registradas</span>
      </div>
    </div>

    <div class="ahq-card p-4 flex flex-col gap-1">
      <span class="ahq-label">Faturamento</span>
      <span class="ahq-value text-primary">{t.gross ?? 'R$ 0,00'}</span>
      <div class="mt-2 flex items-center gap-1 text-[10px] text-on-surface-variant">
        <span class="material-symbols-outlined text-[14px]">trending_up</span>
        <span>bruto acumulado</span>
      </div>
    </div>

    <div class="ahq-card p-4 flex flex-col gap-1">
      <span class="ahq-label">Líquido</span>
      <span class="ahq-value">{t.net ?? 'R$ 0,00'}</span>
      <div class="mt-2 flex items-center gap-1 text-[10px] text-on-surface-variant">
        <span class="material-symbols-outlined text-[14px]">account_balance_wallet</span>
        <span>depois de taxas e frete</span>
      </div>
    </div>

    <div class="ahq-card p-4 flex flex-col gap-1">
      <span class="ahq-label">Margem</span>
      <span class="ahq-value text-secondary">{t.profit ?? 'R$ 0,00'}</span>
      <div class="mt-2 flex items-center gap-1 text-[10px] text-secondary">
        <span class="material-symbols-outlined text-[14px]">payments</span>
        <span>líquido − custo</span>
      </div>
    </div>
  </section>

  {#if rows.length === 0}
    <div class="ahq-card p-10 text-center border-dashed">
      <span class="material-symbols-outlined text-4xl text-on-surface-variant mb-3">trending_up</span>
      <p class="text-on-surface-variant mb-4">Nenhuma venda registrada ainda.</p>
      <a href="/sales/new" use:inertia class="ahq-btn-primary">Registrar primeira venda</a>
    </div>
  {:else}
    <div class="ahq-card overflow-x-auto">
      <table class="w-full text-sm text-left min-w-[760px]">
        <thead>
          <tr class="bg-surface-container-low text-on-surface-variant border-b border-outline-variant">
            <th class="px-3 py-2.5 font-medium text-[11px] uppercase">Mês</th>
            <th class="px-3 py-2.5 font-medium text-[11px] uppercase text-right w-20">Vendas</th>
            <th class="px-3 py-2.5 font-medium text-[11px] uppercase text-right w-28">Bruto</th>
            <th class="px-3 py-2.5 font-medium text-[11px] uppercase text-right w-24">Taxas</th>
            <th class="px-3 py-2.5 font-medium text-[11px] uppercase text-right w-28">Líquido</th>
            <th class="px-3 py-2.5 font-medium text-[11px] uppercase text-right w-28">Custo</th>
            <th class="px-3 py-2.5 font-medium text-[11px] uppercase text-right w-28">Margem</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-outline-variant">
          {#each rows as row (row.month)}
            <tr class="hover:bg-surface-container-low/80">
              <td class="px-3 py-2.5 font-semibold whitespace-nowrap">{row.label}</td>
              <td class="px-3 py-2.5 text-right font-mono">{row.sales}</td>
              <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{row.gross}</td>
              <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{row.fee}</td>
              <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{row.net}</td>
              <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{row.cost}</td>
              <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap font-semibold text-secondary">
                {row.profit}
              </td>
            </tr>
          {/each}
        </tbody>
        <tfoot>
          <tr class="border-t border-outline-variant bg-surface-container-low font-semibold">
            <td class="px-3 py-2.5">Total</td>
            <td class="px-3 py-2.5 text-right font-mono">{t.sales ?? 0}</td>
            <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{t.gross ?? 'R$ 0,00'}</td>
            <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{t.fee ?? 'R$ 0,00'}</td>
            <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{t.net ?? 'R$ 0,00'}</td>
            <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap">{t.cost ?? 'R$ 0,00'}</td>
            <td class="px-3 py-2.5 text-right font-mono whitespace-nowrap text-secondary">
              {t.profit ?? 'R$ 0,00'}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  {/if}
</AppShell>
