<script lang="ts">
  import { onMount } from 'svelte';
  import type { Chart as ChartInstance, ChartConfiguration } from 'chart.js';

  type ChartCanvasProps = {
    config: ChartConfiguration<'line'> | ChartConfiguration<'bar'>;
    /** Read by screen readers in place of the drawing. */
    label: string;
  };

  const props: ChartCanvasProps = $props();

  let canvas: HTMLCanvasElement | null = null;
  let chart: ChartInstance | null = null;

  onMount(() => {
    let cancelled = false;
    // Chart.js is loaded on demand, which keeps it out of the server render.
    void import('chart.js/auto').then(({ default: Chart }) => {
      if (cancelled || !canvas) return;
      chart = new Chart(canvas, props.config as ChartConfiguration);
    });

    return () => {
      cancelled = true;
      chart?.destroy();
      chart = null;
    };
  });

  $effect(() => {
    const { data, options } = props.config as ChartConfiguration;
    if (!chart) return;
    chart.data = data;
    if (options) chart.options = options;
    chart.update();
  });
</script>

<div class="relative h-full w-full" role="img" aria-label={props.label}>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
</div>
