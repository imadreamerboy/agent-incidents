<script lang="ts">
  import type { Incident } from '#lib/content/schema.ts';
  import { dateHistogram, monthComparison, type Mode } from '#lib/timeline/index.ts';

  let { records, year, month, mode, disabled = false, onchange }: {
    records: Incident[];
    year?: string;
    month?: string;
    mode: Mode;
    disabled?: boolean;
    onchange: (year?: string, month?: string) => void;
  } = $props();

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let counts = $derived(dateHistogram(records, mode));
  let years = $derived([...new Set([...Object.keys(counts), ...(year ? [year] : [])])].sort());
  let totals = $derived(years.map((y) => (counts[y] ?? []).reduce((sum, n) => sum + n, 0)));
  let total = $derived(mode !== 'reported' ? records.length : records.reduce((sum, record) => sum + record.sources.length, 0));
  let undated = $derived(total - totals.reduce((sum, n) => sum + n, 0));
  // Preview the latest matching year without filtering the all-time list.
  let chartYear = $derived(year ?? years.at(-1));
  let monthlyCounts = $derived(chartYear ? counts[chartYear] ?? [] : []);
  let monthPeak = $derived(Math.max(1, ...monthlyCounts));

  let hovered = $state<string>();
  let focused = $state<string>();
  let inspecting = $derived(hovered ?? focused);
  let comparison = $derived(chartYear && inspecting ? monthComparison(records, chartYear, inspecting) : null);

  function describe(count: number) {
    if (mode === 'first') return count + (count === 1 ? ' case' : ' cases') + ' first reported';
    const noun = mode === 'incident' ? 'incident' : 'source';
    return count + ' ' + noun + (count === 1 ? '' : 's');
  }
</script>

