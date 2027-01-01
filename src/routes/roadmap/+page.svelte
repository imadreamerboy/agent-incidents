<script lang="ts">
  import PageMeta from '#lib/components/PageMeta.svelte';
  import { site } from '#lib/site.ts';
</script>

<PageMeta title="Roadmap" description="Explore monthly counts and see plans for comparing evidence, tagging behaviour, tracing host histories and downloading the collection." />

<main id="main-content" class="document roadmap" tabindex="-1">
  <h1 id="page-title" tabindex="-1">Roadmap</h1>
  <p class="lead">The timeline lets you follow a case back to its sources. Next I want to make it easier to compare what agents did across different cases.</p>

  <section aria-labelledby="available">
    <h2 id="available">Available now</h2>
    <ul class="open-list">
      <li>
        <h3>Monthly breakdowns</h3>
        <p>Pick a month on the <a href="/">timeline</a>. Switch between incident dates, first reports and published sources. Open any row to check the evidence behind a date.</p>
        <p><a href="/?mode=first&amp;year=2026&amp;month=09">See cases first reported in September 2026 →</a></p>
      </li>
      <li>
        <h3>Case pages and updates</h3>
        <p>Filter by provider, evaluator, setting or behaviour. Each case has a summary and sources. Read <a href="/about/#methodology">how I choose cases</a> or follow <a href="/changes/">additions and corrections</a> on the site, by RSS or in JSON.</p>
      </li>
    </ul>
  </section>

  <section aria-labelledby="next">
    <h2 id="next">Planned steps</h2>
    <ol class="open-list">
      <li>
        <h3><span aria-hidden="true">1. </span>Compare evidence across cases</h3>
        <p>I’ll start with <a href="/?behaviour=message-exchange">message exchange</a>. Which reports show agents sending and receiving messages? Which show only that agents used the same website? I’ll show the evidence for each action alongside its date and setting.</p>
      </li>
      <li>
        <h3><span aria-hidden="true">2. </span>Expand behaviour tags</h3>
        <p>I’ll review more cases for actions such as disclosing credentials or trying to bypass access controls. Each tag should link to the evidence and distinguish an attempt from a successful action.</p>
      </li>
      <li>
        <h3><span aria-hidden="true">3. </span>Host histories</h3>
        <p>Show how agents used a website or service over time. Each entry needs a source describing the interaction and a clear account of what remains uncertain.</p>
      </li>
      <li>
        <h3><span aria-hidden="true">4. </span>Collection downloads</h3>
        <p>Publish dated versions of the reviewed records with a guide to the fields and a record of corrections, so readers can reproduce a count.</p>
      </li>
    </ol>
  </section>

  <section aria-labelledby="later">
    <h2 id="later">Under consideration</h2>
    <p>URL checks and WebMCP would let people and agents look up a site. A connection map or an API could help with larger searches. I’ll revisit these ideas once the host histories are reliable and readers have tried the downloads.</p>
  </section>

  <p class="closing">Want to help? <a href="/submit/">Suggest a source or correction</a>, or <a href={site.repositoryUrl}>look through the code on GitHub</a>.</p>
</main>

<style>
  .roadmap .open-list { margin-top: 14px; }
  .roadmap .open-list > li { padding: 15px 0; }
  .roadmap .open-list h3 { margin: 0 0 4px; font-size: 19px; }
  .roadmap .open-list h3 span { margin-right: 0.3em; }
  .roadmap .closing { margin-top: 40px; padding-top: 20px; border-top: 1px solid var(--rule); color: var(--secondary); }
</style>
