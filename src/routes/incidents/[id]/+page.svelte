<script lang="ts">
  import PageMeta from '#lib/components/PageMeta.svelte';
  import IncidentAttribution from '#lib/components/IncidentAttribution.svelte';
  import SourceList from '#lib/components/SourceList.svelte';
  import { CONTEXT_LABELS, formatDate, formatIncidentDate } from '#lib/timeline/index.ts';
  import type { PageProps } from './$types';

  let { data }: PageProps = $props();
  let incident = $derived(data.incident);
  const fields = [['human', 'Human actions'], ['agent', 'Agent actions'], ['outcome', 'Reported outcome']] as const;
</script>

<PageMeta title={incident.title} description={incident.summary} />
<main class="document" id="main-content" tabindex="-1">
  <p class="breadcrumb"><a href={'/#' + incident.id}>← View on timeline</a></p>
  <IncidentAttribution {incident} providers={data.providers} />
  <h1 id="page-title" tabindex="-1">{incident.title}</h1>
  <p class="metadata">{CONTEXT_LABELS[incident.context]} · {incident.incidentDate.kind === 'unknown' ? 'Incident date unknown' : formatIncidentDate(incident.incidentDate)} · First reported {formatDate(incident.reportedDate)}</p>
  <p class="lead">{incident.summary}</p>
  {#if incident.brief}
    <dl>
      {#each fields as [key, label]}
        {@const line = incident.brief[key]}
        {#if line}
          <dt>{label}</dt>
          <dd>{line.text}
            {#each line.sourceIds as id}
              {@const number = incident.sources.findIndex(s => s.id === id) + 1}
              <a class="citation" aria-label={'Source ' + number} href={`#source--${incident.id}--${id}`}>[{number}]</a>
            {/each}
          </dd>
        {/if}
      {/each}
    </dl>
  {/if}
  <h2>Sources</h2>
  <SourceList sources={incident.sources} incidentId={incident.id} demo={data.demo} />
</main>

<style>
  .document h1 { margin-top: 12px; font-size: clamp(30px, 4vw, 44px); }
  .metadata { margin-top: 16px; }
  .citation { font-size: .85em; white-space: nowrap; }
  dl { border-block: 1px solid var(--rule); padding: 22px 0; }
  dt { font-weight: 550; }
</style>
