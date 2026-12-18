import { describe, expect, it } from 'vitest';
import {
  LIFETIME_CAP_MONTHS,
  buildPriceSweep,
  buildSensitivity,
  cacPaybackMonths,
  computeModel,
  defaultInputs,
  demandMultiplier,
  findBreakEven,
  geometricSum,
  lifetimeGrossProfit,
  ltvToCacRatio,
  normalizeShares,
  relativePriceChange,
  sanitizeInputs,
  shiftDemand,
  simulate,
  uniformPriceChange,
} from './formulas';
import type { PricingInputs } from './formulas';

/** The defaults with every proposed price set back to the current price. */
const unchanged = (overrides: Partial<PricingInputs> = {}): PricingInputs => {
  const inputs = defaultInputs();
  return {
    ...inputs,
    tiers: inputs.tiers.map((tier) => ({ ...tier, proposedPrice: tier.price })),
    ...overrides,
  };
};

/** One $100 tier, no existing customers, so results can be checked by hand. */
const singleTier = (proposedPrice: number, overrides: Partial<PricingInputs> = {}): PricingInputs =>
  unchanged({
    tiers: [{ id: 'only', name: 'Only', price: 100, proposedPrice, share: 1 }],
    leadsPerMonth: 1000,
    conversionRate: 0.1,
    existingCustomers: 0,
    ...overrides,
  });

describe('normalizeShares', () => {
  it('rescales weights to total 1', () => {
    expect(normalizeShares([55, 30, 25])).toEqual([0.5, 30 / 110, 25 / 110]);
  });

  it('splits evenly when every weight is zero or invalid', () => {
    expect(normalizeShares([0, -1, Number.NaN])).toEqual([1 / 3, 1 / 3, 1 / 3]);
  });

  it('handles an empty list', () => {
    expect(normalizeShares([])).toEqual([]);
  });
});

describe('price change helpers', () => {
  it('measures change relative to the current price', () => {
    expect(relativePriceChange(100, 110)).toBeCloseTo(0.1);
    expect(relativePriceChange(100, 50)).toBeCloseTo(-0.5);
  });

  it('treats free to paid as an infinite increase and free to free as no change', () => {
    expect(relativePriceChange(0, 10)).toBe(Infinity);
    expect(relativePriceChange(0, 0)).toBe(0);
  });

  it('reports a uniform change only when every paid tier moves together', () => {
    expect(
      uniformPriceChange([
        { price: 29, proposedPrice: 31.9 },
        { price: 79, proposedPrice: 86.9 },
      ]),
    ).toBeCloseTo(0.1);
    expect(
      uniformPriceChange([
        { price: 29, proposedPrice: 29 },
        { price: 79, proposedPrice: 89 },
      ]),
    ).toBeNull();
  });
});

describe('demandMultiplier', () => {
  it('is linear in the price change', () => {
    expect(demandMultiplier(0.1, -1)).toBeCloseTo(0.9);
    expect(demandMultiplier(-0.1, -1)).toBeCloseTo(1.1);
    expect(demandMultiplier(0.2, -0.5)).toBeCloseTo(0.9);
  });

  it('leaves volume alone with no price change or no elasticity', () => {
    expect(demandMultiplier(0, -2)).toBe(1);
    expect(demandMultiplier(0.5, 0)).toBe(1);
    expect(demandMultiplier(Infinity, 0)).toBe(1);
  });

  it('never goes below zero', () => {
    expect(demandMultiplier(2, -1)).toBe(0);
    expect(demandMultiplier(Infinity, -1)).toBe(0);
  });
});

