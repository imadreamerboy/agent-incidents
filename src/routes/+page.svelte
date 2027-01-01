<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { page } from '$app/state';
  import { afterNavigate, goto, snapshot } from '$app/navigation';
  import type { Incident, Provider } from '#lib/content/schema.ts';
  import { chronologyLabels, formatDate, monthComparison, filterTimelineDate, matchingParents, hiddenTarget, formatIncidentDate, groupIncidents, groupReportMonths, parseView, serializeView, type ViewState } from '#lib/timeline/index.ts';
  import TimelineIntro from '#lib/components/TimelineIntro.svelte';
  import MonthlyBreakdown from '#lib/components/MonthlyBreakdown.svelte';
  import DateHistogram from '#lib/components/DateHistogram.svelte';
  import ChronologyControl from '#lib/components/ChronologyControl.svelte';
  import FilterPanel from '#lib/components/FilterPanel.svelte';
  import Timeline from '#lib/components/Timeline.svelte';
  import ReportTimeline from '#lib/components/ReportTimeline.svelte';
  import PageMeta from '#lib/components/PageMeta.svelte';
  import BackToTop from '#lib/components/BackToTop.svelte';
  import TimelineJumpNav from '#lib/components/TimelineJumpNav.svelte';

  let { data }: { data: { incidents: Incident[]; providers: Provider[]; demo: boolean; updatedDate: string } } = $props();
  let currentUrl = $state<string | null>(null);
  let mounted = $derived(currentUrl !== null);
  const defaultState: ViewState = { mode: 'incident', order: 'desc', providerIds: [] };
  let parsed = $derived(currentUrl ? parseView(new URL(currentUrl).searchParams, data.providers) : { state: defaultState, error: null });
  let view = $derived(parsed.state);
  let viewError = $derived(parsed.error);
  let matched = $derived(viewError ? [] : matchingParents(data.incidents, view));
  let incidents = $derived(filterTimelineDate(matched, view.mode, view.year, view.month));
  let comparison = $derived(view.year && view.month ? monthComparison(matched, view.year, view.month) : undefined);
  let jumpItems = $derived(view.mode === 'reported'
    ? groupReportMonths(incidents, view.order).map((group) => ({
        id: group.id, label: group.label, date: `${group.sourceCount} ${group.sourceCount === 1 ? 'source' : 'sources'}`
      }))
    : groupIncidents(incidents, view.order, view.mode).flatMap((group) => group.incidents.map((incident) => ({
        id: incident.id, label: incident.title, date: view.mode === 'first' ? 'First reported ' + formatDate(incident.reportedDate) : group.label ?? formatIncidentDate(incident.incidentDate)
      }))));
  let noun = $derived(data.demo ? 'examples' : 'incidents');
  let filtered = $derived(!!view.providerIds.length || !!view.contexts?.length || !!view.behaviours?.length || !!view.year);
  let relatedCount = $derived(incidents.filter(i => i.context === 'related-security').length);
  let incidentCount = $derived(filtered ? `${incidents.length} of ${data.incidents.length} ${noun}` : `${incidents.length} ${incidents.length === 1 ? (data.demo ? 'example' : 'incident') : noun}`);
  let sourceCount = $derived(incidents.reduce((total, incident) => total + incident.sources.length, 0));
  let totalSources = $derived(data.incidents.reduce((total, incident) => total + incident.sources.length, 0));
  let count = $derived((view.mode !== 'reported' ? incidentCount : `${filtered ? `${sourceCount} of ${totalSources} sources` : `${sourceCount} ${sourceCount === 1 ? 'source' : 'sources'}`} · ${incidentCount}`)
    + (relatedCount ? ` (${relatedCount} related)` : ''));
  let ordering = $derived(`${view.order === 'asc' ? 'Oldest' : 'Newest'} ${view.mode === 'reported' ? 'sources' : 'incidents'} first`);
  let visibleProviders = $derived(data.providers.filter((provider) => view.providerIds.includes(provider.id) || data.incidents.some((incident) => [...incident.providerIds, ...incident.evaluatorIds].includes(provider.id))));

  let evaluatorOnlyIds = $derived(visibleProviders.filter((provider) => !data.incidents.some((incident) => incident.providerIds.includes(provider.id)) && data.incidents.some((incident) => incident.evaluatorIds.includes(provider.id))).map((provider) => provider.id));

  function viewUrl(next: ViewState): URL {
    const url = new URL(window.location.href);
    url.searchParams.delete('mode');
    url.searchParams.delete('providers');
    url.searchParams.delete('order');
    url.searchParams.delete('year');
    url.searchParams.delete('month');
    url.searchParams.delete('q');
    url.searchParams.delete('context');
    url.searchParams.delete('behaviour');
    for (const [key, value] of serializeView(next)) url.searchParams.set(key, value);
    if (hiddenTarget(url.hash, data.incidents, next)) url.hash = '';
    return url;
  }

  function incidentHref(id: string): string {
    const url = viewUrl({ ...view, mode: 'incident', year: undefined, month: undefined });
    url.hash = id;
    return `${url.pathname}${url.search}${url.hash}`;
  }

  function changeView(next: ViewState) {
    const url = viewUrl(next);
    if (next.mode !== view.mode || next.year !== view.year || next.month !== view.month) url.hash = '';
    if (url.href !== window.location.href) {
      void goto(url, { shallow: true, state: page.state });
    }
  }

  // Read the URL after Kit commits a shallow navigation or the browser restores history.
  function readBrowserUrl() {
    currentUrl = window.location.href;
  }

  // Shallow navigation keeps focus on the control. Restore each history entry's
  // scroll position after its filtered list has rendered.
  snapshot({
    id: 'timeline-scroll',
    capture: () => window.scrollY,
    restore: (top) => { void tick().then(() => window.scrollTo({ top, behavior: 'instant' })); }
  });

  function revealFragment(fragment: string, scroll = true) {
    const target = document.getElementById(fragment);
    if (!target) return;
    let disclosure = target.closest('details');
    while (disclosure) {
      disclosure.open = true;
      disclosure = disclosure.parentElement?.closest('details') ?? null;
    }
    if (scroll) target.scrollIntoView();
  }

  function restoreHash() {
    readBrowserUrl();
    const fragment = window.location.hash.slice(1);
    void tick().then(() => revealFragment(fragment));
  }

  function restoreHistory() {
    readBrowserUrl();
    const fragment = window.location.hash.slice(1);
    void tick().then(() => revealFragment(fragment, false));
  }

  afterNavigate(({ type, to, shallow }) => {
    if (!mounted) return;
    readBrowserUrl();
    if (shallow) return;
    // A cross-view link can target an entry that appears only after this redraw.
    if ((type === 'link' || type === 'goto') && to?.url.hash) {
      const targetUrl = window.location.href;
      const fragment = to.url.hash.slice(1);
      void tick().then(() => {
        if (window.location.href === targetUrl) revealFragment(fragment);
      });
    }
  });

  onMount(() => {
    readBrowserUrl();
    window.addEventListener('popstate', restoreHistory);
    window.addEventListener('hashchange', restoreHash);
    void tick().then(async () => {
      // The router's root must be mounted before its history APIs are called.
      const initial = parseView(new URL(window.location.href).searchParams, data.providers);
      if (!initial.error) {
        const canonical = viewUrl(initial.state);
        if (canonical.href !== window.location.href) {
          await goto(canonical, { shallow: true, replace: true, state: page.state });
        }
      }
      await tick();
      if (window.location.hash) revealFragment(window.location.hash.slice(1));
    });
    return () => {
      window.removeEventListener('popstate', restoreHistory);
      window.removeEventListener('hashchange', restoreHash);
    };
  });
