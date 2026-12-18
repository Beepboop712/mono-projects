<script lang="ts">
  import { onDestroy } from 'svelte';
  import { pricingModel, pricingStore } from '$lib/stores/pricingStore';
  import { buildProjectionCsv, buildSummary } from '$lib/utils/export';
  import { buildShareUrl } from '$lib/utils/share';

  type ScenarioActionsProps = {
    /** False when the browser refuses storage, so inputs will not survive a refresh. */
    autosave: boolean;
    /** A message from the page, shown whenever no action has just reported its own. */
    notice?: string;
  };

  const props: ScenarioActionsProps = $props();

  let status = $state('');
  /** Shown for manual copying when the browser blocks clipboard access. */
  let manualCopy = $state<{ title: string; text: string } | null>(null);
  let statusTimer: ReturnType<typeof setTimeout> | undefined;

  const announce = (message: string) => {
    status = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => (status = ''), 4000);
  };

  onDestroy(() => clearTimeout(statusTimer));

  const copy = async (title: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      manualCopy = null;
      announce(`${title} copied`);
    } catch {
      manualCopy = { title, text };
      announce('The browser blocked copying. Select the text below instead.');
    }
  };

  const copyLink = () => copy('Share link', buildShareUrl(window.location.href, $pricingStore));

  const copySummary = () => copy('Summary', buildSummary($pricingModel));

  const downloadCsv = () => {
    const blob = new Blob([buildProjectionCsv($pricingModel)], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pricing-projection.csv';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    announce('CSV downloaded');
  };

  const reset = () => {
    if (!window.confirm('Reset every input to the defaults? This replaces your scenario.')) return;
    pricingStore.reset();
    manualCopy = null;
    announce('Inputs reset');
  };

  const secondary =
    'rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-indigo-200 hover:text-brand';
</script>

<section class="card glass-card animate-rise space-y-4 px-6 py-5" aria-label="Scenario actions">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <p class="text-sm text-slate-500" role="status">
      {#if status}
        <span class="font-semibold text-brand">{status}</span>
      {:else if props.notice}
        <span class="font-semibold text-brand">{props.notice}</span>
      {:else if props.autosave}
        Your inputs are saved in this browser as you type.
      {:else}
        This browser is blocking storage, so inputs will not survive a refresh. Use a share link.
      {/if}
    </p>
    <div class="flex flex-wrap gap-3">
      <button type="button" class="btn-primary" onclick={copyLink}>Copy share link</button>
      <button type="button" class={secondary} onclick={copySummary}>Copy summary</button>
      <button type="button" class={secondary} onclick={downloadCsv}>Download CSV</button>
      <button type="button" class={secondary} onclick={reset}>Reset</button>
    </div>
  </div>

  {#if manualCopy}
    <label class="flex flex-col gap-2 text-sm font-medium text-slate-600">
      {manualCopy.title}
      <textarea
        class="h-28 rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs text-slate-700 shadow-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
        readonly
        onfocus={(event) => (event.currentTarget as HTMLTextAreaElement).select()}
        >{manualCopy.text}</textarea
      >
    </label>
  {/if}
</section>
