<script lang="ts">
  import Charts from '$lib/components/Charts.svelte';
  import MetricsCard from '$lib/components/MetricsCard.svelte';
  import Sensitivity from '$lib/components/Sensitivity.svelte';
  import { pricingModel, pricingStore } from '$lib/stores/pricingStore';
  import { verdictSentence } from '$lib/utils/export';
  import {
    formatCurrency,
    formatElasticity,
    formatNumber,
    formatPercent,
    formatPrice,
    formatSignedPercent,
    formatSignedPoints,
  } from '$lib/utils/format';
  import { HORIZON_OPTIONS, LIFETIME_CAP_MONTHS } from '$lib/utils/formulas';
  import type { TierOutcome } from '$lib/utils/formulas';

  type Delta = { label: string; positive: boolean } | undefined;

  const model = $derived($pricingModel);
  const inputs = $derived(model.inputs);
  const current = $derived(model.current);
  const proposed = $derived(model.proposed);
  const comparison = $derived(model.comparison);
  const months = $derived(inputs.horizonMonths);

  const verdictTone = $derived.by(() => {
    if (!model.hasChange || Math.round(comparison.delta.grossProfit) === 0) return 'text-slate-900';
    return comparison.delta.grossProfit > 0 ? 'text-emerald-700' : 'text-rose-700';
  });

  const noBuyers = $derived(
    proposed.newCustomersPerMonth === 0 && current.newCustomersPerMonth > 0,
  );
  const conversionCapped = $derived(
    proposed.conversionRate >= 0.9999 && current.conversionRate < 0.9999,
  );

  /** Relative change chip. Omitted when there is nothing to compare or nothing moved. */
  const relativeChange = (before: number, after: number, higherIsBetter = true): Delta => {
    if (!model.hasChange || !Number.isFinite(before) || !Number.isFinite(after)) return undefined;
    if (before === 0) return undefined;
    const change = (after - before) / Math.abs(before);
    if (Math.abs(change) < 0.0005) return undefined;
    return {
      label: `${formatSignedPercent(change)} vs current`,
      positive: higherIsBetter ? change > 0 : change < 0,
    };
  };

  /** Change chip for metrics that are already percentages, in percentage points. */
  const pointChange = (before: number, after: number): Delta => {
    if (!model.hasChange || !Number.isFinite(before) || !Number.isFinite(after)) return undefined;
    const change = after - before;
    if (Math.abs(change) < 0.0005) return undefined;
    return { label: `${formatSignedPoints(change)} vs current`, positive: change > 0 };
  };

  const totals = $derived([
    {
      label: `MRR at month ${months}`,
      before: formatCurrency(comparison.current.mrrAtHorizon),
      after: formatCurrency(comparison.proposed.mrrAtHorizon),
      change: comparison.delta.mrrPct,
    },
    {
      label: `Revenue over ${months} months`,
      before: formatCurrency(comparison.current.cumulativeRevenue),
      after: formatCurrency(comparison.proposed.cumulativeRevenue),
      change: comparison.delta.revenuePct,
    },
    {
      label: `Customers at month ${months}`,
      before: formatNumber(comparison.current.customersAtHorizon),
      after: formatNumber(comparison.proposed.customersAtHorizon),
      change: comparison.delta.customersPct,
    },
  ]);

  /** One row of the tier table: each value at proposed prices next to its current value. */
  const tierCells = (before: TierOutcome, after: TierOutcome) => [
    { key: 'price', before: formatPrice(before.listPrice), after: formatPrice(after.listPrice) },
    {
      key: 'customers',
      before: formatNumber(before.newCustomers, 1),
      after: formatNumber(after.newCustomers, 1),
    },
    { key: 'share', before: formatPercent(before.share), after: formatPercent(after.share) },
    {
      key: 'mrr',
      before: formatCurrency(before.newMrr),
      after: formatCurrency(after.newMrr),
      strong: true,
    },
  ];

  const changeTone = (value: number) => {
    if (!Number.isFinite(value) || Math.abs(value) < 0.0005) return 'text-slate-500';
    return value > 0 ? 'text-emerald-700' : 'text-rose-700';
  };
