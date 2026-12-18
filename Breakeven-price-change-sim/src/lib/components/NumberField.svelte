<script lang="ts">
  type NumberFieldProps = {
    label: string;
    value: number;
    onchange: (value: number) => void;
    min?: number;
    max?: number;
    step?: number;
    /** Show a 0 to 1 fraction as a percentage. `min` and `max` are then in percent. */
    percent?: boolean;
    decimals?: number;
    hint?: string;
  };

  const props: NumberFieldProps = $props();

  // While the field has focus it shows exactly what was typed. Writing the stored
  // value back on every keystroke would reformat the text under the cursor.
  let focused = $state(false);
  let draft = $state('');

  const scale = $derived(props.percent ? 100 : 1);

  const toText = (value: number) => {
    const factor = 10 ** (props.decimals ?? 2);
    return String(Math.round(value * factor) / factor);
  };

  const stored = $derived(toText(props.value * scale));
  const shown = $derived(focused ? draft : stored);

  const handleInput = (event: Event) => {
    draft = (event.currentTarget as HTMLInputElement).value;
    const parsed = Number.parseFloat(draft);
    // An empty or half-typed field keeps the last valid value.
    if (!Number.isFinite(parsed)) return;
    const bounded = Math.min(Math.max(parsed, props.min ?? -Infinity), props.max ?? Infinity);
    props.onchange(bounded / scale);
  };
</script>

<label class="flex flex-col gap-2 text-sm font-medium text-slate-600">
  {props.label}
  <input
    class="h-11 rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
    type="number"
    inputmode="decimal"
    min={props.min}
    max={props.max}
    step={props.step ?? 'any'}
    value={shown}
    onfocus={() => {
      draft = stored;
      focused = true;
    }}
    onblur={() => (focused = false)}
    oninput={handleInput}
  />
  {#if props.hint}
    <span class="text-xs font-normal leading-relaxed text-slate-400">{props.hint}</span>
  {/if}
</label>
