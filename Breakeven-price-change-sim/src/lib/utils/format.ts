/** Display formatting shared by the UI and the text export. */

const usdWhole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const usdCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usdCompact = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });
const fixedOneDecimal = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** Shown wherever a metric has no meaningful value, instead of a misleading 0. */
export const NOT_AVAILABLE = 'n/a';

/** Rounds to `decimals` places and turns a negative zero into zero. */
const roundTo = (value: number, decimals: number): number => {
  const rounded = Number(value.toFixed(decimals));
  return rounded === 0 ? 0 : rounded;
};

/** Whole dollars, for totals. */
export const formatCurrency = (value: number): string =>
  Number.isFinite(value) ? usdWhole.format(roundTo(value, 0)) : NOT_AVAILABLE;

/** Dollars with cents only when there are any, for prices. */
export const formatPrice = (value: number): string => {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  const rounded = roundTo(value, 2);
  return (Number.isInteger(rounded) ? usdWhole : usdCents).format(rounded);
};

/** Short dollars such as $1.2M, for chart axes. */
export const formatCompactCurrency = (value: number): string =>
  Number.isFinite(value) ? usdCompact.format(roundTo(value, 0)) : NOT_AVAILABLE;

/** Signed short dollars such as +$12K, for chart axes that show a difference. */
export const formatSignedCompactCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  const rounded = roundTo(value, 0);
  const text = usdCompact.format(Math.abs(rounded));
  if (rounded > 0) return `+${text}`;
  return rounded < 0 ? `-${text}` : text;
};

export const formatSignedCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  const rounded = roundTo(value, 0);
  const text = usdWhole.format(Math.abs(rounded));
  if (rounded > 0) return `+${text}`;
  return rounded < 0 ? `-${text}` : text;
};

export const formatNumber = (value: number, decimals: 0 | 1 = 0): string => {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  return (decimals === 0 ? wholeNumber : oneDecimal).format(roundTo(value, decimals));
};

/** A fraction as a percentage: 0.081 becomes 8.1%. */
export const formatPercent = (value: number, decimals = 1): string =>
  Number.isFinite(value) ? `${roundTo(value * 100, decimals).toFixed(decimals)}%` : NOT_AVAILABLE;

export const formatSignedPercent = (value: number, decimals = 1): string => {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  const rounded = roundTo(value * 100, decimals);
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(decimals)}%`;
};

/** A difference between two percentages, in percentage points. */
export const formatSignedPoints = (value: number, decimals = 1): string => {
  if (!Number.isFinite(value)) return NOT_AVAILABLE;
  const rounded = roundTo(value * 100, decimals);
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(decimals)} pts`;
};

/** A payback period. An infinite one reads as "never", an undefined one as n/a. */
export const formatMonths = (value: number): string => {
  if (Number.isFinite(value)) return `${oneDecimal.format(roundTo(value, 1))} mo`;
  return value === Infinity ? 'never' : NOT_AVAILABLE;
};

/** A ratio such as LTV to CAC. Always one decimal, so 4.0× does not read as a rough 4×. */
export const formatMultiple = (value: number): string =>
  Number.isFinite(value) ? `${fixedOneDecimal.format(roundTo(value, 1))}×` : NOT_AVAILABLE;

export const formatElasticity = (value: number): string =>
  Number.isFinite(value) ? roundTo(value, 2).toFixed(2) : NOT_AVAILABLE;
