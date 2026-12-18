/**
 * Pricing model for the simulator.
 *
 * The model compares the prices charged today (the "current" plan) with a set of
 * "proposed" prices, under explicit assumptions about how buyers respond.
 * Everything in this file is a pure function with no UI or framework imports,
 * so the maths can be unit tested on its own. The README explains each assumption.
 */

/** Customer lifetime is capped so LTV stays finite at very low churn. */
export const LIFETIME_CAP_MONTHS = 60;
export const HORIZON_OPTIONS = [12, 24, 36] as const;
export const MAX_TIERS = 8;
/** Strongest elasticity a user can assume. */
export const MIN_ELASTICITY = -3;
/** The break-even search looks a little further than the input range. */
export const BREAK_EVEN_SEARCH_LIMIT = -5;

const MAX_PRICE = 1_000_000;
const MAX_COUNT = 1_000_000_000;
const MAX_SHARE = 100;
const MAX_NAME_LENGTH = 40;
const MAX_EXPANSION_RATE = 0.25;

export type PricingTier = {
  id: string;
  name: string;
  /** Monthly list price charged today. */
  price: number;
  /** Monthly list price being evaluated. */
  proposedPrice: number;
  /** Weight of this tier in the mix of new customers at current prices. Rescaled to total 1. */
  share: number;
};

export type PricingInputs = {
  tiers: PricingTier[];

  /** New signups or trials per month. Held constant between plans. */
  leadsPerMonth: number;
  /** Share of signups that become paying customers at current prices (0 to 1). */
  conversionRate: number;
  /** Paying customers today. Assumed to be spread across tiers like new customers. */
  existingCustomers: number;

  /** Monthly customer churn (0 to 1). */
  churnRate: number;
  /** Monthly revenue growth per retained customer from upsells (0 or more). */
  expansionRate: number;
  /** Blended customer acquisition cost at current prices. */
  cac: number;
  /** Gross margin at current prices (0 to 1). Sets a fixed cost to serve per customer. */
  grossMargin: number;

  /** Price elasticity of new-customer demand, measured at current prices (0 or negative). */
  elasticity: number;
  /** Share of buyers priced out of a tier who take the next cheaper tier instead of leaving. */
  downgradeShare: number;
  /** When true, existing customers move to proposed prices instead of keeping current ones. */
  repriceExisting: boolean;
  /** Elasticity of existing customers when they are repriced (0 or negative). */
  existingElasticity: number;

  /** Share of customers on annual billing, and the discount they get, today. */
  annualShare: number;
  annualDiscount: number;
  /** The same two levers under the proposed plan. */
  proposedAnnualShare: number;
  proposedAnnualDiscount: number;
  /** Relative churn reduction for customers on annual billing (0 to 1). */
  annualChurnReduction: number;

  /** Projection length in months. One of HORIZON_OPTIONS. */
  horizonMonths: number;
};

export type TierOutcome = {
  id: string;
  name: string;
  listPrice: number;
  /** List price after the blended annual discount. */
  realizedPrice: number;
  /** Monthly cost to serve one customer on this tier. */
  costToServe: number;
  /** Share of this plan's new customers. */
  share: number;
  newCustomers: number;
  newMrr: number;
};

/**
 * Per-customer figures (arpu, costToServe, grossMargin, ltv, ltvToCac) are NaN
 * for a plan that wins no new customers. They are undefined there, and a zero
 * would read as a real value.
 */
export type PlanMetrics = {
  conversionRate: number;
  newCustomersPerMonth: number;
  newMrrPerMonth: number;
  /** Average monthly revenue per new customer. */
  arpu: number;
  /** Average monthly cost to serve a new customer. */
  costToServe: number;
  grossMargin: number;
  churnRate: number;
  /** Infinity when acquisition spend buys no customers. */
  cac: number;
  /** Lifetime gross profit per new customer, capped at LIFETIME_CAP_MONTHS. */
  ltv: number;
  /** Infinity when there is no acquisition cost. */
  ltvToCac: number;
  /** Infinity when a customer never earns back their acquisition cost. */
  cacPaybackMonths: number;
  tiers: TierOutcome[];
};

