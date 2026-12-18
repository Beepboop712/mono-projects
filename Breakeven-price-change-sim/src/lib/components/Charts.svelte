<script lang="ts">
  import ChartCanvas from '$lib/components/ChartCanvas.svelte';
  import { buildProjectionChart, buildTierChart } from '$lib/utils/charts';
  import type { ModelResult } from '$lib/utils/formulas';

  const props: { model: ModelResult } = $props();

  const months = $derived(props.model.inputs.horizonMonths);
  const projectionChart = $derived(buildProjectionChart(props.model));
  const tierChart = $derived(buildTierChart(props.model));
</script>

<div class="space-y-8">
  <div class="card glass-card animate-rise flex min-h-[24rem] flex-col overflow-hidden p-8">
    <div class="flex items-start justify-between gap-3">
      <h3 class="text-lg font-semibold text-slate-900">MRR Over Time</h3>
      <span class="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">
        {months} months
      </span>
    </div>
    <p class="mt-1 text-sm text-slate-500">
      Monthly recurring revenue from existing customers plus each new monthly cohort.
    </p>
    <div class="mt-6 h-[20rem]">
      <ChartCanvas
        config={projectionChart}
        label={`Line chart of monthly recurring revenue over ${months} months at current and proposed prices`}
      />
    </div>
  </div>

  <div class="card glass-card animate-rise flex min-h-[24rem] flex-col overflow-hidden p-8">
    <div class="flex items-start justify-between gap-3">
      <h3 class="text-lg font-semibold text-slate-900">New MRR by Tier</h3>
      <span class="text-xs font-medium uppercase tracking-[0.2em] text-slate-400">Per month</span>
    </div>
    <p class="mt-1 text-sm text-slate-500">
      Revenue added each month by new customers, after the mix shifts in response to price.
    </p>
    <div class="mt-6 h-[20rem]">
      <ChartCanvas
        config={tierChart}
        label="Bar chart of monthly revenue added by new customers on each tier at current and proposed prices"
      />
    </div>
  </div>
</div>
