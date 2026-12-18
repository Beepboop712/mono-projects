import { describe, expect, it } from 'vitest';
import { computeModel, defaultInputs } from './formulas';
import type { PricingInputs } from './formulas';
import { breakEvenSentence, buildProjectionCsv, buildSummary, verdictSentence } from './export';
import {
  formatCurrency,
  formatElasticity,
  formatMonths,
  formatMultiple,
  formatPercent,
  formatPrice,
  formatSignedCurrency,
  formatSignedPercent,
  formatSignedPoints,
} from './format';

const model = (overrides: Partial<PricingInputs> = {}) =>
  computeModel({ ...defaultInputs(), ...overrides });

const unchangedTiers = defaultInputs().tiers.map((tier) => ({
  ...tier,
  proposedPrice: tier.price,
}));

describe('format', () => {
  it('never shows a non-finite value as a number', () => {
    expect(formatCurrency(Infinity)).toBe('n/a');
    expect(formatMultiple(Infinity)).toBe('n/a');
    expect(formatPercent(Number.NaN)).toBe('n/a');
    expect(formatMonths(Infinity)).toBe('never');
    expect(formatMonths(Number.NaN)).toBe('n/a');
  });

  it('shows cents on prices only when there are any', () => {
    expect(formatPrice(29)).toBe('$29');
    expect(formatPrice(31.9)).toBe('$31.90');
    expect(formatPrice(69.499999999)).toBe('$69.50');
  });

  it('signs changes and does not print a negative zero', () => {
    expect(formatSignedCurrency(1234.4)).toBe('+$1,234');
    expect(formatSignedCurrency(-1234.4)).toBe('-$1,234');
    expect(formatSignedCurrency(-0.2)).toBe('$0');
    expect(formatSignedPercent(0.127)).toBe('+12.7%');
    expect(formatSignedPercent(-0.0001)).toBe('0.0%');
    expect(formatSignedPoints(-0.0023)).toBe('-0.2 pts');
    expect(formatElasticity(-0.001)).toBe('0.00');
    expect(formatElasticity(-1.111)).toBe('-1.11');
  });
});

describe('verdictSentence', () => {
  it('says when nothing is proposed', () => {
    expect(verdictSentence(model({ tiers: unchangedTiers }))).toBe(
      'Proposed prices match current prices.',
    );
  });

  it('states the direction and size of the gross profit change', () => {
    const better = model({ elasticity: -0.5 });
    expect(better.comparison.delta.grossProfit).toBeGreaterThan(0);
    expect(verdictSentence(better)).toMatch(
      /^Proposed prices earn \$[\d,]+ more gross profit over 12 months \(\+\d+\.\d%\)\.$/,
    );

    const worse = model({ elasticity: -3 });
    expect(verdictSentence(worse)).toMatch(/ less gross profit over 12 months \(-\d+\.\d%\)\.$/);
  });
});

describe('breakEvenSentence', () => {
  it('names the break-even elasticity and the assumed one', () => {
    const sentence = breakEvenSentence(model());
    expect(sentence).toContain('as long as elasticity is weaker than -');
    expect(sentence).toContain('You assumed -1.00');
    expect(sentence).toContain("against today's 8.00%");
  });

  it('covers a proposal with no price change', () => {
    expect(breakEvenSentence(model({ tiers: unchangedTiers }))).toContain('nothing to break even');
  });

  it('covers a change elasticity cannot touch', () => {
    const sentence = breakEvenSentence(
      model({ tiers: unchangedTiers, proposedAnnualShare: 0.5, proposedAnnualDiscount: 0.3 }),
    );
    expect(sentence).toContain('elasticity does not matter here');
  });
});

describe('buildProjectionCsv', () => {
  const lines = buildProjectionCsv(model({ horizonMonths: 24 }))
    .trimEnd()
    .split('\n');

  it('has a header and one row per month', () => {
    expect(lines).toHaveLength(25);
    expect(lines[0].split(',')).toHaveLength(11);
    expect(lines[0].startsWith('month,current_customers,current_mrr')).toBe(true);
    expect(lines[0]).toContain('proposed_cumulative_gross_profit');
  });

  it('writes plain numbers with the same column count on every row', () => {
    for (const line of lines.slice(1)) {
      const cells = line.split(',');
      expect(cells).toHaveLength(11);
      expect(cells.every((cell) => /^-?\d+(\.\d{2})?$/.test(cell))).toBe(true);
    }
    expect(lines[1].split(',').slice(0, 3)).toEqual(['1', '584.00', '40588.00']);
  });
});

describe('buildSummary', () => {
  it('lists prices, outcome, break-even and assumptions', () => {
    const summary = buildSummary(model());
    expect(summary).toContain('- Starter: $29 -> $29 (no change)');
    expect(summary).toContain('- Pro: $79 -> $89 (+12.7%)');
    expect(summary).toContain('Gross profit over 12 months:');
    expect(summary).toContain('- CAC: $320 -> $329');
    expect(summary).toContain('Existing customers keep their current prices');
    expect(summary).toContain('Acquisition spend held at $64,000 a month');
    expect(summary).not.toContain('Annual billing');
  });

  it('describes repricing and annual terms when they are in play', () => {
    const summary = buildSummary(
      model({ repriceExisting: true, proposedAnnualShare: 0.4, proposedAnnualDiscount: 0.2 }),
    );
    expect(summary).toContain('Existing customers move to proposed prices in month 1');
    expect(summary).toContain('- Annual billing: 0% of customers at 0% off -> 40% at 20% off');
  });

  it('reads sensibly when a price drives every buyer away', () => {
    const summary = buildSummary(
      model({ tiers: [{ id: 'a', name: 'Solo', price: 10, proposedPrice: 500, share: 1 }] }),
    );
    expect(summary).toContain('- New customers per month: 200 -> 0 (-100.0%)');
    expect(summary).toContain('- ARPU: $10 -> n/a');
    expect(summary).toContain('- Gross margin: 80.0% -> n/a');
    expect(summary).toContain('- CAC: $320 -> n/a');
    expect(summary).toContain('- LTV to CAC: 0.6× -> n/a');
    expect(summary).toContain('- CAC payback: 40 mo -> never');
  });
});
