/** Text and CSV exports of a scenario, plus the sentences the UI shares with them. */
import {
  BREAK_EVEN_SEARCH_LIMIT,
  LIFETIME_CAP_MONTHS,
  relativePriceChange,
  tierLabel,
} from './formulas';
import type { ModelResult } from './formulas';
import {
  formatCurrency,
  formatElasticity,
  formatMonths,
  formatMultiple,
  formatNumber,
  formatPercent,
  formatPrice,
  formatSignedCurrency,
  formatSignedPercent,
} from './format';

/** One-line verdict on the proposed plan, measured on gross profit over the horizon. */
export const verdictSentence = (model: ModelResult): string => {
  const { delta, horizonMonths } = model.comparison;
  if (!model.hasChange) return 'Proposed prices match current prices.';
  const amount = formatCurrency(Math.abs(delta.grossProfit));
  if (amount === formatCurrency(0)) {
    return `Proposed prices earn the same gross profit over ${horizonMonths} months.`;
  }
  const direction = delta.grossProfit > 0 ? 'more' : 'less';
  const percent = Number.isFinite(delta.grossProfitPct)
    ? ` (${formatSignedPercent(delta.grossProfitPct)})`
    : '';
  return `Proposed prices earn ${amount} ${direction} gross profit over ${horizonMonths} months${percent}.`;
};

/** How wrong the elasticity guess can be before the verdict flips. */
export const breakEvenSentence = (model: ModelResult): string => {
  const { breakEven, inputs, current, proposed } = model;
  const months = inputs.horizonMonths;
  const range = `from 0 to ${formatElasticity(BREAK_EVEN_SEARCH_LIMIT)}`;

  switch (breakEven.kind) {
    case 'no-effect':
      return model.hasChange
        ? 'Both plans earn the same with these inputs, so there is no break-even to find.'
        : 'Proposed prices match current prices, so there is nothing to break even on.';
    case 'insensitive':
      return `No list price changes, so elasticity does not matter here. On your other assumptions the proposed terms earn ${breakEven.better ? 'more' : 'less'} gross profit over ${months} months.`;
    case 'always-better':
      return `Proposed prices earn more gross profit over ${months} months at every elasticity ${range}.`;
    case 'always-worse':
      return `Proposed prices earn less gross profit over ${months} months at every elasticity ${range}.`;
    default: {
      const condition =
        breakEven.kind === 'better-if-weaker'
          ? `Proposed prices earn more gross profit over ${months} months as long as elasticity is weaker than ${formatElasticity(breakEven.elasticity)}.`
          : `Proposed prices only earn more gross profit over ${months} months if elasticity is stronger than ${formatElasticity(breakEven.elasticity)}.`;
      return `${condition} At that point conversion is ${formatPercent(breakEven.conversionRate, 2)} (${formatSignedPercent(breakEven.conversionChange)} against today's ${formatPercent(current.conversionRate, 2)}). You assumed ${formatElasticity(inputs.elasticity)}, which gives ${formatPercent(proposed.conversionRate, 2)}.`;
    }
  }
};

const csvNumber = (value: number): string => (Number.isFinite(value) ? value.toFixed(2) : '');

/** The month by month projection for both plans, one row per month. */
export const buildProjectionCsv = (model: ModelResult): string => {
  const columns = [
    'customers',
    'mrr',
    'gross_profit',
    'cumulative_revenue',
    'cumulative_gross_profit',
  ];
  const header = [
    'month',
    ...columns.map((column) => `current_${column}`),
    ...columns.map((column) => `proposed_${column}`),
  ];

  const rows = model.currentProjection.map((current, index) => {
    const proposed = model.proposedProjection[index];
    const cells = [current, proposed].flatMap((point) => [
      point.customers,
      point.mrr,
      point.grossProfit,
      point.cumulativeRevenue,
      point.cumulativeGrossProfit,
    ]);
    return [String(current.month), ...cells.map(csvNumber)].join(',');
  });

  return `${[header.join(','), ...rows].join('\n')}\n`;
};

const change = (current: number, proposed: number): string => {
  if (current === 0 || !Number.isFinite(current) || !Number.isFinite(proposed)) return '';
  return ` (${formatSignedPercent((proposed - current) / Math.abs(current))})`;
};