export type ProjectionPoint = {
  month: number;
  customers: number;
  mrr: number;
  grossProfit: number;
  cumulativeRevenue: number;
  cumulativeGrossProfit: number;
};

export type PlanTotals = {
  mrrAtHorizon: number;
  customersAtHorizon: number;
  cumulativeRevenue: number;
  cumulativeGrossProfit: number;
};

export type Comparison = {
  horizonMonths: number;
  current: PlanTotals;
  proposed: PlanTotals;
  /** Proposed minus current. The Pct fields are relative to current. */
  delta: {
    mrr: number;
    mrrPct: number;
    customers: number;
    customersPct: number;
    revenue: number;
    revenuePct: number;
    grossProfit: number;
    grossProfitPct: number;
  };
};

export type Simulation = {
  current: PlanMetrics;
  proposed: PlanMetrics;
  /** Monthly acquisition spend, identical under both plans. */
  acquisitionSpend: number;
  /** Share of existing customers kept after repricing. 1 when they are grandfathered. */
  existingRetained: number;
  currentProjection: ProjectionPoint[];
  proposedProjection: ProjectionPoint[];
  comparison: Comparison;
};

export type BreakEven =
  /** Nothing differs between the plans, or there is no revenue to compare. */
  | { kind: 'no-effect' }
  /** The plans differ, but not in a way elasticity touches (annual terms only). */
  | { kind: 'insensitive'; better: boolean }
  /** Same verdict at every elasticity in the search range. */
  | { kind: 'always-better' }
  | { kind: 'always-worse' }
  /** The verdict flips at `elasticity`. `conversionRate` is the proposed conversion there. */
  | {
      kind: 'better-if-weaker' | 'better-if-stronger';
      elasticity: number;
      conversionRate: number;
      /** Break-even conversion relative to current conversion, for example -0.11. */
      conversionChange: number;
    };

export type SensitivityRow = {
  elasticity: number;
  /** True for the row that matches the user's own assumption. */
  isAssumed: boolean;
  conversionRate: number;
  newCustomersPerMonth: number;
  mrrAtHorizon: number;
  mrrDeltaPct: number;
  grossProfitDelta: number;
  grossProfitDeltaPct: number;
};

export type SweepPoint = {
  /** Uniform change applied to every current list price, for example 0.1 for +10%. */
  change: number;
  grossProfitDelta: number;
  revenueDelta: number;
};

export type PriceSweep = {
  points: SweepPoint[];
  /** The tested change with the highest gross profit. */
  peak: SweepPoint;
  /** True when the best tested change is the first or last one, so the real peak may lie beyond. */
  peakAtEdge: boolean;
};

export type ModelResult = Simulation & {
  inputs: PricingInputs;
  /** True when the proposed plan differs from the current one in price or annual terms. */
  hasChange: boolean;
  breakEven: BreakEven;
  sensitivity: SensitivityRow[];
  sweep: PriceSweep;
};

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

const relativeDelta = (current: number, proposed: number): number => {
  if (current !== 0) return (proposed - current) / Math.abs(current);
  if (proposed === 0) return 0;
  return proposed > 0 ? Infinity : -Infinity;
};

/* ---------------------------------------------------------------- inputs */

