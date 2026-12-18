/** Chart.js configurations for the three charts. Types only, so nothing here loads Chart.js. */
import type { ChartConfiguration, ChartOptions, TooltipItem } from 'chart.js';
import type { ModelResult } from './formulas';
import {
  formatCompactCurrency,
  formatCurrency,
  formatSignedCompactCurrency,
  formatSignedCurrency,
  formatSignedPercent,
} from './format';

const CURRENT_COLOR = '#94A3B8';
const PROPOSED_COLOR = '#4C51BF';
const GRID_COLOR = 'rgba(148, 163, 184, 0.15)';
const TICK_COLOR = '#475569';

const tooltipStyle = {
  backgroundColor: '#0f172a',
  titleColor: '#e2e8f0',
  bodyColor: '#cbd5f5',
  padding: 12,
};

const legendStyle = {
  display: true,
  labels: {
    color: '#1e293b',
    boxWidth: 12,
    boxHeight: 12,
    font: { size: 12, weight: 600 },
  },
};

const lineOptions = (
  formatAxis: (value: number) => string,
  formatValue: (value: number) => string,
  showLegend: boolean,
  /** Show an x-axis label only on every nth point. Left to Chart.js when omitted. */
  labelEvery?: number,
): ChartOptions<'line'> => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { mode: 'index', intersect: false },
  plugins: {
    legend: { ...legendStyle, display: showLegend },
    tooltip: {
      ...tooltipStyle,
      callbacks: {
        label: (item: TooltipItem<'line'>) =>
          `${item.dataset.label ?? ''}: ${formatValue(item.parsed.y ?? 0)}`,
      },
    },
  },
  scales: {
    x: {
      grid: { display: false },
      ticks: labelEvery
        ? {
            color: TICK_COLOR,
            font: { weight: 500 },
            autoSkip: false,
            maxRotation: 0,
            callback(value, index) {
              return index % labelEvery === 0 ? this.getLabelForValue(Number(value)) : null;
            },
          }
        : { color: TICK_COLOR, font: { weight: 500 }, maxTicksLimit: 12 },
    },
    y: {
      grid: { color: GRID_COLOR },
      ticks: { color: TICK_COLOR, callback: (value) => formatAxis(Number(value)) },
    },
  },
  animation: { duration: 500, easing: 'easeOutCubic' },
});

/** MRR month by month, current prices against proposed prices. */
export const buildProjectionChart = (model: ModelResult): ChartConfiguration<'line'> => {
  const pointRadius = model.inputs.horizonMonths > 12 ? 0 : 3;
  const datasets: ChartConfiguration<'line'>['data']['datasets'] = [
    {
      label: model.hasChange ? 'Current prices' : 'MRR',
      data: model.currentProjection.map((point) => Math.round(point.mrr)),
      borderColor: model.hasChange ? CURRENT_COLOR : PROPOSED_COLOR,
      backgroundColor: model.hasChange ? CURRENT_COLOR : PROPOSED_COLOR,
      borderDash: model.hasChange ? [6, 6] : [],
      tension: 0.3,
      borderWidth: model.hasChange ? 2 : 3,
      pointRadius,
    },
  ];
  if (model.hasChange) {
    datasets.push({
      label: 'Proposed prices',
      data: model.proposedProjection.map((point) => Math.round(point.mrr)),
      borderColor: PROPOSED_COLOR,
      backgroundColor: PROPOSED_COLOR,
      tension: 0.3,
      borderWidth: 3,
      pointRadius,
    });
  }

  return {
    type: 'line',
    data: { labels: model.currentProjection.map((point) => `M${point.month}`), datasets },
    options: lineOptions(formatCompactCurrency, formatCurrency, model.hasChange),
  };
};

/** MRR added each month by new customers, per tier. */
export const buildTierChart = (model: ModelResult): ChartConfiguration<'bar'> => {
  const datasets: ChartConfiguration<'bar'>['data']['datasets'] = [
    {
      label: model.hasChange ? 'Current prices' : 'New MRR per month',
      data: model.current.tiers.map((tier) => Math.round(tier.newMrr)),
      backgroundColor: model.hasChange ? CURRENT_COLOR : PROPOSED_COLOR,
      borderRadius: 8,
      barPercentage: 0.75,
    },
  ];
  if (model.hasChange) {
    datasets.push({
      label: 'Proposed prices',
      data: model.proposed.tiers.map((tier) => Math.round(tier.newMrr)),
      backgroundColor: PROPOSED_COLOR,
      borderRadius: 8,
      barPercentage: 0.75,
    });
  }

  return {
    type: 'bar',
    data: { labels: model.current.tiers.map((tier) => tier.name), datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { ...legendStyle, display: model.hasChange },
        tooltip: {
          ...tooltipStyle,
          callbacks: {
            label: (item: TooltipItem<'bar'>) =>
              `${item.dataset.label ?? ''}: ${formatCurrency(item.parsed.y ?? 0)}`,
          },
        },
      },
      scales: {
        x: { grid: { display: false }, ticks: { color: TICK_COLOR, font: { weight: 500 } } },
        y: {
          grid: { color: GRID_COLOR },
          ticks: { color: TICK_COLOR, callback: (value) => formatCompactCurrency(Number(value)) },
        },
      },
      animation: { duration: 500, easing: 'easeOutCubic' },
    },
  };
};

/** Gross profit against current prices for a uniform price change, with the peak marked. */
export const buildSweepChart = (model: ModelResult): ChartConfiguration<'line'> => {
  const { points, peak } = model.sweep;
  return {
    type: 'line',
    data: {
      labels: points.map((point) => formatSignedPercent(point.change, 0)),
      datasets: [
        {
          label: 'Gross profit vs current prices',
          data: points.map((point) => Math.round(point.grossProfitDelta)),
          borderColor: PROPOSED_COLOR,
          backgroundColor: PROPOSED_COLOR,
          tension: 0.2,
          borderWidth: 3,
          pointRadius: points.map((point) => (point === peak ? 6 : 0)),
          pointHoverRadius: 5,
        },
      ],
    },
    options: lineOptions(formatSignedCompactCurrency, formatSignedCurrency, false, 10),
  };
};
