<script lang="ts">
  import type { Incident, Provider } from '#lib/content/schema.ts';
  import { formatDate, formatIncidentDate, CONTEXT_LABELS } from '#lib/timeline/index.ts';
  import { behaviourLabels } from '#lib/content/facets.ts';
  import SourceList from './SourceList.svelte';
  import IncidentAttribution from './IncidentAttribution.svelte';
  import EventTimeline from './EventTimeline.svelte';

  let { incident, providers, demo, firstReported }: {
    incident: Incident;
    providers: Provider[];
    demo: boolean;
    firstReported: boolean;
  } = $props();

  let incidentDate = $derived(formatIncidentDate(incident.incidentDate));
</script>

<article id={incident.id} aria-labelledby={`${incident.id}-title`} class:unknown={incident.incidentDate.kind === 'unknown'}>
  <div class="primary-date">
    <span class="date-caption" class:visible={firstReported}>{firstReported ? 'First reported' : 'Incident'}</span>
    {#if firstReported}
      <time datetime={incident.reportedDate}>{formatDate(incident.reportedDate)}</time>
    {:else if incident.incidentDate.kind === 'exact'}
      <time datetime={incident.incidentDate.date}>{incidentDate}</time>
    {:else}
      <span>{incidentDate}</span>
    {/if}
  </div>
  <span class="node" aria-hidden="true"></span>
  <div class="content">
    <IncidentAttribution {incident} {providers} inline />
    <h3 id={`${incident.id}-title`}><a class="permalink" href={`#${incident.id}`}>{incident.title}</a></h3>
    <div class="body">
      <p class="context-label">{CONTEXT_LABELS[incident.context]}
        {#each incident.behaviours ?? [] as tag}
          · <a href={`#event--${incident.id}--${tag.eventId}`}>{behaviourLabels[tag.id]}</a>
        {/each}
      </p>
      <p class="summary">{incident.summary}</p>
      <a class="case-link" href={`/incidents/${incident.id}/`}>View case<span class="sr-only"> — {incident.title}</span> <span aria-hidden="true">→</span></a>
      <EventTimeline {incident} />
      <SourceList sources={incident.sources} incidentId={incident.id} {demo} />
    </div>
  </div>
  <dl class="dates">
    {#if firstReported}
      <div><dt>Incident</dt><dd>{incidentDate}</dd></div>
    {:else}
      <div><dt>First reported</dt><dd><time datetime={incident.reportedDate}>{formatDate(incident.reportedDate)}</time></dd></div>
    {/if}
  </dl>
</article>

<style>
  .case-link { display: inline-block; font-size: 14px; margin-top: 10px; }
  .context-label { margin: 8px 0 0; font-size: 13px; line-height: 1.5; color: var(--secondary); }
  article { position: relative; display: grid; grid-template-columns: 136px minmax(0, 1fr) 160px; gap: 0 48px; scroll-margin-top: 32px; }
  .primary-date { font-size: 18px; font-weight: 500; line-height: 1.4; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .date-caption { display: block; margin-bottom: 4px; color: var(--secondary); font-size: 13px; font-weight: 400; line-height: 1.5; }
  .node { position: absolute; top: 7px; left: 147px; width: 11px; height: 11px; background: var(--ink); border: 1px solid var(--ink); border-radius: 50%; }
  .unknown .node { background: var(--paper); }
  .unknown .primary-date { color: var(--secondary); }
  h3 { margin: 8px 0 0; font-size: 24px; font-weight: 650; line-height: 1.25; letter-spacing: -0.025em; overflow-wrap: anywhere; }
  .permalink { text-decoration: none; }
  article:target h3 .permalink { text-decoration: underline; text-decoration-thickness: 2px; }
  @media (hover: hover) and (pointer: fine) { .permalink:hover { text-decoration: underline; text-decoration-thickness: 1px; } }
  .summary { margin: 8px 0 0; font-size: 17px; line-height: 1.5; max-width: 70ch; overflow-wrap: anywhere; }
  .dates { margin: 0; border-left: 1px solid var(--rule); padding-left: 20px; align-self: start; font-size: 14px; line-height: 1.45; font-variant-numeric: tabular-nums; }
  dt { color: var(--secondary); }
  dd { margin: 2px 0 0; font-size: 15px; overflow-wrap: anywhere; }
  @media (min-width: 1280px) { .summary { font-size: clamp(17px, 1.32vw, 19px); } }
  @media (max-width: 1023px) {
    article { grid-template-columns: 120px minmax(0, 1fr); gap: 0 40px; }
    .node { left: 131px; }
    .dates { grid-column: 2; display: flex; flex-wrap: wrap; gap: 12px 24px; border-left: 0; padding-left: 0; margin-top: 16px; }
    .dates div { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
    dd { margin: 0; }
    .primary-date { font-size: 16px; }
  }
  @media (max-width: 639px) {
    article { display: flex; flex-wrap: wrap; align-items: center; gap: 0; padding-left: 22px; }
    .node { left: 0; top: 6px; }
    .primary-date { margin-right: 14px; font-size: 14px; line-height: 24px; color: var(--secondary); }
    .date-caption.visible { display: inline; margin-right: 5px; }
    .date-caption:not(.visible) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .content { display: contents; }
    h3, .body, .dates { flex: 0 0 100%; min-width: 0; }
    .context-label { margin-top: 5px; }
    h3 { order: -1; margin: 0 0 6px; font-size: 22px; line-height: 1.2; text-wrap: balance; }
    .summary { font-size: 16px; }
    .dates { gap: 8px 20px; padding-bottom: 0; font-size: 14px; }
    dd { font-size: 14px; }
  }
</style>