export const defaultInputs = (): PricingInputs => ({
  tiers: [
    { id: 'tier-1', name: 'Starter', price: 29, proposedPrice: 29, share: 0.55 },
    { id: 'tier-2', name: 'Pro', price: 79, proposedPrice: 89, share: 0.3 },
    { id: 'tier-3', name: 'Enterprise', price: 199, proposedPrice: 199, share: 0.15 },
  ],
  leadsPerMonth: 2500,
  conversionRate: 0.08,
  existingCustomers: 400,
  churnRate: 0.04,
  expansionRate: 0,
  cac: 320,
  grossMargin: 0.8,
  elasticity: -1,
  downgradeShare: 0.25,
  repriceExisting: false,
  existingElasticity: -0.3,
  annualShare: 0,
  annualDiscount: 0,
  proposedAnnualShare: 0,
  proposedAnnualDiscount: 0,
  annualChurnReduction: 0.5,
  horizonMonths: 12,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toNumber = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? clamp(value, min, max) : fallback;

const sanitizeTiers = (value: unknown, fallback: PricingTier[]): PricingTier[] => {
  if (!Array.isArray(value) || value.length === 0) return fallback;
  const seen = new Set<string>();

  return value.slice(0, MAX_TIERS).map((entry: unknown, index) => {
    const record = isRecord(entry) ? entry : {};
    const price = toNumber(record.price, 0, 0, MAX_PRICE);

    let id =
      typeof record.id === 'string' && record.id !== '' && record.id.length <= MAX_NAME_LENGTH
        ? record.id
        : `tier-${index + 1}`;
    for (let suffix = 2; seen.has(id); suffix += 1) id = `tier-${index + 1}-${suffix}`;
    seen.add(id);

    return {
      id,
      name:
        typeof record.name === 'string'
          ? record.name.slice(0, MAX_NAME_LENGTH)
          : `Tier ${index + 1}`,
      price,
      proposedPrice: toNumber(record.proposedPrice, price, 0, MAX_PRICE),
      share: toNumber(record.share, 0, 0, MAX_SHARE),
    };
  });
};

/**
 * Turns anything (a share link, saved state, a half-typed form) into valid inputs.
 * Unknown or out-of-range values fall back to the defaults or are clamped.
 */
export const sanitizeInputs = (value: unknown): PricingInputs => {
  const defaults = defaultInputs();
  const record = isRecord(value) ? value : {};
  const horizon = toNumber(record.horizonMonths, defaults.horizonMonths, 1, 120);

  return {
    tiers: sanitizeTiers(record.tiers, defaults.tiers),
    leadsPerMonth: toNumber(record.leadsPerMonth, defaults.leadsPerMonth, 0, MAX_COUNT),
    conversionRate: toNumber(record.conversionRate, defaults.conversionRate, 0, 1),
    existingCustomers: toNumber(record.existingCustomers, defaults.existingCustomers, 0, MAX_COUNT),
    churnRate: toNumber(record.churnRate, defaults.churnRate, 0, 1),
    expansionRate: toNumber(record.expansionRate, defaults.expansionRate, 0, MAX_EXPANSION_RATE),
    cac: toNumber(record.cac, defaults.cac, 0, MAX_PRICE),
    grossMargin: toNumber(record.grossMargin, defaults.grossMargin, 0, 1),
    elasticity: toNumber(record.elasticity, defaults.elasticity, MIN_ELASTICITY, 0),
    downgradeShare: toNumber(record.downgradeShare, defaults.downgradeShare, 0, 1),
    repriceExisting:
      typeof record.repriceExisting === 'boolean'
        ? record.repriceExisting
        : defaults.repriceExisting,
    existingElasticity: toNumber(
      record.existingElasticity,
      defaults.existingElasticity,
      MIN_ELASTICITY,
      0,
    ),
    annualShare: toNumber(record.annualShare, defaults.annualShare, 0, 1),
    annualDiscount: toNumber(record.annualDiscount, defaults.annualDiscount, 0, 1),
    proposedAnnualShare: toNumber(record.proposedAnnualShare, defaults.proposedAnnualShare, 0, 1),
    proposedAnnualDiscount: toNumber(
      record.proposedAnnualDiscount,
      defaults.proposedAnnualDiscount,
      0,
      1,
    ),
    annualChurnReduction: toNumber(
      record.annualChurnReduction,
      defaults.annualChurnReduction,
      0,
      1,
    ),
    horizonMonths: (HORIZON_OPTIONS as readonly number[]).includes(horizon)
      ? horizon
      : defaults.horizonMonths,
  };
};

/** Display name for a tier, with a fallback for a blank name. */
export const tierLabel = (tier: Pick<PricingTier, 'name'>, index: number): string =>
  tier.name.trim() || `Tier ${index + 1}`;

/** Rescales share weights so they total 1. All-zero weights become an even split. */
export const normalizeShares = (shares: number[]): number[] => {
  if (shares.length === 0) return [];
  const cleaned = shares.map((share) => (Number.isFinite(share) && share > 0 ? share : 0));
  const total = sum(cleaned);
  if (total <= 0) return cleaned.map(() => 1 / cleaned.length);
  return cleaned.map((share) => share / total);
};

/** Change from current to proposed price as a fraction of current. Infinity for free to paid. */
export const relativePriceChange = (current: number, proposed: number): number => {
  if (current > 0) return (proposed - current) / current;
  return proposed > 0 ? Infinity : 0;
};

/**
 * The single price change shared by every tier, or null when tiers move by
 * different amounts. Tiers that are free today are ignored.
 */
export const uniformPriceChange = (
  tiers: Pick<PricingTier, 'price' | 'proposedPrice'>[],
): number | null => {
  const changes = tiers
    .filter((tier) => tier.price > 0)
    .map((tier) => relativePriceChange(tier.price, tier.proposedPrice));
  if (changes.length === 0) return null;
  // Half a percentage point of slack absorbs rounding proposed prices to cents.
  return changes.every((change) => Math.abs(change - changes[0]) < 0.005) ? changes[0] : null;
};

const pricingDiffers = (inputs: PricingInputs): boolean =>
  inputs.tiers.some((tier) => Math.abs(tier.proposedPrice - tier.price) > 1e-9) ||
  Math.abs(
    inputs.proposedAnnualShare * inputs.proposedAnnualDiscount -
      inputs.annualShare * inputs.annualDiscount,
  ) > 1e-12 ||
  Math.abs(inputs.proposedAnnualShare - inputs.annualShare) * inputs.annualChurnReduction > 1e-12;

/* ---------------------------------------------------------------- demand */

/**
 * Linear demand around the current price: with elasticity -1, a 10% price
 * increase removes 10% of volume and a 10% cut adds 10%. Volume cannot go
 * below zero.
 */
export const demandMultiplier = (relativeChange: number, elasticity: number): number => {
  if (relativeChange === 0 || elasticity === 0) return 1;
  if (relativeChange === Infinity) return 0;
  return Math.max(0, 1 + elasticity * relativeChange);
};

/**
 * New-customer volume per tier at proposed prices.
 *
 * Each tier first responds to its own price change. Then `downgradeShare` of
 * the buyers a tier loses move to the next cheaper tier instead of leaving.
 * They meet that tier's proposed price too: if it also went up, fewer of them
 * take it. A price cut works in reverse: the same share of the buyers it adds
 * are upgrades pulled from the next cheaper tier, not net new customers.
 * "Next cheaper" follows current prices, which is the order of the lineup.
 */
export const shiftDemand = (
  tiers: Pick<PricingTier, 'price' | 'proposedPrice'>[],
  baseVolumes: number[],
  elasticity: number,
  downgradeShare: number,
): number[] => {
  const multipliers = tiers.map((tier) =>
    demandMultiplier(relativePriceChange(tier.price, tier.proposedPrice), elasticity),
  );
  const own = tiers.map((_, index) => baseVolumes[index] * multipliers[index]);
  const result = own.slice();
  const order = tiers
    .map((_, index) => index)
    .sort((a, b) => tiers[a].price - tiers[b].price || a - b);

  for (let rank = 1; rank < order.length; rank += 1) {
    const upper = order[rank];
    const lower = order[rank - 1];
    const change = own[upper] - baseVolumes[upper];
    if (change < 0) {
      // Capped at 1 so a cheaper lower tier never attracts more downgraders than were lost.
      result[lower] += downgradeShare * -change * Math.min(1, multipliers[lower]);
    } else if (change > 0) {
      result[lower] -= Math.min(downgradeShare * change, own[lower]);
    }
  }

  return result;
};

/* ------------------------------------------------------- unit economics */

/** Sum of 1 + r + r^2 + ... for `terms` terms. */
export const geometricSum = (ratio: number, terms: number): number => {
  if (terms <= 0) return 0;
  if (Math.abs(ratio - 1) < 1e-12) return terms;
  return (1 - ratio ** terms) / (1 - ratio);
};

/**
 * Gross profit from one customer over their lifetime, capped at `months`.
 * Revenue shrinks with churn and grows with expansion. Cost to serve only
 * shrinks with churn.
 */
export const lifetimeGrossProfit = (
  arpu: number,
  costToServe: number,
  churnRate: number,
  expansionRate: number,
  months: number = LIFETIME_CAP_MONTHS,
): number =>
  arpu * geometricSum((1 - churnRate) * (1 + expansionRate), months) -
  costToServe * geometricSum(1 - churnRate, months);

/** Months of gross profit needed to earn back CAC. Infinity when it never happens. */
export const cacPaybackMonths = (cac: number, monthlyGrossProfit: number): number => {
  if (cac <= 0) return 0;
  if (cac === Infinity || monthlyGrossProfit <= 0) return Infinity;
  return cac / monthlyGrossProfit;
};

/** LTV divided by CAC. Infinity when acquisition is free. */
export const ltvToCacRatio = (ltv: number, cac: number): number => {
  if (cac === Infinity) return 0;
  if (cac <= 0) return ltv > 0 ? Infinity : 0;
  return ltv / cac;
};

type PlanArgs = {
  tiers: PricingTier[];
  volumes: number[];
  listPrices: number[];
  /** Realized price as a fraction of list price, after annual discounts. */
  priceFactor: number;
  costs: number[];
  leadsPerMonth: number;
  churnRate: number;
  expansionRate: number;
  acquisitionSpend: number;
};

const buildPlan = (args: PlanArgs): PlanMetrics => {
  const newCustomersPerMonth = sum(args.volumes);
  const tiers: TierOutcome[] = args.tiers.map((tier, index) => {
    const realizedPrice = args.listPrices[index] * args.priceFactor;
    const newCustomers = args.volumes[index];
    return {
      id: tier.id,
      name: tierLabel(tier, index),
      listPrice: args.listPrices[index],
      realizedPrice,
      costToServe: args.costs[index],
      share: newCustomersPerMonth > 0 ? newCustomers / newCustomersPerMonth : 0,
      newCustomers,
      newMrr: newCustomers * realizedPrice,
    };
  });

  const hasBuyers = newCustomersPerMonth > 0;
  const arpu = hasBuyers ? sum(tiers.map((tier) => tier.share * tier.realizedPrice)) : NaN;
  const costToServe = hasBuyers ? sum(tiers.map((tier) => tier.share * tier.costToServe)) : NaN;
  const ltv = lifetimeGrossProfit(arpu, costToServe, args.churnRate, args.expansionRate);

  let cac = NaN;
  if (hasBuyers) cac = args.acquisitionSpend / newCustomersPerMonth;
  else if (args.acquisitionSpend > 0) cac = Infinity;

  let payback = NaN;
  if (hasBuyers) payback = cacPaybackMonths(cac, arpu - costToServe);
  else if (args.acquisitionSpend > 0) payback = Infinity;

  return {
    conversionRate: args.leadsPerMonth > 0 ? newCustomersPerMonth / args.leadsPerMonth : 0,
    newCustomersPerMonth,
    newMrrPerMonth: sum(tiers.map((tier) => tier.newMrr)),
    arpu,
    costToServe,
    grossMargin: arpu > 0 ? (arpu - costToServe) / arpu : NaN,
    churnRate: args.churnRate,
    cac,
    ltv,
    ltvToCac: hasBuyers ? ltvToCacRatio(ltv, cac) : NaN,
    cacPaybackMonths: payback,
    tiers,
  };
};

/* ------------------------------------------------------------ projection */

type LegacyTier = { customers: number; price: number; costToServe: number };

type ProjectionArgs = {
  months: number;
  /** Customers who already pay today, by tier. */
  legacy: LegacyTier[];
  legacyChurnRate: number;
  /** Customers acquired from month 1 onwards. */
  newPerMonth: number;
  arpu: number;
  costToServe: number;
  churnRate: number;
  expansionRate: number;
};

/** Month by month MRR, customers and gross profit for one plan. */
export const projectRevenue = (args: ProjectionArgs): ProjectionPoint[] => {
  const points: ProjectionPoint[] = [];
  const legacyCustomers = args.legacy.map((tier) => tier.customers);
  let legacyGrowth = 1;
  let newCustomers = 0;
  let newMrr = 0;
  let cumulativeRevenue = 0;
  let cumulativeGrossProfit = 0;

  for (let month = 1; month <= args.months; month += 1) {
    legacyGrowth *= 1 + args.expansionRate;
    let legacyMrr = 0;
    let legacyCost = 0;
    let legacyCount = 0;
    args.legacy.forEach((tier, index) => {
      legacyCustomers[index] *= 1 - args.legacyChurnRate;
      legacyCount += legacyCustomers[index];
      legacyMrr += legacyCustomers[index] * tier.price * legacyGrowth;
      legacyCost += legacyCustomers[index] * tier.costToServe;
    });

    // Older cohorts shrink with churn and grow with expansion, then this month's cohort joins.
    newMrr =
      newMrr * (1 - args.churnRate) * (1 + args.expansionRate) + args.newPerMonth * args.arpu;
    newCustomers = newCustomers * (1 - args.churnRate) + args.newPerMonth;

    const mrr = legacyMrr + newMrr;
    const grossProfit = mrr - legacyCost - newCustomers * args.costToServe;
    cumulativeRevenue += mrr;
    cumulativeGrossProfit += grossProfit;

    points.push({
      month,
      customers: legacyCount + newCustomers,
      mrr,
      grossProfit,
      cumulativeRevenue,
      cumulativeGrossProfit,
    });
  }

  return points;
};

const totalsOf = (projection: ProjectionPoint[]): PlanTotals => {
  const last = projection.at(-1);
  return {
    mrrAtHorizon: last?.mrr ?? 0,
    customersAtHorizon: last?.customers ?? 0,
    cumulativeRevenue: last?.cumulativeRevenue ?? 0,
    cumulativeGrossProfit: last?.cumulativeGrossProfit ?? 0,
  };
};

/* ------------------------------------------------------------ simulation */

/**
 * Runs both plans end to end. Expects inputs that have been through
 * `sanitizeInputs`.
 */
export const simulate = (inputs: PricingInputs): Simulation => {
  const { tiers } = inputs;
  const shares = normalizeShares(tiers.map((tier) => tier.share));
  const baseNewCustomers = inputs.leadsPerMonth * inputs.conversionRate;
  const baseVolumes = shares.map((share) => baseNewCustomers * share);

  const shifted = shiftDemand(tiers, baseVolumes, inputs.elasticity, inputs.downgradeShare);
  const shiftedTotal = sum(shifted);
  // A deep price cut cannot convert more signups than there are.
  const overflow = shiftedTotal > inputs.leadsPerMonth ? inputs.leadsPerMonth / shiftedTotal : 1;
  const proposedVolumes = shifted.map((volume) => volume * overflow);

  const currentFactor = 1 - inputs.annualShare * inputs.annualDiscount;
  const proposedFactor = 1 - inputs.proposedAnnualShare * inputs.proposedAnnualDiscount;
  const currentChurn = inputs.churnRate * (1 - inputs.annualShare * inputs.annualChurnReduction);
  const proposedChurn =
    inputs.churnRate * (1 - inputs.proposedAnnualShare * inputs.annualChurnReduction);

  // Cost to serve is a dollar amount per customer, fixed at today's level. A price
  // change therefore moves gross margin, which a fixed margin percentage would hide.
  const costs = tiers.map((tier) => tier.price * currentFactor * (1 - inputs.grossMargin));

  // Spend follows signups, not customers, so it is the same under both plans and
  // CAC rises when the same spend converts fewer buyers.
  const acquisitionSpend = inputs.cac * baseNewCustomers;

  const shared = {
    tiers,
    costs,
    leadsPerMonth: inputs.leadsPerMonth,
    expansionRate: inputs.expansionRate,
    acquisitionSpend,
  };
  const current = buildPlan({
    ...shared,
    volumes: baseVolumes,
    listPrices: tiers.map((tier) => tier.price),
    priceFactor: currentFactor,
    churnRate: currentChurn,
  });
  const proposed = buildPlan({
    ...shared,
    volumes: proposedVolumes,
    listPrices: tiers.map((tier) => tier.proposedPrice),
    priceFactor: proposedFactor,
    churnRate: proposedChurn,
  });

  // Existing customers keep their billing terms. Repricing moves them to the proposed
  // list price in month 1, and those facing an increase may cancel on the spot.
  const retained = tiers.map((tier) =>
    inputs.repriceExisting
      ? clamp(
          demandMultiplier(
            Math.max(0, relativePriceChange(tier.price, tier.proposedPrice)),
            inputs.existingElasticity,
          ),
          0,
          1,
        )
      : 1,
  );
  const legacyBase: LegacyTier[] = tiers.map((tier, index) => ({
    customers: inputs.existingCustomers * shares[index],
    price: tier.price * currentFactor,
    costToServe: costs[index],
  }));
  const legacyProposed: LegacyTier[] = inputs.repriceExisting
    ? tiers.map((tier, index) => ({
        customers: legacyBase[index].customers * retained[index],
        price: tier.proposedPrice * currentFactor,
        costToServe: costs[index],
      }))
    : legacyBase;

  // A plan with no new customers has NaN averages. `|| 0` keeps them out of the projection.
  const currentProjection = projectRevenue({
    months: inputs.horizonMonths,
    legacy: legacyBase,
    legacyChurnRate: currentChurn,
    newPerMonth: current.newCustomersPerMonth,
    arpu: current.arpu || 0,
    costToServe: current.costToServe || 0,
    churnRate: currentChurn,
    expansionRate: inputs.expansionRate,
  });
  const proposedProjection = projectRevenue({
    months: inputs.horizonMonths,
    legacy: legacyProposed,
    legacyChurnRate: currentChurn,
    newPerMonth: proposed.newCustomersPerMonth,
    arpu: proposed.arpu || 0,
    costToServe: proposed.costToServe || 0,
    churnRate: proposedChurn,
    expansionRate: inputs.expansionRate,
  });

  const currentTotals = totalsOf(currentProjection);
  const proposedTotals = totalsOf(proposedProjection);

  return {
    current,
    proposed,
    acquisitionSpend,
    existingRetained: sum(shares.map((share, index) => share * retained[index])),
    currentProjection,
    proposedProjection,
    comparison: {
      horizonMonths: inputs.horizonMonths,
      current: currentTotals,
      proposed: proposedTotals,
      delta: {
        mrr: proposedTotals.mrrAtHorizon - currentTotals.mrrAtHorizon,
        mrrPct: relativeDelta(currentTotals.mrrAtHorizon, proposedTotals.mrrAtHorizon),
        customers: proposedTotals.customersAtHorizon - currentTotals.customersAtHorizon,
        customersPct: relativeDelta(
          currentTotals.customersAtHorizon,
          proposedTotals.customersAtHorizon,
        ),
        revenue: proposedTotals.cumulativeRevenue - currentTotals.cumulativeRevenue,
        revenuePct: relativeDelta(
          currentTotals.cumulativeRevenue,
          proposedTotals.cumulativeRevenue,
        ),
        grossProfit: proposedTotals.cumulativeGrossProfit - currentTotals.cumulativeGrossProfit,
        grossProfitPct: relativeDelta(
          currentTotals.cumulativeGrossProfit,
          proposedTotals.cumulativeGrossProfit,
        ),
      },
    },
  };
};

/* -------------------------------------------------------------- analysis */

const grossProfitDeltaAt = (inputs: PricingInputs, elasticity: number): number =>
  simulate({ ...inputs, elasticity }).comparison.delta.grossProfit;

/**
 * Finds the elasticity at which the proposed plan earns exactly as much gross
 * profit over the horizon as the current plan. Everything else stays as entered.
 */
export const findBreakEven = (inputs: PricingInputs): BreakEven => {
  if (!pricingDiffers(inputs)) return { kind: 'no-effect' };

  const steps = 100;
  const grid = Array.from({ length: steps + 1 }, (_, index) => {
    const elasticity = (BREAK_EVEN_SEARCH_LIMIT * index) / steps;
    return { elasticity, delta: grossProfitDeltaAt(inputs, elasticity) };
  });

  const scale = Math.abs(simulate(inputs).comparison.current.cumulativeGrossProfit);
  const tolerance = Math.max(scale, 1) * 1e-9;
  const signOf = (delta: number) => (Math.abs(delta) <= tolerance ? 0 : Math.sign(delta));
  const signs = grid.map((point) => signOf(point.delta));

  const baseSign = signs.find((sign) => sign !== 0);
  if (baseSign === undefined) return { kind: 'no-effect' };

  const deltas = grid.map((point) => point.delta);
  if (Math.max(...deltas) - Math.min(...deltas) <= tolerance) {
    return { kind: 'insensitive', better: baseSign > 0 };
  }

  const flip = signs.findIndex((sign) => sign === -baseSign);
  if (flip === -1) return { kind: baseSign > 0 ? 'always-better' : 'always-worse' };

  // Bisect between the last grid point on the near side and the first on the far side.
  let near = grid[flip - 1].elasticity;
  let far = grid[flip].elasticity;
  for (let iteration = 0; iteration < 50; iteration += 1) {
    const middle = (near + far) / 2;
    if (signOf(grossProfitDeltaAt(inputs, middle)) === -baseSign) far = middle;
    else near = middle;
  }
  const elasticity = (near + far) / 2;

  const atBreakEven = simulate({ ...inputs, elasticity });
  return {
    kind: baseSign > 0 ? 'better-if-weaker' : 'better-if-stronger',
    elasticity,
    conversionRate: atBreakEven.proposed.conversionRate,
    conversionChange: relativeDelta(
      atBreakEven.current.conversionRate,
      atBreakEven.proposed.conversionRate,
    ),
  };
};

const SENSITIVITY_ELASTICITIES = [0, -0.5, -1, -1.5, -2, -3];

/** The proposed plan's outcome across a range of elasticities, including the assumed one. */
export const buildSensitivity = (inputs: PricingInputs): SensitivityRow[] => {
  const key = (elasticity: number) => Math.round(elasticity * 100);
  const assumedKey = key(inputs.elasticity);
  const elasticities = SENSITIVITY_ELASTICITIES.filter((value) => key(value) !== assumedKey)
    .concat(inputs.elasticity)
    .sort((a, b) => b - a);

  return elasticities.map((elasticity) => {
    const run = simulate({ ...inputs, elasticity });
    return {
      elasticity,
      isAssumed: key(elasticity) === assumedKey,
      conversionRate: run.proposed.conversionRate,
      newCustomersPerMonth: run.proposed.newCustomersPerMonth,
      mrrAtHorizon: run.comparison.proposed.mrrAtHorizon,
      mrrDeltaPct: run.comparison.delta.mrrPct,
      grossProfitDelta: run.comparison.delta.grossProfit,
      grossProfitDeltaPct: run.comparison.delta.grossProfitPct,
    };
  });
};

export const SWEEP_MIN_PERCENT = -30;
export const SWEEP_MAX_PERCENT = 50;

/**
 * Gross profit for a uniform change to every current list price, from -30% to
 * +50% in 1% steps. Everything other than the proposed list prices stays as entered.
 */
export const buildPriceSweep = (inputs: PricingInputs): PriceSweep => {
  const points: SweepPoint[] = [];
  for (let percent = SWEEP_MIN_PERCENT; percent <= SWEEP_MAX_PERCENT; percent += 1) {
    const change = percent / 100;
    const run = simulate({
      ...inputs,
      tiers: inputs.tiers.map((tier) => ({ ...tier, proposedPrice: tier.price * (1 + change) })),
    });
    points.push({
      change,
      grossProfitDelta: run.comparison.delta.grossProfit,
      revenueDelta: run.comparison.delta.revenue,
    });
  }

  const peak = points.reduce((best, point) =>
    point.grossProfitDelta > best.grossProfitDelta ? point : best,
  );
  return {
    points,
    peak,
    peakAtEdge: peak === points[0] || peak === points[points.length - 1],
  };
};

/** Everything the UI needs for one set of inputs. */
export const computeModel = (raw: PricingInputs): ModelResult => {
  const inputs = sanitizeInputs(raw);
  return {
    ...simulate(inputs),
    inputs,
    hasChange: pricingDiffers(inputs),
    breakEven: findBreakEven(inputs),
    sensitivity: buildSensitivity(inputs),
    sweep: buildPriceSweep(inputs),
  };
};