describe('shiftDemand', () => {
  const tiers = [
    { price: 29, proposedPrice: 29 },
    { price: 79, proposedPrice: 89 },
    { price: 199, proposedPrice: 199 },
  ];
  const base = [110, 60, 30];

  it('moves a share of priced-out buyers down one tier', () => {
    const lost = 60 * (10 / 79);
    const [starter, pro, enterprise] = shiftDemand(tiers, base, -1, 0.25);
    expect(pro).toBeCloseTo(60 - lost);
    expect(starter).toBeCloseTo(110 + 0.25 * lost);
    expect(enterprise).toBe(30);
  });

  it('loses every priced-out buyer when nobody downgrades', () => {
    const result = shiftDemand(tiers, base, -1, 0);
    expect(result[0]).toBe(110);
    expect(result[1]).toBeCloseTo(60 * (1 - 10 / 79));
  });

  it('keeps every buyer when all of them downgrade', () => {
    const result = shiftDemand(tiers, base, -1, 1);
    expect(result[0] + result[1] + result[2]).toBeCloseTo(200);
  });

  it('lets fewer buyers downgrade into a tier whose own price also went up', () => {
    const uniform = tiers.map((tier) => ({ ...tier, proposedPrice: tier.price * 1.1 }));
    const [starter, pro, enterprise] = shiftDemand(uniform, base, -1, 0.25);
    expect(enterprise).toBeCloseTo(30 * 0.9);
    expect(pro).toBeCloseTo(60 * 0.9 + 0.25 * 3 * 0.9);
    expect(starter).toBeCloseTo(110 * 0.9 + 0.25 * 6 * 0.9);
  });

  it('leaves nobody to downgrade into a tier that is itself priced out of reach', () => {
    const steep = [
      { price: 29, proposedPrice: 90 },
      { price: 79, proposedPrice: 250 },
      { price: 199, proposedPrice: 700 },
    ];
    expect(shiftDemand(steep, base, -1, 0.25)).toEqual([0, 0, 0]);
  });

  it('never sends more downgraders than were lost, even to a discounted tier', () => {
    const mixed = [
      { price: 29, proposedPrice: 14.5 },
      { price: 79, proposedPrice: 89 },
    ];
    const lost = 60 * (10 / 79);
    const [starter] = shiftDemand(mixed, [110, 60], -1, 1);
    expect(starter).toBeCloseTo(110 * 1.5 + lost);
  });

  it('pulls part of a price cut gain from the next cheaper tier', () => {
    const cut = [
      { price: 29, proposedPrice: 29 },
      { price: 79, proposedPrice: 71.1 },
    ];
    const [starter, pro] = shiftDemand(cut, [110, 60], -1, 0.25);
    expect(pro).toBeCloseTo(66);
    expect(starter).toBeCloseTo(110 - 0.25 * 6);
  });

  it('never pulls more upgrades than the cheaper tier has', () => {
    const cut = [
      { price: 10, proposedPrice: 10 },
      { price: 100, proposedPrice: 10 },
    ];
    const [cheap, premium] = shiftDemand(cut, [1, 100], -3, 1);
    expect(cheap).toBe(0);
    expect(premium).toBeCloseTo(100 * (1 + 3 * 0.9));
  });

  it('orders tiers by current price, not by position', () => {
    const reversed = [
      { price: 79, proposedPrice: 89 },
      { price: 29, proposedPrice: 29 },
    ];
    const [pro, starter] = shiftDemand(reversed, [60, 110], -1, 0.25);
    expect(starter).toBeCloseTo(110 + 0.25 * 60 * (10 / 79));
    expect(pro).toBeCloseTo(60 * (1 - 10 / 79));
  });
});

describe('unit economics helpers', () => {
  it('sums a geometric series, including the ratio 1 case', () => {
    expect(geometricSum(0.5, 3)).toBeCloseTo(1.75);
    expect(geometricSum(1, 60)).toBe(60);
    expect(geometricSum(0.9, 0)).toBe(0);
  });

  it('caps lifetime value so zero churn stays finite', () => {
    expect(lifetimeGrossProfit(100, 20, 0, 0)).toBeCloseTo(80 * LIFETIME_CAP_MONTHS);
  });

  it('approaches margin over churn when churn is high enough for the cap not to bind', () => {
    expect(lifetimeGrossProfit(100, 20, 0.2, 0)).toBeCloseTo(80 / 0.2, 2);
  });

  it('stays finite when expansion outpaces churn', () => {
    const value = lifetimeGrossProfit(100, 20, 0.01, 0.03);
    expect(Number.isFinite(value)).toBe(true);
    expect(value).toBeGreaterThan(lifetimeGrossProfit(100, 20, 0.01, 0));
  });

  it('reports payback as never when a customer earns no gross profit', () => {
    expect(cacPaybackMonths(300, 0)).toBe(Infinity);
    expect(cacPaybackMonths(300, -5)).toBe(Infinity);
    expect(cacPaybackMonths(Infinity, 50)).toBe(Infinity);
    expect(cacPaybackMonths(300, 50)).toBe(6);
    expect(cacPaybackMonths(0, 50)).toBe(0);
  });

  it('handles free and impossible acquisition in LTV to CAC', () => {
    expect(ltvToCacRatio(900, 300)).toBe(3);
    expect(ltvToCacRatio(900, 0)).toBe(Infinity);
    expect(ltvToCacRatio(0, 0)).toBe(0);
    expect(ltvToCacRatio(900, Infinity)).toBe(0);
  });
});

