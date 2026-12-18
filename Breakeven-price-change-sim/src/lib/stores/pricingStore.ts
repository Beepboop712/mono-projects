import { derived, writable } from 'svelte/store';
import { MAX_TIERS, computeModel, defaultInputs, sanitizeInputs } from '$lib/utils/formulas';
import type { ModelResult, PricingInputs, PricingTier } from '$lib/utils/formulas';

type ScalarField = Exclude<keyof PricingInputs, 'tiers'>;
type TierChanges = Partial<Omit<PricingTier, 'id'>>;

const roundToCents = (value: number) => Math.round(value * 100) / 100;

const createPricingStore = () => {
  const { subscribe, set, update } = writable<PricingInputs>(defaultInputs());

  /** Every write goes through sanitizeInputs, so the store never holds an invalid value. */
  const apply = (change: (inputs: PricingInputs) => PricingInputs) =>
    update((inputs) => sanitizeInputs(change(inputs)));

  return {
    subscribe,
    /** Replaces everything, for example from a share link or saved state. */
    load: (inputs: PricingInputs) => set(sanitizeInputs(inputs)),
    reset: () => set(defaultInputs()),
    setField<K extends ScalarField>(key: K, value: PricingInputs[K]) {
      apply((inputs) => ({ ...inputs, [key]: value }));
    },
    updateTier(id: string, changes: TierChanges) {
      apply((inputs) => ({
        ...inputs,
        tiers: inputs.tiers.map((tier) => {
          if (tier.id !== id) return tier;
          const next = { ...tier, ...changes };
          // A tier with no proposal yet follows its current price, so correcting
          // today's price does not look like a proposed change.
          const untouched = tier.proposedPrice === tier.price;
          if (changes.price !== undefined && changes.proposedPrice === undefined && untouched) {
            next.proposedPrice = changes.price;
          }
          return next;
        }),
      }));
    },
    addTier() {
      apply((inputs) => {
        if (inputs.tiers.length >= MAX_TIERS) return inputs;
        const taken = new Set(inputs.tiers.map((tier) => tier.id));
        let number = inputs.tiers.length + 1;
        while (taken.has(`tier-${number}`)) number += 1;
        const tier: PricingTier = {
          id: `tier-${number}`,
          name: `Tier ${inputs.tiers.length + 1}`,
          price: 49,
          proposedPrice: 49,
          share: 0.1,
        };
        return { ...inputs, tiers: [...inputs.tiers, tier] };
      });
    },
    removeTier(id: string) {
      apply((inputs) =>
        inputs.tiers.length <= 1
          ? inputs
          : { ...inputs, tiers: inputs.tiers.filter((tier) => tier.id !== id) },
      );
    },
    /** Sets every proposed price to the current price changed by `change` (0.1 is +10%). */
    applyUniformChange(change: number) {
      apply((inputs) => ({
        ...inputs,
        tiers: inputs.tiers.map((tier) => ({
          ...tier,
          proposedPrice: roundToCents(tier.price * (1 + change)),
        })),
      }));
    },
    /** Drops the proposal: proposed prices and annual terms go back to today's. */
    resetProposal() {
      apply((inputs) => ({
        ...inputs,
        tiers: inputs.tiers.map((tier) => ({ ...tier, proposedPrice: tier.price })),
        proposedAnnualShare: inputs.annualShare,
        proposedAnnualDiscount: inputs.annualDiscount,
      }));
    },
  };
};

export const pricingStore = createPricingStore();

export const pricingModel = derived(pricingStore, ($inputs): ModelResult => computeModel($inputs));
