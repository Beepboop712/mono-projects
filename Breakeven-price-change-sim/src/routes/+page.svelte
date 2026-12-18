<script lang="ts">
  import { onMount } from 'svelte';
  import { replaceState } from '$app/navigation';
  import Header from '$lib/components/Header.svelte';
  import PricingForm from '$lib/components/PricingForm.svelte';
  import Results from '$lib/components/Results.svelte';
  import ScenarioActions from '$lib/components/ScenarioActions.svelte';
  import { pricingStore } from '$lib/stores/pricingStore';
  import { loadSavedInputs, readShareHash, saveInputs } from '$lib/utils/share';

  let autosave = $state(true);
  let notice = $state('');

  onMount(() => {
    let storage: Storage | null = null;
    try {
      storage = window.localStorage;
    } catch {
      // Storage is blocked in this browser. The app still works, it just cannot save.
    }

    let clearHash: ReturnType<typeof setTimeout> | undefined;
    let clearNotice: ReturnType<typeof setTimeout> | undefined;

    /** Loads the scenario carried by the address, if there is one. */
    const loadFromAddress = () => {
      const shared = readShareHash(window.location.hash);
      if (!shared) return false;
      pricingStore.load(shared);
      notice = 'Loaded the scenario from the link. It replaces what was saved in this browser.';
      // Drop the scenario from the address so a refresh keeps later edits instead of
      // reloading the link. An empty URL means "this page, without the fragment".
      // Deferred because the router is not ready during mount.
      clearTimeout(clearHash);
      clearHash = setTimeout(() => replaceState('', {}), 0);
      clearTimeout(clearNotice);
      clearNotice = setTimeout(() => (notice = ''), 8000);
      return true;
    };

    if (!loadFromAddress() && storage) {
      const saved = loadSavedInputs(storage);
      if (saved) pricingStore.load(saved);
    }

    // Pasting a share link into a tab that already has the app open only changes the
    // fragment, which does not reload the page.
    window.addEventListener('hashchange', loadFromAddress);

    const stopSaving = pricingStore.subscribe((inputs) => {
      autosave = storage !== null && saveInputs(storage, inputs);
    });

    return () => {
      window.removeEventListener('hashchange', loadFromAddress);
      clearTimeout(clearHash);
      clearTimeout(clearNotice);
      stopSaving();
    };
  });
</script>

<svelte:head>
  <title>Breakeven Price Change Simulator</title>
</svelte:head>

<main class="mx-auto flex min-h-[calc(100vh-6rem)] max-w-7xl flex-col gap-10 px-6 py-14 md:px-8">
  <Header
    title="Breakeven Price Change Simulator"
    subtitle="Test a price change against today's pricing before you ship it."
  />

  <ScenarioActions {autosave} {notice} />

  <section class="grid flex-1 items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
    <PricingForm />
    <Results />
  </section>
</main>