describe('simulate: current plan', () => {
  const { current, acquisitionSpend, currentProjection } = simulate(unchanged());

  it('matches the hand calculation for the default inputs', () => {
    expect(current.newCustomersPerMonth).toBeCloseTo(200);
    expect(current.conversionRate).toBeCloseTo(0.08);
    expect(current.arpu).toBeCloseTo(69.5);
    expect(current.costToServe).toBeCloseTo(13.9);
    expect(current.cac).toBeCloseTo(320);
    expect(acquisitionSpend).toBeCloseTo(64_000);
    expect(current.cacPaybackMonths).toBeCloseTo(320 / 55.6);
    expect(current.ltv).toBeCloseTo((55.6 * (1 - 0.96 ** 60)) / 0.04, 6);
    expect(current.ltvToCac).toBeCloseTo(current.ltv / 320);
  });

  it('takes gross margin from the input, not from CAC', () => {
    expect(current.grossMargin).toBeCloseTo(0.8);
    const expensive = simulate(unchanged({ cac: 5000 })).current;
    expect(expensive.grossMargin).toBeCloseTo(0.8);
    expect(expensive.ltv).toBeCloseTo(current.ltv);
  });

  it('projects customers and MRR month by month', () => {
    expect(currentProjection).toHaveLength(12);
    expect(currentProjection[0].customers).toBeCloseTo(400 * 0.96 + 200);
    expect(currentProjection[0].mrr).toBeCloseTo((400 * 0.96 + 200) * 69.5);
    expect(currentProjection[0].grossProfit).toBeCloseTo((400 * 0.96 + 200) * 55.6);
    expect(currentProjection[1].customers).toBeCloseTo((400 * 0.96 + 200) * 0.96 + 200);
    expect(currentProjection[11].cumulativeRevenue).toBeCloseTo(
      currentProjection.reduce((total, point) => total + point.mrr, 0),
    );
  });

  it('starts the projection from existing customers', () => {
    const fromZero = simulate(unchanged({ existingCustomers: 0 })).currentProjection;
    expect(fromZero[0].customers).toBeCloseTo(200);
  });

  it('keeps LTV finite and payback meaningful at zero churn', () => {
    const noChurn = simulate(unchanged({ churnRate: 0 })).current;
    expect(noChurn.ltv).toBeCloseTo(55.6 * 60);
    expect(noChurn.cacPaybackMonths).toBeCloseTo(320 / 55.6);
  });

  it('reports no acquisition cost as an infinite ratio and instant payback', () => {
    const free = simulate(unchanged({ cac: 0 })).current;
    expect(free.ltvToCac).toBe(Infinity);
    expect(free.cacPaybackMonths).toBe(0);
  });

  it('reports payback as never at zero gross margin', () => {
    expect(simulate(unchanged({ grossMargin: 0 })).current.cacPaybackMonths).toBe(Infinity);
  });
});

