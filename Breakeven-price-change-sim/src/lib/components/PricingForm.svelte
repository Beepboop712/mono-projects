<script lang="ts">
  import NumberField from '$lib/components/NumberField.svelte';
  import { pricingStore } from '$lib/stores/pricingStore';
  import {
    MAX_TIERS,
    MIN_ELASTICITY,
    SWEEP_MAX_PERCENT,
    SWEEP_MIN_PERCENT,
    normalizeShares,
    relativePriceChange,
    uniformPriceChange,
  } from '$lib/utils/formulas';
  import type { PricingTier } from '$lib/utils/formulas';
  import { formatElasticity, formatPercent, formatSignedPercent } from '$lib/utils/format';

  const inputs = $derived($pricingStore);
  const tiers = $derived(inputs.tiers);

  const shareTotal = $derived(tiers.reduce((total, tier) => total + tier.share, 0));
  const normalizedShares = $derived(normalizeShares(tiers.map((tier) => tier.share)));
  const mixNeedsRescaling = $derived(Math.abs(shareTotal - 1) > 0.0005);

  const uniformChange = $derived(uniformPriceChange(tiers));
  const sliderPercent = $derived(
    uniformChange === null
      ? 0
      : Math.min(Math.max(Math.round(uniformChange * 100), SWEEP_MIN_PERCENT), SWEEP_MAX_PERCENT),
  );

  const annualInUse = $derived(inputs.annualShare > 0 || inputs.proposedAnnualShare > 0);
  const hasProposal = $derived(
    tiers.some((tier) => tier.proposedPrice !== tier.price) ||
      inputs.proposedAnnualShare !== inputs.annualShare ||
      inputs.proposedAnnualDiscount !== inputs.annualDiscount,
  );

  // Opens the annual section when a loaded scenario uses it, and never closes it on its own.
  let annualOpen = $state(false);
  $effect(() => {
    if (annualInUse) annualOpen = true;
  });

  const priceChangeLabel = (tier: PricingTier) => {
    const change = relativePriceChange(tier.price, tier.proposedPrice);
    if (change === 0) return 'No change';
    if (change === Infinity) return 'Was free';
    return formatSignedPercent(change);
  };

  const priceChangeTone = (tier: PricingTier) => {
    if (tier.proposedPrice > tier.price) return 'bg-indigo-50 text-indigo-600';
    if (tier.proposedPrice < tier.price) return 'bg-amber-50 text-amber-700';
    return 'bg-slate-100 text-slate-500';
  };

  const rangeValue = (event: Event) => Number((event.currentTarget as HTMLInputElement).value);

  const sectionHeading = 'text-sm font-semibold uppercase tracking-[0.16em] text-slate-400';
  const pill =
    'inline-flex items-center rounded-full px-3 py-1 text-[0.7rem] font-semibold uppercase leading-none tracking-[0.14em]';
</script>

<!-- On wide screens the inputs stay in view and scroll on their own, so a slider can be
     dragged while watching the results next to it. -->
<form
  class="card glass-card animate-rise flex flex-col gap-10 p-6 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto"
  aria-labelledby="pricing-inputs-heading"
  onsubmit={(event) => event.preventDefault()}