<fieldset {disabled}>
  <legend class="sr-only">{mode === 'incident' ? 'Filter by incident date' : mode === 'first' ? 'Filter by first report' : 'Filter by publication date'}</legend>
  <div class="years">
    <button type="button" class="period" aria-pressed={!year} onclick={() => onchange()}>
      <span class="period-name">All time</span>
    </button>
    {#each years as y, index (y)}
      <button
        type="button"
        class="period"
        aria-label={y + ', ' + describe(totals[index])}
        aria-pressed={year === y}
        onclick={() => onchange(y)}
      >
        <span class="period-name">{y}</span>
      </button>
    {/each}
    {#if year}
      <button type="button" class="clear" onclick={() => onchange()}>Clear date</button>
    {:else if undated}
      <a class="undated" href={mode === 'incident' ? '#group-unknown' : '#group-report-date--unknown'}>
        {undated} undated <span aria-hidden="true">↓</span>
      </a>
    {/if}
  </div>
  {#if chartYear}
    <span class="caption" class:inspecting={!!comparison} class:filtered={!!year}>
      {describe(totals[years.indexOf(chartYear)])} in {chartYear}
    </span>
    <div class="comparison" aria-live="polite" aria-atomic="true">
      {#if comparison && inspecting}
        <strong>{months[Number(inspecting) - 1].slice(0, 3)} {chartYear}</strong>
        <span class:current={mode === 'incident'}>{comparison.dated} {comparison.dated === 1 ? 'case' : 'cases'} by incident date</span>
        <span class:current={mode === 'first'}>{comparison.firstReported} first reported</span>
        <span class:current={mode === 'reported'}>{comparison.sources} source {comparison.sources === 1 ? 'entry' : 'entries'} for {comparison.covered} {comparison.covered === 1 ? 'case' : 'cases'}</span>
      {/if}
    </div>
    <div class="months" role="group" aria-label={'Months in ' + chartYear}>
      {#each months as name, index}
        {@const key = String(index + 1).padStart(2, '0')}
        {@const count = monthlyCounts[index] ?? 0}
        <button
          type="button"
          class="bucket"
          aria-label={name + ' ' + chartYear + ', ' + describe(count)}
          aria-pressed={month === key}
          onpointerenter={(event) => { if (event.pointerType === 'mouse') hovered = key; }}
          onpointerleave={() => { hovered = undefined; }}
          onfocus={(event) => { if (event.currentTarget.matches(':focus-visible')) { hovered = undefined; focused = key; } }}
          onblur={() => { focused = undefined; }}
          onclick={() => onchange(chartYear, key)}
        >
          <span class="plot" aria-hidden="true">
            <span class="count">{count}</span>
            <span class="bar" style:--fraction={count / monthPeak}></span>
          </span>
          <span class="label">{name.slice(0, 3)}</span>
        </button>
      {/each}
    </div>
  {/if}
</fieldset>

<style>
  fieldset { display: grid; grid-template-columns: auto 1fr; align-items: center; min-width: 0; margin: 0; padding: 0 0 6px; border: 0; border-bottom: 1px solid var(--rule); }
  button { border: 0; background: transparent; color: var(--secondary); font-size: 14px; line-height: 1.25; font-variant-numeric: tabular-nums; }
  .years { display: flex; align-items: end; flex-wrap: wrap; gap: 0 18px; }
  .undated { display: inline-flex; gap: 4px; align-items: center; min-height: 44px; color: var(--secondary); font-size: 14px; text-decoration: none; }
  .undated:hover { text-decoration: underline; color: var(--ink); }
  .period, .clear { min-height: 44px; padding: 5px 0; }
  .period { display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .period-name { padding: 5px 0; border-bottom: 2px solid transparent; }
  .period[aria-pressed='true'] .period-name { color: var(--ink); font-weight: 600; border-color: currentColor; }
  .plot { height: 49px; width: 100%; display: flex; flex-direction: column; align-items: center; justify-content: end; border-bottom: 1px solid var(--rule); }
  .caption { align-self: center; margin-left: auto; font-size: 13px; color: var(--secondary); font-variant-numeric: tabular-nums; }
  .comparison {
    display: flex; flex-wrap: wrap; justify-content: end; align-items: baseline; gap: 4px 0;
    font-variant-numeric: tabular-nums; color: var(--secondary); font-size: 13px;
  }
  .comparison:empty { display: none; }
  .comparison strong, .current { color: var(--ink); font-weight: 600; }
  .comparison span { border-left: 1px solid var(--rule); padding-left: 14px; margin-left: 14px; }
  .caption.inspecting { display: none; }
  .clear { text-decoration: underline; text-underline-offset: 3px; }
  .months { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); }
  .bucket { display: flex; flex-direction: column; align-items: center; min-width: 0; padding: 0; }
  .count { font-size: 11px; line-height: 15px; }
  .bar { height: calc(var(--fraction) * 32px); width: 62%; max-width: 68px; background: var(--edge); border-radius: 2px 2px 0 0; }
  .label { padding: 5px 0; font-size: 13px; }
  .bucket[aria-pressed='true'] { color: var(--ink); font-weight: 650; }
  .bucket[aria-pressed='true'] .bar { background: var(--ink); }
  .bucket[aria-pressed='true'] .label { text-decoration: underline; text-underline-offset: 3px; }
  @media (hover: hover) {
    button:hover:not(:disabled) { color: var(--ink); }
    .bucket:hover:not(:disabled) .bar { background: var(--ink); }
    .bucket:hover:not(:disabled) { background: var(--hover); }
  }
  @media (min-width: 1024px) {
    .plot { height: 65px; }
    .count { font-size: 12px; }
    .bar { height: calc(var(--fraction) * 48px); width: 52%; }
  }
  @media (max-width: 1023px) {
    .caption.inspecting { display: inline; }
    .caption.filtered, .comparison, .undated { display: none; }
    .years:has(.clear) { grid-column: 1 / -1; }
    .clear { margin-left: auto; }
  }
  @media (max-width: 639px) {
    fieldset { padding-bottom: 0; }
    .label { padding: 4px 0 6px; }
  }
  @media (max-width: 480px) {
    .years { column-gap: 12px; }
    .caption { font-size: 12px; }
    .label { font-size: 11px; }
  }
</style>