describe('simulate: proposed plan', () => {
  it('equals the current plan when nothing changes', () => {
    const run = simulate(unchanged());
    expect(run.proposed).toEqual(run.current);
    expect(run.comparison.delta.grossProfit).toBe(0);
    expect(run.comparison.delta.mrrPct).toBe(0);
  });

  it('matches the hand calculation for the default proposal (Pro from $79 to $89)', () => {
    const { proposed } = simulate(defaultInputs());
    const lost = 60 * (10 / 79);
    const starter = 110 + 0.25 * lost;
    const pro = 60 - lost;
    const total = starter + pro + 30;

    expect(proposed.newCustomersPerMonth).toBeCloseTo(total);
    expect(proposed.conversionRate).toBeCloseTo(total / 2500);
    expect(proposed.newMrrPerMonth).toBeCloseTo(starter * 29 + pro * 89 + 30 * 199);
    expect(proposed.tiers.map((tier) => tier.newCustomers)).toEqual([
      expect.closeTo(starter),
      expect.closeTo(pro),
      expect.closeTo(30),
    ]);
  });

  it('holds acquisition spend constant, so CAC rises when conversion falls', () => {
    const { current, proposed, acquisitionSpend } = simulate(defaultInputs());
    expect(proposed.cac).toBeGreaterThan(current.cac);
    expect(proposed.cac * proposed.newCustomersPerMonth).toBeCloseTo(acquisitionSpend);
  });

  it('holds cost to serve constant, so a price increase lifts gross margin', () => {
    const { current, proposed } = simulate(singleTier(125));
    expect(current.grossMargin).toBeCloseTo(0.8);
    expect(proposed.costToServe).toBeCloseTo(20);
    expect(proposed.grossMargin).toBeCloseTo(105 / 125);
  });

  it('loses revenue on a price increase at unit elasticity', () => {
    const { current, proposed } = simulate(singleTier(110));
    expect(proposed.newMrrPerMonth).toBeCloseTo(current.newMrrPerMonth * 1.1 * 0.9);
  });

  it('gains revenue on a price increase when demand is inelastic', () => {
    const { current, proposed } = simulate(singleTier(110, { elasticity: -0.5 }));
    expect(proposed.newMrrPerMonth).toBeCloseTo(current.newMrrPerMonth * 1.1 * 0.95);
    expect(proposed.newMrrPerMonth).toBeGreaterThan(current.newMrrPerMonth);
  });

  it('gains revenue on a price cut when demand is elastic', () => {
    const { current, proposed } = simulate(singleTier(90, { elasticity: -2 }));
    expect(proposed.newMrrPerMonth).toBeCloseTo(current.newMrrPerMonth * 0.9 * 1.2);
  });

  it('never converts more signups than there are', () => {
    const { proposed } = simulate(singleTier(10, { conversionRate: 0.5, elasticity: -3 }));
    expect(proposed.conversionRate).toBeCloseTo(1);
    expect(proposed.newCustomersPerMonth).toBeCloseTo(1000);
  });

  it('has nothing to average when there are no signups at all', () => {
    const { current } = simulate(unchanged({ leadsPerMonth: 0 }));
    expect(current.newCustomersPerMonth).toBe(0);
    expect(current.cac).toBeNaN();
    expect(current.cacPaybackMonths).toBeNaN();
  });

  it('reports no buyers and no CAC when the price drives everyone away', () => {
    const { proposed } = simulate(singleTier(250));
    expect(proposed.newCustomersPerMonth).toBe(0);
    expect(proposed.cac).toBe(Infinity);
    expect(proposed.cacPaybackMonths).toBe(Infinity);
    // Averages over zero customers are undefined, not zero.
    expect(proposed.arpu).toBeNaN();
    expect(proposed.grossMargin).toBeNaN();
    expect(proposed.ltv).toBeNaN();
    expect(proposed.ltvToCac).toBeNaN();
  });
});

describe('simulate: existing customers', () => {
  const increase = (overrides: Partial<PricingInputs>) =>
    simulate(
      unchanged({
        tiers: defaultInputs().tiers.map((tier) => ({ ...tier, proposedPrice: tier.price * 1.1 })),
        ...overrides,
      }),
    );

  it('leaves existing customers on current prices by default', () => {
    const run = increase({ leadsPerMonth: 0 });
    expect(run.existingRetained).toBe(1);
    expect(run.proposedProjection[0].mrr).toBeCloseTo(run.currentProjection[0].mrr);
  });

  it('moves them to proposed prices and loses some when repricing is on', () => {
    const run = increase({ leadsPerMonth: 0, repriceExisting: true, existingElasticity: -0.5 });
    expect(run.existingRetained).toBeCloseTo(0.95);
    expect(run.proposedProjection[0].customers).toBeCloseTo(400 * 0.95 * 0.96);
    expect(run.proposedProjection[0].mrr).toBeCloseTo(400 * 0.95 * 0.96 * 69.5 * 1.1);
  });

  it('does not add existing customers when repricing down', () => {
    const run = simulate(
      unchanged({
        tiers: defaultInputs().tiers.map((tier) => ({ ...tier, proposedPrice: tier.price * 0.9 })),
        leadsPerMonth: 0,
        repriceExisting: true,
      }),
    );
    expect(run.existingRetained).toBe(1);
    expect(run.proposedProjection[0].mrr).toBeCloseTo(run.currentProjection[0].mrr * 0.9);
  });
});

