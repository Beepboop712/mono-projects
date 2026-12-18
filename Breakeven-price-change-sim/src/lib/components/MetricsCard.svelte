<script lang="ts">
  import { untrack } from 'svelte';
  import { spring } from 'svelte/motion';
  import {
    formatCurrency,
    formatMonths,
    formatMultiple,
    formatNumber,
    formatPercent,
    formatPrice,
  } from '$lib/utils/format';

  type Variant = 'currency' | 'price' | 'percentage' | 'plain' | 'months' | 'multiple';

  type Delta = {
    label: string;
    positive: boolean;
  };

  type MetricsCardProps = {
    label: string;
    value: number;
    variant?: Variant;
    hint?: string;
    delta?: Delta;
  };

  const props: MetricsCardProps = $props();

  const formatValue = (value: number, variant: Variant) => {
    switch (variant) {
      case 'currency':
        return formatCurrency(value);
      case 'price':
        return formatPrice(value);
      case 'percentage':
        return formatPercent(value);
      case 'months':
        return formatMonths(value);
      case 'multiple':
        return formatMultiple(value);
      default:
        return formatNumber(value, 1);
    }
  };

  // Only the starting value is wanted here. Later changes arrive through the effect below.
  const initialValue = untrack(() => props.value);

  const animatedValue = spring(Number.isFinite(initialValue) ? initialValue : 0, {
    stiffness: 0.14,
    damping: 0.38,
  });

  // A spring fed Infinity or NaN never recovers, so those values bypass it and are
  // shown as text ("never", "n/a"). The first finite value after one jumps straight in.
  let animating = Number.isFinite(initialValue);

  $effect(() => {
    const next = props.value;
    if (!Number.isFinite(next)) {
      animating = false;
      return;
    }
    void animatedValue.set(next, animating ? undefined : { hard: true });
    animating = true;
  });

  const variant = $derived((props.variant ?? 'plain') as Variant);
  const label = $derived(props.label);
  const hint = $derived(props.hint);
  const delta = $derived(props.delta);
  const formattedValue = $derived(
    formatValue(Number.isFinite(props.value) ? $animatedValue : props.value, variant),
  );
</script>

<div class="card relative h-full overflow-hidden p-6">
  <div
    class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand via-indigo-500 to-indigo-300"
  ></div>
  <div class="relative space-y-4">
    <div>
      <p class="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
        {label}
      </p>
      <p class="mt-3 text-3xl font-semibold text-slate-900">{formattedValue}</p>
    </div>
    {#if delta}
      <div
        class={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${delta.positive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}
      >
        <span class={`h-2 w-2 rounded-full ${delta.positive ? 'bg-emerald-500' : 'bg-rose-500'}`}
        ></span>
        {delta.label}
      </div>
    {/if}
    {#if hint}
      <p class="text-sm text-slate-500">{hint}</p>
    {/if}
  </div>
</div>
