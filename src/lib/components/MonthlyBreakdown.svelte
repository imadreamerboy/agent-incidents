<script lang="ts">
  import type { Incident } from '#lib/content/schema.ts';
  import { CONTEXT_LABELS, chronologyDate, formatDate, formatIncidentDate, monthRows, type Mode, type Order } from '#lib/timeline/index.ts';
  import SourceList from './SourceList.svelte';

  let { records, mode, year, month, order, demo }: {
    records: Incident[];
    mode: Mode;
    year: string;
    month: string;
    order: Order;
    demo: boolean;
  } = $props();

  let rows = $derived(monthRows(records, mode, year, month, order));
  let period = $derived(year + '-' + month);
  let monthName = $derived(new Date(period + '-01T00:00:00Z').toLocaleString('en-GB', { month: 'long', timeZone: 'UTC' }));
  let note = $derived.by(() => {
    if (mode === 'incident') return 'Date ranges count in their starting month.';
    if (mode === 'reported') {
      const n = rows.reduce((sum, row) => sum + row.sourceCount, 0);
      return `${n} source ${n === 1 ? 'entry' : 'entries'} for ${rows.length} ${rows.length === 1 ? 'case' : 'cases'}`;
    }
    const dates = rows.map(row => chronologyDate(row.incident.incidentDate)?.slice(0, 7));
    const earlier = dates.filter(d => d && d < period).length;
    const same = dates.filter(d => d === period).length;
    const later = dates.filter(d => d && d > period).length;
    const unknown = dates.length - earlier - same - later;
    return [
      earlier && `${earlier} dated earlier`,
      same && `${same} dated this month`,
      later && `${later} dated later`,
      unknown && `${unknown} undated`
    ].filter(Boolean).join(' · ');
  });
</script>

<details class="breakdown" open>
  <summary class="heading">
    <strong>{monthName} {year} breakdown</strong>
    <span>{note}</span>
  </summary>
  <div class="columns" aria-hidden="true">
    <span>Case</span><span>Incident date</span><span>First reported</span><span>Sources in {monthName.slice(0, 3)}</span>
  </div>
  {#each rows as row (row.incident.id)}
    {@const incident = row.incident}
    <details class="case" data-case={incident.id}>
      <summary>
        <span class="title">{incident.title}<small>{CONTEXT_LABELS[incident.context]}</small></span>
        <span class:current={mode === 'incident'}><span class="key">Incident date</span>{formatIncidentDate(incident.incidentDate)}</span>
        <span class:current={mode === 'first'}><span class="key">First reported</span>{formatDate(incident.reportedDate)}</span>
        <span class:current={mode === 'reported'}><span class="key">Sources in {monthName.slice(0, 3)}</span>{row.sourceCount}</span>
      </summary>
      <div class="evidence">
        <strong>{mode === 'incident' ? 'Evidence for the incident date' : mode === 'first' ? 'First known report' : 'Sources published in ' + monthName}</strong>
        <SourceList sources={row.sources} {demo} />
        <div class="links">
          <a href={'#' + row.target}>{mode === 'reported' ? 'Show in source timeline' : 'Show in timeline'} ↓</a>
          <a href={'/incidents/' + incident.id + '/'}>View case →</a>
        </div>
      </div>
    </details>
  {/each}
</details>

<style>
  .breakdown { margin-bottom: 32px; border-bottom: 1px solid var(--rule); }
  .breakdown:not([open]) { margin-bottom: 16px; }
  .breakdown:not([open]) .heading span { display: none; }
  summary { list-style: none; cursor: pointer; }
  summary::-webkit-details-marker { display: none; }
  summary:after { content: '+'; margin-left: auto; font-size: 19px; line-height: 1; color: var(--ink); }
  details[open] > summary:after { content: '−'; }
  summary:focus-visible { outline-offset: 1px; }
  @media (hover: hover) { summary:hover { background: var(--hover); } }
  .heading { display: flex; align-items: baseline; gap: 20px; padding: 10px 0; min-height: 44px; }
  .heading strong { font-size: 18px; letter-spacing: -.02em; }
  .heading span, .columns, .case summary { color: var(--secondary); font-size: 14px; line-height: 1.4; }
  .columns, .case summary { display: grid; grid-template-columns: minmax(0,1fr) 21% 15% 11% 22px; gap: 16px; align-items: baseline; }
  .columns { border-bottom: 1px solid var(--ink); font-size: 13px; padding: 10px 0; }
  .case + .case { border-top: 1px solid var(--rule); }
  .case summary { font-variant-numeric: tabular-nums; padding: 14px 0; overflow-wrap: anywhere; }
  .title, .current { font-weight: 550; color: var(--ink); }
  .title { font-size: 16px; letter-spacing: -.012em; }
  small { display: block; margin-top: 3px; font-size: 13px; color: var(--secondary); font-weight: 400; letter-spacing: 0; }
  .key { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .evidence { margin: 0 0 18px; border-left: 2px solid var(--ink); padding-left: 16px; font-size: 14px; }
  .links { display: flex; gap: 0 24px; flex-wrap: wrap; margin-top: 10px; }
  .links a { padding-block: 10px; }
  @media (max-width: 899px) {
    .heading { display: grid; grid-template-columns: 1fr auto; gap: 4px; border-bottom: 1px solid var(--rule); }
    .heading span { grid-row: 2; grid-column: 1 / -1; font-size: 13px; }
    .heading strong { font-size: 16px; }
    .columns { display: none; }
    .case summary { grid-template-columns: minmax(0,1fr) 18px; gap: 3px 4px; font-size: 13px; }
    .case summary:after { grid-row: 1; grid-column: 2; }
    .title { margin-bottom: 3px; line-height: 1.28; }
    .case summary > span:not(.title) { display: grid; grid-template-columns: 108px 1fr; gap: 4px; grid-column: 1 / -1; }
    .key { position: static; clip-path: none; width: auto; height: auto; color: var(--secondary); font-weight: 400; }
  }
</style>