describe('simulate: annual billing and expansion', () => {
  it('discounts realized price and lowers churn for annual customers', () => {
    const { current } = simulate(unchanged({ annualShare: 0.5, annualDiscount: 0.2 }));
    expect(current.arpu).toBeCloseTo(69.5 * 0.9);
    expect(current.churnRate).toBeCloseTo(0.04 * 0.75);
    expect(current.grossMargin).toBeCloseTo(0.8);
  });

  it('compares proposed annual terms against current ones', () => {
    const run = simulate(unchanged({ proposedAnnualShare: 0.5, proposedAnnualDiscount: 0.2 }));
    expect(run.proposed.arpu).toBeCloseTo(69.5 * 0.9);
    expect(run.proposed.costToServe).toBeCloseTo(13.9);
    expect(run.proposed.churnRate).toBeCloseTo(0.03);
    expect(run.proposed.conversionRate).toBeCloseTo(run.current.conversionRate);
  });

  it('grows revenue per retained customer with expansion', () => {
    const flat = simulate(unchanged({ leadsPerMonth: 0 })).currentProjection;
    const expanding = simulate(
      unchanged({ leadsPerMonth: 0, expansionRate: 0.02 }),
    ).currentProjection;
    expect(expanding[0].customers).toBeCloseTo(flat[0].customers);
    expect(expanding[0].mrr).toBeCloseTo(flat[0].mrr * 1.02);
    expect(expanding[11].mrr).toBeCloseTo(flat[11].mrr * 1.02 ** 12);
  });
});

describe('findBreakEven', () => {
  it('has nothing to report when prices do not change', () => {
    expect(findBreakEven(unchanged())).toEqual({ kind: 'no-effect' });
  });

  it('matches the textbook break-even for a price increase', () => {
    // A 10% increase at 80% margin breaks even at a volume loss of 0.1 / (0.8 + 0.1).
    const result = findBreakEven(singleTier(110));
    expect(result.kind).toBe('better-if-weaker');
    if (result.kind !== 'better-if-weaker') return;
    expect(result.elasticity).toBeCloseTo(-1 / 0.9, 6);
    expect(result.conversionChange).toBeCloseTo(-0.1 / 0.9, 6);
    expect(result.conversionRate).toBeCloseTo(0.1 * (1 - 0.1 / 0.9), 6);
  });

  it('matches the textbook break-even for a price cut', () => {
    // A 10% cut at 80% margin needs a volume gain of 0.1 / (0.8 - 0.1).
    const result = findBreakEven(singleTier(90));
    expect(result.kind).toBe('better-if-stronger');
    if (result.kind !== 'better-if-stronger') return;
    expect(result.elasticity).toBeCloseTo(-1 / 0.7, 6);
    expect(result.conversionChange).toBeCloseTo(0.1 / 0.7, 6);
  });

  it('does not depend on the elasticity the user assumed', () => {
    const weak = findBreakEven(singleTier(110, { elasticity: -0.2 }));
    const strong = findBreakEven(singleTier(110, { elasticity: -2.5 }));
    expect(weak).toEqual(strong);
  });

  it('says so when a cut cannot pay off inside the search range', () => {
    // At 10% margin a 20% cut sells below cost, so no amount of volume helps.
    expect(findBreakEven(singleTier(80, { grossMargin: 0.1 }))).toEqual({ kind: 'always-worse' });
  });

  it('flags a change that elasticity cannot affect', () => {
    const annualOnly = unchanged({ proposedAnnualShare: 0.5, proposedAnnualDiscount: 0.3 });
    expect(findBreakEven(annualOnly)).toEqual({ kind: 'insensitive', better: false });
  });

  it('has nothing to report when there is no revenue at all', () => {
    expect(findBreakEven(singleTier(110, { leadsPerMonth: 0 }))).toEqual({ kind: 'no-effect' });
  });
});

describe('buildSensitivity', () => {
  it('includes the assumed elasticity exactly once, in order', () => {
    const rows = buildSensitivity(singleTier(110, { elasticity: -1.2 }));
    expect(rows.map((row) => row.elasticity)).toEqual([0, -0.5, -1, -1.2, -1.5, -2, -3]);
    expect(rows.filter((row) => row.isAssumed).map((row) => row.elasticity)).toEqual([-1.2]);
  });

  it('does not duplicate a preset elasticity', () => {
    const rows = buildSensitivity(singleTier(110, { elasticity: -1 }));
    expect(rows).toHaveLength(6);
    expect(rows.find((row) => row.isAssumed)?.elasticity).toBe(-1);
  });

  it('shows a price increase paying off less as elasticity strengthens', () => {
    const deltas = buildSensitivity(singleTier(110)).map((row) => row.grossProfitDelta);
    expect(deltas[0]).toBeGreaterThan(0);
    expect(deltas.at(-1)).toBeLessThan(0);
    expect(deltas).toEqual([...deltas].sort((a, b) => b - a));
  });
});