/** A plain-text summary to paste into a doc or a message. */
export const buildSummary = (model: ModelResult): string => {
  const { inputs, current, proposed, comparison } = model;
  const months = inputs.horizonMonths;
  const lines: string[] = [];

  lines.push(`Pricing scenario: proposed vs current prices, ${months}-month view`, '', 'Prices');
  inputs.tiers.forEach((tier, index) => {
    const moved = relativePriceChange(tier.price, tier.proposedPrice);
    let note = 'no change';
    if (moved === Infinity) note = 'was free';
    else if (moved !== 0) note = formatSignedPercent(moved);
    lines.push(
      `- ${tierLabel(tier, index)}: ${formatPrice(tier.price)} -> ${formatPrice(tier.proposedPrice)} (${note})`,
    );
  });
  if (inputs.annualShare > 0 || inputs.proposedAnnualShare > 0) {
    lines.push(
      `- Annual billing: ${formatPercent(inputs.annualShare, 0)} of customers at ${formatPercent(inputs.annualDiscount, 0)} off -> ${formatPercent(inputs.proposedAnnualShare, 0)} at ${formatPercent(inputs.proposedAnnualDiscount, 0)} off`,
    );
  }

  lines.push(
    '',
    'Outcome (current -> proposed)',
    `- Gross profit over ${months} months: ${formatCurrency(comparison.current.cumulativeGrossProfit)} -> ${formatCurrency(comparison.proposed.cumulativeGrossProfit)} (${formatSignedCurrency(comparison.delta.grossProfit)})`,
    `- Revenue over ${months} months: ${formatCurrency(comparison.current.cumulativeRevenue)} -> ${formatCurrency(comparison.proposed.cumulativeRevenue)}${change(comparison.current.cumulativeRevenue, comparison.proposed.cumulativeRevenue)}`,
    `- MRR at month ${months}: ${formatCurrency(comparison.current.mrrAtHorizon)} -> ${formatCurrency(comparison.proposed.mrrAtHorizon)}${change(comparison.current.mrrAtHorizon, comparison.proposed.mrrAtHorizon)}`,
    `- New customers per month: ${formatNumber(current.newCustomersPerMonth, 1)} -> ${formatNumber(proposed.newCustomersPerMonth, 1)}${change(current.newCustomersPerMonth, proposed.newCustomersPerMonth)}`,
    `- Conversion: ${formatPercent(current.conversionRate, 2)} -> ${formatPercent(proposed.conversionRate, 2)}`,
    `- ARPU: ${formatPrice(current.arpu)} -> ${formatPrice(proposed.arpu)}`,
    `- Gross margin: ${formatPercent(current.grossMargin)} -> ${formatPercent(proposed.grossMargin)}`,
    `- CAC: ${formatCurrency(current.cac)} -> ${formatCurrency(proposed.cac)}`,
    `- LTV to CAC: ${formatMultiple(current.ltvToCac)} -> ${formatMultiple(proposed.ltvToCac)}`,
    `- CAC payback: ${formatMonths(current.cacPaybackMonths)} -> ${formatMonths(proposed.cacPaybackMonths)}`,
    '',
    'Break-even',
    breakEvenSentence(model),
    '',
    'Assumptions',
    `- Price elasticity ${formatElasticity(inputs.elasticity)}, linear around current prices`,
    `- ${formatPercent(inputs.downgradeShare, 0)} of buyers priced out of a tier consider the next cheaper tier`,
    inputs.repriceExisting
      ? `- Existing customers move to proposed prices in month 1 (elasticity ${formatElasticity(inputs.existingElasticity)}, ${formatPercent(model.existingRetained)} stay)`
      : '- Existing customers keep their current prices',
    `- ${formatNumber(inputs.leadsPerMonth)} signups a month, ${formatPercent(inputs.conversionRate, 2)} conversion today, ${formatNumber(inputs.existingCustomers)} existing customers`,
    `- ${formatPercent(inputs.churnRate)} monthly churn, ${formatPercent(inputs.expansionRate)} monthly expansion, ${formatPercent(inputs.grossMargin)} gross margin today`,
    `- Acquisition spend held at ${formatCurrency(model.acquisitionSpend)} a month, so CAC moves with conversion`,
    `- Cost to serve per customer fixed at today's level; LTV capped at ${LIFETIME_CAP_MONTHS} months`,
  );

  return `${lines.join('\n')}\n`;
};