</script>

<section class="flex flex-col gap-10">
  <div class="card glass-card animate-rise space-y-6 p-7">
    <header class="space-y-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
          Proposed vs current
        </p>
        <div
          class="inline-flex rounded-full bg-slate-100 p-1"
          role="group"
          aria-label="Projection length"
        >
          {#each HORIZON_OPTIONS as option (option)}
            <button
              type="button"
              class={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${months === option ? 'bg-white text-brand shadow' : 'text-slate-500 hover:text-slate-900'}`}
              aria-pressed={months === option}
              onclick={() => pricingStore.setField('horizonMonths', option)}
            >
              {option} mo
            </button>
          {/each}
        </div>
      </div>
      <h2 class={`text-2xl font-semibold leading-snug ${verdictTone}`} aria-live="polite">
        {verdictSentence(model)}
      </h2>
    </header>

    {#if model.hasChange}
      <dl class="divide-y divide-slate-100 rounded-2xl border border-slate-200/70 bg-white/80">
        {#each totals as total (total.label)}
          <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 py-3">
            <dt class="text-sm text-slate-500">{total.label}</dt>
            <dd class="text-sm text-slate-900">
              <span class="text-slate-400">{total.before} →</span>
              <span class="font-semibold">{total.after}</span>
              <span class={`ml-1 text-xs font-semibold ${changeTone(total.change)}`}>
                {formatSignedPercent(total.change)}
              </span>
            </dd>
          </div>
        {/each}
      </dl>
    {:else}
      <p class="text-sm text-slate-600">
        Change a proposed price on the left, or drag the slider under the tiers, to compare it with
        today's pricing.
      </p>
    {/if}

    {#if noBuyers}
      <p class="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800" role="status">
        At these prices and this elasticity the model predicts no new buyers at all.
      </p>
    {/if}
    {#if conversionCapped}
      <p class="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800" role="status">
        Demand is capped at 100% of signups. The model cannot convert more buyers than arrive.
      </p>
    {/if}
  </div>

  <Sensitivity {model} />

  <div class="card glass-card animate-rise space-y-6 p-7">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 class="text-xl font-semibold text-slate-900">Unit Economics</h2>
        <p class="text-sm text-slate-500">
          {model.hasChange
            ? 'New customers at proposed prices, with the change from current prices.'
            : 'New customers at current prices.'}
        </p>
      </div>
      <div class="pill-highlight">
        {formatNumber(proposed.newCustomersPerMonth)} new customers / month
      </div>
    </header>

    <div class="grid-auto-fit grid gap-5">
      <MetricsCard
        label="Conversion"
        value={proposed.conversionRate}
        variant="percentage"
        delta={pointChange(current.conversionRate, proposed.conversionRate)}
        hint="Signups that become paying customers."
      />
      <MetricsCard
        label="ARPU"
        value={proposed.arpu}
        variant="price"
        delta={relativeChange(current.arpu, proposed.arpu)}
        hint="Average monthly revenue per new customer across the mix."
      />
      <MetricsCard
        label="Gross Margin"
        value={proposed.grossMargin}
        variant="percentage"
        delta={pointChange(current.grossMargin, proposed.grossMargin)}
        hint="Revenue left after a fixed cost to serve each customer."
      />
      <MetricsCard
        label="CAC"
        value={proposed.cac}
        variant="currency"
        delta={relativeChange(current.cac, proposed.cac, false)}
        hint={`${formatCurrency(model.acquisitionSpend)} of monthly spend divided by new customers.`}
      />
      <MetricsCard
        label="Lifetime Value"
        value={proposed.ltv}
        variant="currency"
        delta={relativeChange(current.ltv, proposed.ltv)}
        hint={`Gross profit per customer at ${formatPercent(proposed.churnRate)} monthly churn, capped at ${LIFETIME_CAP_MONTHS} months.`}
      />
      <MetricsCard
        label="LTV to CAC"
        value={proposed.ltvToCac}
        variant="multiple"
        delta={relativeChange(current.ltvToCac, proposed.ltvToCac)}
        hint="Lifetime value divided by CAC."
      />
      <MetricsCard
        label="CAC Payback"
        value={proposed.cacPaybackMonths}
        variant="months"
        delta={relativeChange(current.cacPaybackMonths, proposed.cacPaybackMonths, false)}
        hint="Months of gross profit needed to recover CAC."
      />
    </div>
  </div>

  <Charts {model} />

  <div class="card glass-card animate-rise space-y-7 p-7">
    <header>
      <h3 class="text-lg font-semibold text-slate-900">Tier Breakdown</h3>
      <p class="text-sm text-slate-500">
        New customers and the revenue they add each month, per tier, at current and proposed prices.
      </p>
    </header>

    <div class="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-inner">
      <table class="min-w-full divide-y divide-slate-200">
        <thead
          class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-400"
        >
          <tr>
            <th scope="col" class="px-3 py-3">Tier</th>
            <th scope="col" class="px-3 py-3">Price</th>
            <th scope="col" class="px-3 py-3">New / mo</th>
            <th scope="col" class="px-3 py-3">Share of new</th>
            <th scope="col" class="px-3 py-3">New MRR / mo</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-100 bg-white text-sm text-slate-600">
          {#each proposed.tiers as tier, index (tier.id)}
            {@const before = current.tiers[index]}
            <tr class="transition hover:bg-indigo-50/60">
              <th scope="row" class="px-3 py-3 text-left align-top font-semibold text-slate-900">
                {tier.name}
              </th>
              {#each tierCells(before, tier) as cell (cell.key)}
                <td
                  class={`px-3 py-3 align-top ${cell.strong ? 'font-semibold text-slate-900' : ''}`}
                >
                  {cell.after}
                  {#if cell.after !== cell.before}
                    <span class="block text-xs font-normal text-slate-400">was {cell.before}</span>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <div class="card glass-card animate-rise space-y-3 p-6 text-sm text-slate-600">
    <h4 class="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
      What the model assumes
    </h4>
    <ul class="list-disc space-y-2 pl-5 leading-relaxed">
      <li>
        Demand is linear around current prices. At an elasticity of
        <span class="font-semibold text-slate-900">{formatElasticity(inputs.elasticity)}</span>, a
        10% increase removes
        <span class="font-semibold text-slate-900"
          >{formatPercent(-inputs.elasticity * 0.1, 0)}</span
        >
        of a tier's new customers.
      </li>
      <li>
        <span class="font-semibold text-slate-900">{formatPercent(inputs.downgradeShare, 0)}</span>
        of buyers priced out of a tier consider the next cheaper tier at its proposed price. The rest
        do not buy.
      </li>
      <li>
        Acquisition spend stays at
        <span class="font-semibold text-slate-900">{formatCurrency(model.acquisitionSpend)}</span>
        a month under both plans, so CAC moves with conversion.
      </li>
      <li>
        Cost to serve per customer stays at today's level, so a higher price widens gross margin and
        a discount narrows it.
      </li>
      <li>
        {#if inputs.repriceExisting}
          Existing customers move to proposed prices in month 1, and
          <span class="font-semibold text-slate-900">{formatPercent(model.existingRetained)}</span>
          of them stay.
        {:else}
          Existing customers keep their current prices. Only new customers pay proposed prices.
        {/if}
      </li>
      <li>
        Churn among new customers does not change with price. Gross profit excludes acquisition
        spend, which is the same under both plans.
      </li>
    </ul>
  </div>
</section>