describe('buildPriceSweep', () => {
  it('finds the profit-maximising uniform change for linear demand', () => {
    // Maximising (1 + e*d)(margin + d) gives d = -(1 + e*margin) / (2e).
    expect(buildPriceSweep(singleTier(100)).peak.change).toBeCloseTo(0.1);
    expect(buildPriceSweep(singleTier(100, { elasticity: -2 })).peak.change).toBeCloseTo(-0.15);
  });

  it('is zero at no change and ignores the proposed prices already entered', () => {
    const sweep = buildPriceSweep(singleTier(140));
    const noChange = sweep.points.find((point) => point.change === 0);
    expect(noChange?.grossProfitDelta).toBeCloseTo(0);
    expect(sweep.points).toHaveLength(81);
  });

  it('flags a peak that sits on the edge of the tested range', () => {
    const sweep = buildPriceSweep(singleTier(100, { elasticity: -0.2 }));
    expect(sweep.peak.change).toBeCloseTo(0.5);
    expect(sweep.peakAtEdge).toBe(true);
    expect(buildPriceSweep(singleTier(100)).peakAtEdge).toBe(false);
  });
});

describe('sanitizeInputs', () => {
  it('returns the defaults for anything that is not an object', () => {
    expect(sanitizeInputs(null)).toEqual(defaultInputs());
    expect(sanitizeInputs('nope')).toEqual(defaultInputs());
    expect(sanitizeInputs([1, 2])).toEqual(defaultInputs());
  });

  it('keeps valid values and round trips the defaults', () => {
    expect(sanitizeInputs(defaultInputs())).toEqual(defaultInputs());
    expect(sanitizeInputs({ churnRate: 0.1 }).churnRate).toBe(0.1);
  });

  it('clamps out-of-range numbers and rejects non-numbers', () => {
    const cleaned = sanitizeInputs({
      conversionRate: 7,
      churnRate: -1,
      elasticity: 2,
      existingElasticity: -40,
      cac: Number.NaN,
      leadsPerMonth: '2500',
      horizonMonths: 17,
      repriceExisting: 'yes',
    });
    expect(cleaned.conversionRate).toBe(1);
    expect(cleaned.churnRate).toBe(0);
    expect(cleaned.elasticity).toBe(0);
    expect(cleaned.existingElasticity).toBe(-3);
    expect(cleaned.cac).toBe(320);
    expect(cleaned.leadsPerMonth).toBe(2500);
    expect(cleaned.horizonMonths).toBe(12);
    expect(cleaned.repriceExisting).toBe(false);
  });

  it('repairs tiers: caps the count, fixes ids and defaults the proposed price', () => {
    const tiers = Array.from({ length: 12 }, () => ({ id: 'same', name: 'T', price: 10 }));
    const cleaned = sanitizeInputs({ tiers }).tiers;
    expect(cleaned).toHaveLength(8);
    expect(new Set(cleaned.map((tier) => tier.id)).size).toBe(8);
    expect(cleaned[0].proposedPrice).toBe(10);
    expect(cleaned[0].share).toBe(0);
  });

  it('falls back to the default tiers when the list is empty or malformed', () => {
    expect(sanitizeInputs({ tiers: [] }).tiers).toEqual(defaultInputs().tiers);
    expect(sanitizeInputs({ tiers: 'x' }).tiers).toEqual(defaultInputs().tiers);
  });
});

describe('computeModel', () => {
  it('flags whether the proposal differs from current pricing', () => {
    expect(computeModel(unchanged()).hasChange).toBe(false);
    expect(computeModel(defaultInputs()).hasChange).toBe(true);
    expect(computeModel(unchanged({ proposedAnnualShare: 0.4 })).hasChange).toBe(true);
  });

  it('produces only finite projections for hostile inputs', () => {
    const model = computeModel({
      ...defaultInputs(),
      churnRate: 0,
      expansionRate: 0.25,
      conversionRate: 1,
      grossMargin: 0,
      cac: 0,
      horizonMonths: 36,
      tiers: [{ id: 'a', name: '', price: 0, proposedPrice: 500, share: 0 }],
    });
    for (const point of [...model.currentProjection, ...model.proposedProjection]) {
      expect(Object.values(point).every((value) => Number.isFinite(value))).toBe(true);
    }
    expect(model.proposed.tiers[0].name).toBe('Tier 1');
  });
});
