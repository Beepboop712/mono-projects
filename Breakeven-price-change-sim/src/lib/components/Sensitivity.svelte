<script lang="ts">
  import ChartCanvas from '$lib/components/ChartCanvas.svelte';
  import { buildSweepChart } from '$lib/utils/charts';
  import { breakEvenSentence } from '$lib/utils/export';
  import {
    formatCurrency,
    formatElasticity,
    formatNumber,
    formatPercent,
    formatSignedCurrency,
    formatSignedPercent,
  } from '$lib/utils/format';
  import type { ModelResult } from '$lib/utils/formulas';

  const props: { model: ModelResult } = $props();

  const model = $derived(props.model);
  const months = $derived(model.inputs.horizonMonths);
  const sweep = $derived(model.sweep);
  const sweepChart = $derived(buildSweepChart(model));
  const sweepIsFlat = $derived(
    sweep.points.every((point) => Math.abs(point.grossProfitDelta) < 0.5),
  );

  const peakSentence = $derived.by(() => {
    const change = formatSignedPercent(sweep.peak.change, 0);
    if (sweep.peakAtEdge) {
      return `Under your assumptions gross profit is still climbing at ${change}, the edge of the range tested.`;
    }
    if (sweep.peak.change === 0) {
      return 'Under your assumptions no uniform change beats current prices.';
    }
    return `Under your assumptions gross profit peaks near ${change}, at ${formatSignedCurrency(sweep.peak.grossProfitDelta)} against current prices.`;
  });

  const deltaTone = (value: number) => {
    if (Math.round(value) > 0) return 'text-emerald-700';
    return Math.round(value) < 0 ? 'text-rose-700' : 'text-slate-600';
  };
</script>

<div class="space-y-8">
  <div class="card glass-card animate-rise space-y-6 p-7">
    <header>
      <h3 class="text-lg font-semibold text-slate-900">Break-even and Sensitivity</h3>
      <p class="mt-1 text-sm text-slate-500">
        How far the elasticity guess can be off before the decision flips.
      </p>
    </header>

    <p class="rounded-2xl bg-indigo-50/70 px-5 py-4 text-sm leading-relaxed text-slate-700">
      {breakEvenSentence(model)}
    </p>

    {#if model.hasChange}
      <div class="overflow-x-auto rounded-2xl border border-slate-200/80 shadow-inner">
        <table class="min-w-full divide-y divide-slate-200">
          <caption class="sr-only">
            Outcome of the proposed prices at different price elasticities, over {months} months
          </caption>
          <thead
            class="bg-slate-50 text-left text-xs font-semibold uppercase tracking-[0.12em] text-slate-400"
          >
            <tr>
              <th scope="col" class="px-3 py-3">Elasticity</th>
              <th scope="col" class="px-3 py-3">Conversion</th>
              <th scope="col" class="px-3 py-3">MRR at M{months}</th>
              <th scope="col" class="px-3 py-3">Gross profit vs current</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white text-sm text-slate-600">
            {#each model.sensitivity as row (row.elasticity)}
              <tr class={row.isAssumed ? 'bg-indigo-50/70 text-slate-900' : ''}>
                <th scope="row" class="px-3 py-3 text-left align-top font-semibold">
                  {formatElasticity(row.elasticity)}
                  {#if row.isAssumed}
                    <span class="block text-xs font-medium text-brand">your guess</span>
                  {/if}
                </th>
                <td class="px-3 py-3 align-top">
                  {formatPercent(row.conversionRate, 2)}
                  <span class="block text-xs text-slate-400">
                    {formatNumber(row.newCustomersPerMonth, 1)} new / mo
                  </span>
                </td>
                <td class="px-3 py-3 align-top">
                  {formatCurrency(row.mrrAtHorizon)}
                  <span class="block text-xs text-slate-400">
                    {formatSignedPercent(row.mrrDeltaPct)}
                  </span>
                </td>
                <td class={`px-3 py-3 align-top font-semibold ${deltaTone(row.grossProfitDelta)}`}>
                  {formatSignedCurrency(row.grossProfitDelta)}
                  <span class="block text-xs font-normal opacity-80">
                    {formatSignedPercent(row.grossProfitDeltaPct)}
                  </span>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="text-xs text-slate-500">
        Each row reruns the proposed prices with a different elasticity and keeps every other input
        as entered. Gross profit is cumulative over {months} months.
      </p>
    {/if}
  </div>

  <div class="card glass-card animate-rise flex flex-col overflow-hidden p-8">
    <div class="flex items-start justify-between gap-3">
      <h3 class="text-lg font-semibold text-slate-900">Price Sweep</h3>
      <span class="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
        {months} months
      </span>
    </div>
    <p class="mt-1 text-sm text-slate-500">
      Gross profit against current prices if every tier moved by the same percentage.
    </p>
    <div class="mt-6 h-[18rem]">
      <ChartCanvas
        config={sweepChart}
        label="Line chart of the change in gross profit for uniform price changes from minus 30 percent to plus 50 percent"
      />
    </div>
    {#if !sweepIsFlat}
      <p class="mt-5 text-sm text-slate-600">{peakSentence}</p>
    {/if}
    <p class="mt-2 text-xs text-slate-500">
      The curve extends your elasticity guess in a straight line, so trust it less the further it
      moves from current prices.
    </p>
  </div>
</div>