</script>

<PageMeta title="Agent incidents" />
<main id="main-content" tabindex="-1">
  <header>
    <h1 id="page-title" tabindex="-1">Agent incidents</h1>
    <div class="introduction"><TimelineIntro /></div>
  </header>

  <div class="controls" class:monthly={comparison}>
    <div class="view-controls">
      <ChronologyControl mode={view.mode} counts={comparison} disabled={!mounted || !!viewError} onchange={(mode) => changeView({ ...view, mode })} />
      <button
        class="order-control"
        type="button"
        aria-label="Oldest first"
        aria-pressed={view.order === 'asc'}
        title={view.order === 'asc' ? 'Oldest first · Switch to newest first' : 'Newest first · Switch to oldest first'}
        disabled={!mounted || !!viewError}
        onclick={() => changeView({ ...view, order: view.order === 'asc' ? 'desc' : 'asc' })}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M4 6h9M4 12h6M4 18h3M18 5v14" />
          <path d={view.order === 'asc' ? 'm14 9 4-4 4 4' : 'm14 15 4 4 4-4'} />
        </svg>
      </button>
    </div>
    <DateHistogram records={matched} year={view.year} month={view.month} mode={view.mode} disabled={!mounted || !!viewError}
      onchange={(year, month) => changeView({ ...view, year, month })} />
    <div class="filter-row">
      <FilterPanel providers={visibleProviders} {evaluatorOnlyIds} {view} count={viewError ? '' : count}
        disabled={!mounted || !!viewError} onchange={changeView} />
    </div>

    <noscript><p class="no-script">Filtering and chronology controls need JavaScript. The full timeline is shown below in incident-date order.</p></noscript>
  </div>

  <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">{mounted ? viewError ? 'This timeline view is unavailable. Reset the view to show the timeline.' : `${count}. ${chronologyLabels[view.mode]}. ${ordering}.` : ''}</p>

  {#if view.year && view.month && incidents.length}
    {#key view.year + view.month}
      <MonthlyBreakdown records={matched} mode={view.mode} year={view.year} month={view.month} order={view.order} demo={data.demo} />
    {/key}
  {/if}

  <TimelineJumpNav items={jumpItems} mode={view.mode} />

  <div id="timeline" tabindex="-1">
    {#if viewError}
      <section class="empty-state error-state" aria-labelledby="filter-error">
        <h2 id="filter-error">Timeline view unavailable</h2>
        <p>{viewError}</p>
        <button class="text-button" type="button" onclick={() => changeView(defaultState)}>Reset the view</button>
      </section>
    {:else if data.incidents.length === 0}
      <section class="empty-state" aria-labelledby="empty-title">
        <h2 id="empty-title">No incidents published yet</h2>
        <p>Reports will appear here with their sources and dates once they have been reviewed.</p>
      </section>
    {:else if incidents.length === 0}
      <section class="empty-state" aria-labelledby="no-matches">
        <h2 id="no-matches">No {noun} match the selected filters.</h2>
        <button class="text-button" type="button" onclick={() => changeView({ ...view, providerIds: [], contexts: [], behaviours: [], year: undefined, month: undefined })}>Reset filters</button>
      </section>
    {:else}
      {#if view.mode === 'reported'}
        <ReportTimeline {incidents} providers={data.providers} order={view.order} demo={data.demo} {incidentHref} />
      {:else}
        <Timeline {incidents} mode={view.mode} providers={data.providers} order={view.order} demo={data.demo} />
      {/if}
    {/if}
  </div>

</main>
<BackToTop />

<style>
  main { padding-top: 32px; }
  header { display: grid; grid-template-columns: 39% 1fr; gap: 30px; margin-bottom: 16px; }
  h1 { margin: 0; font-size: clamp(44px, 4.1vw, 56px); line-height: 1.05; letter-spacing: -0.048em; font-weight: 700; }
  .controls { margin-bottom: 26px; }
  .controls.monthly { margin-bottom: 6px; }
  .view-controls { display: flex; align-items: center; justify-content: space-between; gap: 16px; border-bottom: 1px solid var(--rule); }
  .order-control { display: grid; place-items: center; flex-shrink: 0; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--ink); }
  .order-control:disabled { cursor: not-allowed; opacity: 0.45; }
  @media (hover: hover) {
    .order-control:hover:not(:disabled) { background: var(--hover); }
  }
  .filter-row { margin-top: 8px; }
  .empty-state { margin-top: 40px; border-top: 1px solid var(--rule); padding: 48px 0 64px; max-width: 760px; }
  .empty-state h2 { margin: 0; font-size: 32px; font-weight: 650; letter-spacing: -0.035em; line-height: 1.2; }
  .empty-state p { margin: 16px 0 0; max-width: 57ch; font-size: 17px; line-height: 1.6; }
  .text-button { margin: 16px 0 0; padding: 10px 0; min-height: 44px; border: 0; background: transparent; font-size: 16px; text-align: left; text-decoration: underline; text-underline-offset: 4px; }
  .no-script { font-size: 14px; color: var(--secondary); line-height: 1.5; }
  @media (max-width: 1023px) {
    main { padding-top: 0; }
    header { display: block; margin: 0; }
    /* The masthead already names the page. Keep the heading as a focus target. */
    h1 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .introduction { display: none; }
    .filter-row { margin-top: 0; border-bottom: 1px solid var(--rule); }
    .controls { margin-bottom: 16px; }
  }
  @media (max-width: 639px) {
    .view-controls { gap: 6px; }
    .empty-state { margin-top: 28px; padding: 32px 0; }
    .empty-state h2 { font-size: 28px; }
    .empty-state p { font-size: 16px; }
  }
</style>