>
  <header class="space-y-2">
    <h2 id="pricing-inputs-heading" class="text-xl font-semibold text-slate-900">Pricing Inputs</h2>
    <p class="text-sm text-slate-500">
      Describe today's pricing, enter the prices you are considering, and set how you expect buyers
      to react.
    </p>
  </header>

  <section class="space-y-6" aria-labelledby="tiers-heading">
    <div class="flex items-center justify-between">
      <h3 id="tiers-heading" class={sectionHeading}>Tiers</h3>
      <button
        type="button"
        class="btn-primary disabled:cursor-not-allowed disabled:opacity-50"
        onclick={() => pricingStore.addTier()}
        disabled={tiers.length >= MAX_TIERS}
      >
        + Add tier
      </button>
    </div>

    <div class="space-y-5">
      {#each tiers as tier, index (tier.id)}
        <div
          class="animate-fade-in rounded-2xl border border-slate-200/70 bg-white/80 p-4 shadow-sm transition hover:border-indigo-200 hover:shadow-lg"
        >
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="flex flex-col gap-2 text-sm font-medium text-slate-600">
              Tier name
              <input
                class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-base font-semibold text-slate-900 shadow-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                value={tier.name}
                maxlength="40"
                placeholder={`Tier ${index + 1}`}
                oninput={(event) =>
                  pricingStore.updateTier(tier.id, {
                    name: (event.currentTarget as HTMLInputElement).value,
                  })}
              />
            </label>

            <NumberField
              label="Mix of new customers (%)"
              value={tier.share}
              percent
              decimals={1}
              min={0}
              max={100}
              step={1}
              onchange={(share) => pricingStore.updateTier(tier.id, { share })}
            />

            <NumberField
              label="Current price ($ / month)"
              value={tier.price}
              min={0}
              step={1}
              onchange={(price) => pricingStore.updateTier(tier.id, { price })}
            />

            <NumberField
              label="Proposed price ($ / month)"
              value={tier.proposedPrice}
              min={0}
              step={1}
              onchange={(proposedPrice) => pricingStore.updateTier(tier.id, { proposedPrice })}
            />
          </div>

          <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap gap-2">
              <span class={`${pill} ${priceChangeTone(tier)}`}>{priceChangeLabel(tier)}</span>
              {#if mixNeedsRescaling}
                <span class={`${pill} bg-slate-100 text-slate-500`}>
                  {formatPercent(normalizedShares[index])} of mix
                </span>
              {/if}
            </div>
            {#if tiers.length > 1}
              <button
                type="button"
                class="rounded-full border border-rose-200 px-4 py-2 text-sm font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50"
                onclick={() => pricingStore.removeTier(tier.id)}
              >
                Remove
              </button>
            {/if}
          </div>
        </div>
      {/each}
    </div>

    {#if mixNeedsRescaling}
      <p class="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-800" role="status">
        The mix adds up to {formatPercent(shareTotal)}. It is rescaled to 100% for the math, and the
        rescaled share is shown on each tier.
      </p>
    {:else}
      <p class="text-xs text-slate-400">The mix adds up to 100%.</p>
    {/if}

    <div class="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
      <div class="flex items-center justify-between gap-3">
        <label for="uniform-change" class="text-sm font-medium text-slate-600">
          Change every proposed price by
        </label>
        <span class="pill-highlight">
          {uniformChange === null ? 'Mixed' : formatSignedPercent(uniformChange, 0)}
        </span>
      </div>
      <input
        id="uniform-change"
        class="mt-3 w-full"
        type="range"
        min={SWEEP_MIN_PERCENT}
        max={SWEEP_MAX_PERCENT}
        step="1"
        value={sliderPercent}
        oninput={(event) => pricingStore.applyUniformChange(rangeValue(event) / 100)}
      />
      <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p class="max-w-sm text-xs text-slate-500">
          Sets each proposed price from its current price. Edit a tier above for an uneven change.
        </p>
        <button
          type="button"
          class="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-indigo-200 hover:text-brand disabled:cursor-not-allowed disabled:opacity-50"
          onclick={() => pricingStore.resetProposal()}
          disabled={!hasProposal}
        >
          Clear proposal
        </button>
      </div>
    </div>
  </section>

  <section class="space-y-5" aria-labelledby="funnel-heading">
    <h3 id="funnel-heading" class={sectionHeading}>Funnel</h3>
    <div class="grid gap-6 md:grid-cols-2">
      <NumberField
        label="Signups or trials per month"
        value={inputs.leadsPerMonth}
        decimals={0}
        min={0}
        step={1}
        hint="Held constant. Pricing changes how many convert, not how many arrive."
        onchange={(value) => pricingStore.setField('leadsPerMonth', value)}
      />
      <NumberField
        label="Signup-to-paid conversion (%)"
        value={inputs.conversionRate}
        percent
        min={0}
        max={100}
        step={0.1}
        hint="At current prices."
        onchange={(value) => pricingStore.setField('conversionRate', value)}
      />
      <NumberField
        label="Existing paying customers"
        value={inputs.existingCustomers}
        decimals={0}
        min={0}
        step={1}
        hint="Assumed to be spread across tiers like new customers."
        onchange={(value) => pricingStore.setField('existingCustomers', value)}
      />
    </div>
  </section>

  <section class="space-y-5" aria-labelledby="economics-heading">
    <h3 id="economics-heading" class={sectionHeading}>Retention and unit economics</h3>
    <div class="grid gap-6 md:grid-cols-2">
      <NumberField
        label="Monthly churn (%)"
        value={inputs.churnRate}
        percent
        min={0}
        max={100}
        step={0.1}
        onchange={(value) => pricingStore.setField('churnRate', value)}
      />
      <NumberField
        label="Monthly expansion (%)"
        value={inputs.expansionRate}
        percent
        min={0}
        max={25}
        step={0.1}
        hint="Revenue growth per retained customer from upsells."
        onchange={(value) => pricingStore.setField('expansionRate', value)}
      />
      <NumberField
        label="CAC at current prices ($)"
        value={inputs.cac}
        min={0}
        step={1}
        hint="Total acquisition spend is held constant, so CAC rises if conversion falls."
        onchange={(value) => pricingStore.setField('cac', value)}
      />
      <NumberField
        label="Gross margin at current prices (%)"
        value={inputs.grossMargin}
        percent
        min={0}
        max={100}
        step={1}
        hint="Sets a fixed cost to serve per customer, so margin moves with price."
        onchange={(value) => pricingStore.setField('grossMargin', value)}
      />
    </div>
  </section>

  <section class="space-y-5" aria-labelledby="response-heading">
    <div class="space-y-1">
      <h3 id="response-heading" class={sectionHeading}>Buyer response</h3>
      <p class="text-xs text-slate-500">
        These are your assumptions, and the result depends on them. The sensitivity table shows what
        happens if they are wrong.
      </p>
    </div>

    <div class="space-y-5 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4">
      <div>
        <div class="flex items-center justify-between gap-3">
          <label for="elasticity" class="text-sm font-medium text-slate-600">Price elasticity</label
          >
          <span class="pill-highlight">{formatElasticity(inputs.elasticity)}</span>
        </div>
        <input
          id="elasticity"
          class="mt-3 w-full"
          type="range"
          min="0"
          max={-MIN_ELASTICITY}
          step="0.1"
          value={-inputs.elasticity}
          oninput={(event) => pricingStore.setField('elasticity', -rangeValue(event))}
        />
        <div
          class="mt-1 flex justify-between text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-slate-400"
        >
          <span>Insensitive</span>
          <span>Very sensitive</span>
        </div>
        <p class="mt-2 text-xs text-slate-500">
          A 10% price increase cuts a tier's new-customer volume by
          {formatPercent(-inputs.elasticity * 0.1, 0)}, and a 10% cut adds the same.
        </p>
      </div>

      <div>
        <div class="flex items-center justify-between gap-3">
          <label for="downgrade-share" class="text-sm font-medium text-slate-600">
            Downgrade instead of leaving
          </label>
          <span class="pill-highlight">{formatPercent(inputs.downgradeShare, 0)}</span>
        </div>
        <input
          id="downgrade-share"
          class="mt-3 w-full"
          type="range"
          min="0"
          max="100"
          step="5"
          value={Math.round(inputs.downgradeShare * 100)}
          oninput={(event) => pricingStore.setField('downgradeShare', rangeValue(event) / 100)}
        />
        <p class="mt-2 text-xs text-slate-500">
          Share of buyers priced out of a tier who move down to the next cheaper tier, at its
          proposed price. For a price cut, the same share of the extra buyers are upgrades from the
          next cheaper tier.
        </p>
      </div>

      <div class="space-y-3 border-t border-indigo-100 pt-4">
        <label class="flex items-start gap-3 text-sm font-medium text-slate-600">
          <input
            class="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand/30"
            type="checkbox"
            checked={inputs.repriceExisting}
            onchange={(event) =>
              pricingStore.setField(
                'repriceExisting',
                (event.currentTarget as HTMLInputElement).checked,
              )}
          />
          <span>
            Apply proposed prices to existing customers
            <span class="mt-1 block text-xs font-normal text-slate-500">
              Off: existing customers keep today's prices. On: they move to proposed prices in month
              1, and some of those facing an increase cancel.
            </span>
          </span>
        </label>

        {#if inputs.repriceExisting}
          <div>
            <div class="flex items-center justify-between gap-3">
              <label for="existing-elasticity" class="text-sm font-medium text-slate-600">
                Existing-customer elasticity
              </label>
              <span class="pill-highlight">{formatElasticity(inputs.existingElasticity)}</span>
            </div>
            <input
              id="existing-elasticity"
              class="mt-3 w-full"
              type="range"
              min="0"
              max={-MIN_ELASTICITY}
              step="0.1"
              value={-inputs.existingElasticity}
              oninput={(event) => pricingStore.setField('existingElasticity', -rangeValue(event))}
            />
            <p class="mt-2 text-xs text-slate-500">
              A 10% increase makes {formatPercent(-inputs.existingElasticity * 0.1, 0)} of the customers
              on that tier cancel.
            </p>
          </div>
        {/if}
      </div>
    </div>
  </section>

  <details
    class="group rounded-2xl border border-slate-200/70 bg-white/80 p-4"
    bind:open={annualOpen}
  >
    <summary class={`${sectionHeading} cursor-pointer select-none`}>
      Annual billing (optional)
    </summary>
    <div class="mt-5 space-y-5">
      <div class="grid gap-6 md:grid-cols-2">
        <NumberField
          label="Today: customers on annual (%)"
          value={inputs.annualShare}
          percent
          decimals={0}
          min={0}
          max={100}
          step={1}
          onchange={(value) => pricingStore.setField('annualShare', value)}
        />
        <NumberField
          label="Today: annual discount (%)"
          value={inputs.annualDiscount}
          percent
          decimals={0}
          min={0}
          max={100}
          step={1}
          onchange={(value) => pricingStore.setField('annualDiscount', value)}
        />
        <NumberField
          label="Proposed: customers on annual (%)"
          value={inputs.proposedAnnualShare}
          percent
          decimals={0}
          min={0}
          max={100}
          step={1}
          onchange={(value) => pricingStore.setField('proposedAnnualShare', value)}
        />
        <NumberField
          label="Proposed: annual discount (%)"
          value={inputs.proposedAnnualDiscount}
          percent
          decimals={0}
          min={0}
          max={100}
          step={1}
          onchange={(value) => pricingStore.setField('proposedAnnualDiscount', value)}
        />
        <NumberField
          label="Churn reduction on annual (%)"
          value={inputs.annualChurnReduction}
          percent
          decimals={0}
          min={0}
          max={100}
          step={5}
          hint="How much lower monthly churn is for customers on annual billing."
          onchange={(value) => pricingStore.setField('annualChurnReduction', value)}
        />
      </div>
      <p class="text-xs text-slate-500">
        The share on annual is your own estimate. The model does not predict take-up from the
        discount, and it does not count the cash-flow benefit of being paid up front.
      </p>
    </div>
  </details>
</form>
