<script lang="ts">
  import type { Provider } from '#lib/content/schema.ts';
  import { contexts, behaviours, behaviourLabels } from '#lib/content/facets.ts';
  import { CONTEXT_LABELS, toggleProvider, type ViewState } from '#lib/timeline/index.ts';
  import ProviderFilters from './ProviderFilters.svelte';

  let { providers, evaluatorOnlyIds, view, count, disabled, onchange }: {
    providers: Provider[]; evaluatorOnlyIds: string[]; view: ViewState;
    count: string; disabled: boolean; onchange: (next: ViewState) => void;
  } = $props();

  let expanded = $state(false);
  let toggle: HTMLButtonElement;
  let active = $derived([
    ...providers.filter(p => view.providerIds.includes(p.id)).map(p => p.name),
    ...(view.contexts ?? []).map(key => CONTEXT_LABELS[key]),
    ...(view.behaviours ?? []).map(key => behaviourLabels[key])
  ]);
</script>

<div class="bar">
  <button class="toggle" bind:this={toggle} aria-controls="filters" aria-expanded={expanded} {disabled}
    onclick={() => { expanded = !expanded; toggle.focus(); }}>
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5">
      <path d="M1 6h4m4 0h10M1 14h10m4 0h4"/><circle cx="7" cy="6" r="2"/><circle cx="13" cy="14" r="2"/>
    </svg>
    Filters{active.length ? ' (' + active.length + ')' : ''}
  </button>
  {#if active.length}
    <button class="clear" {disabled} onclick={() => onchange({ ...view, providerIds: [], contexts: [], behaviours: [] })}>Clear filters</button>
  {/if}
  {#if count}<span class="count" aria-hidden="true">{count}</span>{/if}
</div>
{#if !expanded && active.length}<p class="selection">{active.join(' · ')}</p>{/if}
<div id="filters" class:expanded>
  <ProviderFilters {providers} {evaluatorOnlyIds} selected={view.providerIds} {disabled}
    ontoggle={(id) => onchange({ ...view, providerIds: toggleProvider(view.providerIds, id) })}
    onreset={() => onchange({ ...view, providerIds: [] })} />
  <div class="facets">
    <div role="group" aria-label="Execution context">
      <span>Setting</span>
      {#each contexts as id}
        <button {disabled} aria-pressed={view.contexts?.includes(id) ?? false}
          onclick={() => onchange({ ...view, contexts: toggleProvider(view.contexts ?? [], id) })}>{CONTEXT_LABELS[id]}</button>
      {/each}
      {#if view.contexts?.length}
        <button class="clear" {disabled} onclick={() => onchange({ ...view, contexts: [] })}>Clear setting</button>
      {/if}
    </div>
    <div role="group" aria-label="Behaviour">
      <span>Behaviour</span>
      {#each behaviours as id}
        <button {disabled} aria-pressed={view.behaviours?.includes(id) ?? false}
          onclick={() => onchange({ ...view, behaviours: toggleProvider(view.behaviours ?? [], id) })}>{behaviourLabels[id]}</button>
      {/each}
    </div>
  </div>
  {#if view.behaviours?.length}<p class="note">Behaviour tags cover a selection of cases. <a href="/about/#methodology">How I classify them</a></p>{/if}
</div>

<style>
  .bar, .facets, [role='group'], button { display: flex; flex-wrap: wrap; align-items: center; }
  .bar { gap: 0 12px; float: right; margin: 0 0 0 16px; }
  .count, .selection, .note { color: var(--secondary); font-size: 14px; line-height: 1.45; }
  .count { padding: 12px 0; }
  .facets { clear: both; gap: 0 24px; }
  [role='group'] { gap: 2px; }
  [role='group'] span { margin-right: 8px; font-size: 13px; font-weight: 600; }
  button { color: var(--secondary); min-height: 44px; padding: 6px 10px; font-size: 14px; border: 1px solid transparent; border-radius: 5px; background: transparent; }
  button[aria-pressed='true'] { background: var(--hover); border-color: var(--rule); color: var(--ink); font-weight: 600; }
  .clear { padding-inline: 0; color: var(--ink); text-decoration: underline; text-underline-offset: 3px; }
  .toggle, .selection { display: none; }
  .note { margin: 6px 0; }
  @media (hover: hover) { button:hover { color: var(--ink); background: var(--hover); } }
  @media (min-width: 1024px) and (max-width: 1151px) {
    .facets { display: block; }
    [role='group'] button { padding-inline: 6px; }
  }
  @media (max-width: 1023px) {
    .bar { float: none; margin: 0; }
    .toggle { display: flex; gap: 7px; color: var(--ink); font-weight: 600; padding-left: 0; }
    .count { margin-left: auto; font-size: 13px; padding: 4px 0; }
    .selection { display: block; margin: 0 0 8px; }
    #filters:not(.expanded) { display: none; }
    .facets { display: block; }
    [role='group'] { border-top: 1px solid var(--rule); padding: 8px 0; }
    [role='group'] span { width: 100%; margin: 4px 0; }
  }
</style>
