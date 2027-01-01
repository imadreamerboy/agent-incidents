<script lang="ts">
  import PageMeta from '#lib/components/PageMeta.svelte';
  import { formatDate } from '#lib/timeline/index.ts';
  import type { PageProps } from './$types';
  let { data }: PageProps = $props();
</script>

<PageMeta title="What’s new" description="New cases, updates and corrections to the Agent incidents timeline." />
<main class="document" id="main-content" tabindex="-1">
  <h1 id="page-title" tabindex="-1">What’s new</h1>
  <p class="lead">Additions and corrections since {formatDate(data.items[data.items.length - 1].changedOn)}. Dates show when the timeline changed.</p>
  <p class="feeds"><a href="/changes.rss" data-sveltekit-reload>RSS feed</a> <a href="/changes.json" data-sveltekit-reload>JSON feed</a></p>
  <ol class="open-list">
    {#each data.items as item (item.id)}
      <li id={item.id}>
        <p class="metadata"><time datetime={item.changedOn}>{formatDate(item.changedOn)}</time> · <span>{item.kind}</span></p>
        <h2><a href={'/incidents/' + item.incidentId + '/'}>{item.title}</a></h2>
        <p>{item.summary}</p>
        <p class="references">
          {#each item.sources as source}
            {#if data.demo}{source.label}{:else}<a href={source.url}>{source.label} ↗</a>{/if}
          {/each}
        </p>
      </li>
    {/each}
  </ol>
</main>

<style>
  .feeds, .references { display: flex; flex-wrap: wrap; gap: 6px 20px; font-size: 14px; }
  .metadata span { text-transform: capitalize; }
  .open-list li { padding: 24px 0; scroll-margin-top: 20px; }
  .open-list h2 { font-size: 21px; margin: 8px 0; }
  h2 a { text-decoration: none; }
  h2 a:hover { text-decoration: underline; }
  .open-list .references { margin-top: 14px; color: var(--secondary); }
</style>
