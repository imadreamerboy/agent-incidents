<script lang="ts">
  import { chronologyLabels, type Mode, type monthComparison } from '#lib/timeline/index.ts';

  let { mode, counts, disabled = false, onchange }: {
    mode: Mode;
    counts?: ReturnType<typeof monthComparison>;
    disabled?: boolean;
    onchange: (mode: Mode) => void;
  } = $props();

  const modes: Mode[] = ['incident', 'first', 'reported'];
  const descriptions = {
    incident: 'Cases by incident date',
    first: 'Cases by the earliest known public report',
    reported: 'Source entries by publication date'
  };
</script>

<fieldset {disabled}>
  <legend class="sr-only">Chronology</legend>
  <div class="segments" class:monthly={counts}>
    {#each modes as value}
      {@const n = counts && (value === 'incident' ? counts.dated : value === 'first' ? counts.firstReported : counts.sources)}
      <label class:active={mode === value} title={descriptions[value]}>
        <input type="radio" name="chronology" aria-label={chronologyLabels[value]} aria-describedby={'metric-' + value}
          {value} checked={mode === value} onchange={() => onchange(value)} />
        <span class="tab">{#if n !== undefined}<b>{n}</b>{/if}{counts && value === 'incident' ? 'By incident date' : chronologyLabels[value]}</span>
        <span class="sr-only" id={'metric-' + value}>{n ?? ''} {descriptions[value]}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset { margin: 0; padding: 0; border: 0; min-width: 0; }
  .segments { display: flex; gap: 24px; }
  label { position: relative; cursor: pointer; }
  input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; margin: 0; cursor: pointer; }
  .tab { display: flex; align-items: center; gap: 7px; min-height: 48px; padding: 10px 0; border-bottom: 2px solid transparent; color: var(--secondary); font-size: 16px; font-weight: 550; }
  b { font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; }
  label.active .tab { border-bottom-color: var(--ink); color: var(--ink); }
  input:focus-visible + .tab { outline: 2px solid var(--ink); outline-offset: 3px; }
  fieldset:disabled label, fieldset:disabled input { cursor: not-allowed; }
  @media (hover: hover) and (pointer: fine) { label:hover .tab { color: var(--ink); } }
  @media (max-width: 639px) {
    fieldset { flex: 1; }
    .segments { justify-content: space-between; gap: 6px; }
    .tab { min-height: 44px; padding: 8px 0; font-size: clamp(12px, 3.65vw, 15px); line-height: 1.25; }
    .monthly .tab { font-size: clamp(11.5px, 3.5vw, 15px); flex-direction: column; align-items: start; gap: 1px; }
    b { font-size: 18px; }
  }
</style>
