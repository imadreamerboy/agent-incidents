<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';

  import type { Mode } from '#lib/timeline/index.ts';

  type JumpItem = { id: string; label: string; date: string; detail?: string };
  let { items, mode }: { items: JumpItem[]; mode: Mode } = $props();
  let map: HTMLOListElement | undefined = $state();
  let previewBox: HTMLDivElement | undefined = $state();
  let activeId = $state('');
  let activeIndex = $derived(items.findIndex(item => item.id === activeId));
  let unit = $derived(mode === 'reported' ? 'report month' : 'incident');
  let previewId = $state<string | null>(null);
  let previewPosition = $state({ top: 0, right: 0 });
  let previewItem = $derived(items.find((item) => item.id === previewId));
  let hoveredLink: HTMLAnchorElement | null = null;
  let focusedLink = $state.raw<HTMLAnchorElement | null>(null);
  let tabStop = $derived(focusedLink?.dataset.entryId ?? activeId);
  let drag: { pointerId: number; startY: number; index?: number } | null = null;
  let dragged = false;
  let previewLink: HTMLAnchorElement | null = null;
  let previewHovered = false;
  let suppressedId: string | null = null;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let previewFrame = 0;

  function accessibleName(item: JumpItem, index: number) {
    return `${index + 1}. ${item.label}. ${item.date}${item.detail ? `. ${item.detail}` : ''}`;
  }
  function clearCloseTimer() { clearTimeout(closeTimer); }
  function dismissPreview() {
    clearCloseTimer();
    suppressedId = previewId;
    previewId = null;
    previewHovered = false;
  }
  function positionPreview() {
    if (!previewId || !previewLink?.isConnected || !map) return;
    const rect = previewLink.getBoundingClientRect();
    const halfHeight = (previewBox?.offsetHeight ?? 120) / 2;
    previewPosition = {
      top: Math.max(24 + halfHeight, Math.min(window.innerHeight - 24 - halfHeight, rect.top + rect.height / 2)),
      right: window.innerWidth - rect.left
    };
  }
  function showPreview(link: HTMLAnchorElement, freshEntry = false) {
    clearCloseTimer();
    const id = link.dataset.entryId;
    if (freshEntry) suppressedId = null;
    if (!id || id === suppressedId) return;
    previewLink = link;
    previewId = id;
    positionPreview();
    window.cancelAnimationFrame(previewFrame);
    previewFrame = window.requestAnimationFrame(positionPreview);
  }
  function schedulePreviewClose() {
    clearCloseTimer();
    closeTimer = setTimeout(() => {
      if (previewHovered) return;
      const link = hoveredLink ?? (focusedLink?.matches(':focus-visible') ? focusedLink : null);
      if (link) showPreview(link);
      else previewId = null;
    }, 120);
  }

  function focusMark(index: number) {
    map?.children[index]?.querySelector('a')?.focus({ preventScroll: true });
  }
  function moveTo(index: number) {
    if (!items[index]) return;
    focusMark(index);
    document.getElementById(items[index].id)?.scrollIntoView({ behavior: 'instant' });
  }

  function navigate(event: KeyboardEvent, index: number) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    // The rail precedes the whole list. Continue reading at the chosen entry.
    if (event.key === 'Tab') {
      const firstLink = document.getElementById(items[index].id)?.querySelector('a');
      if (firstLink) {
        event.preventDefault();
        dismissPreview();
        firstLink.focus();
      }
      return;
    }
    if (event.altKey) return;
    switch (event.key) {
      case 'ArrowUp': index--; break;
      case 'ArrowDown': index++; break;
      case 'Home': index = 0; break;
      case 'End': index = items.length - 1; break;
      default: return;
    }
    event.preventDefault();
    moveTo(Math.max(0, Math.min(items.length - 1, index)));
  }

  function startDrag(event: PointerEvent & { currentTarget: HTMLAnchorElement }) {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    drag = { pointerId: event.pointerId, startY: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function scrub(event: PointerEvent) {
    if (!map || drag?.pointerId !== event.pointerId) return;
    if (!dragged && Math.abs(event.clientY - drag.startY) < 4) return;
    const { top, height } = map.getBoundingClientRect();
    const position = Math.floor((event.clientY - top) / height * items.length);
    const index = Math.max(0, Math.min(items.length - 1, position));
    if (index === drag.index) return;
    dragged = true;
    drag.index = index;
    moveTo(index);
  }

  async function activate(event: MouseEvent & { currentTarget: HTMLAnchorElement }, index: number) {
    dismissPreview();
    // Enter, modified clicks and opening a new tab keep native link behaviour.
    if (!event.detail || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    // Pointer capture sends the release click back to the original link.
    if (dragged) return;
    const url = new URL(event.currentTarget.href);
    if (url.href !== window.location.href) await goto(url, { shallow: true, state: page.state });
    moveTo(index);
    dismissPreview();
  }

  $effect(() => {
    const entries = items;
    const railMap = map;
    if (!railMap || entries.length === 0) {
      activeId = '';
      previewId = null;
      return;
    }
    const targets = entries.map((item) => ({ item, element: document.getElementById(item.id) }));
    const desktop = window.matchMedia('(min-width: 1280px)');
    let frame = 0;
    hoveredLink = null;
    focusedLink = null;
    previewId = null;

    function measure() {
      frame = 0;
      if (!desktop.matches) {
        dismissPreview();
        return;
      }
      const readingLine = Math.min(160, window.innerHeight * 0.25);
      let current = targets[0]?.item.id ?? '';
      for (const { item, element } of targets) {
        if (element && element.getBoundingClientRect().top <= readingLine) current = item.id;
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        current = entries[entries.length - 1].id;
      }
      // A wheel scroll can change the reading position while the rail has focus.
      // Keep the next arrow press relative to the entry now on screen.
      if (current !== activeId && focusedLink && focusedLink.dataset.entryId !== current && !drag) {
        focusMark(entries.findIndex(item => item.id === current));
        dismissPreview();
      }
      activeId = current;
      positionPreview();
    }
    function schedule() { if (!frame) frame = window.requestAnimationFrame(measure); }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && previewId) {
        event.preventDefault();
        dismissPreview();
      }
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('keydown', handleEscape);
    desktop.addEventListener('change', schedule);
    schedule();
    return () => {
      drag = null;
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(previewFrame);
      clearCloseTimer();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('keydown', handleEscape);
      desktop.removeEventListener('change', schedule);
      hoveredLink = null;
      focusedLink = null;
    };
  });
</script>

{#snippet step(direction: -1 | 1)}
  {@const label = (direction === -1 ? 'Previous ' : 'Next ') + unit}
  <button type="button" class="step" tabindex="-1" aria-label={label} title={label}
    disabled={!items[activeIndex + direction]} onclick={() => moveTo(activeIndex + direction)}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor"
      stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
      <path d={direction === -1 ? 'm4 11 5-5 5 5' : 'm4 7 5 5 5-5'} />
    </svg>
  </button>
{/snippet}

{#if items.length > 0}
  <nav class="jump-nav" aria-label={mode === 'reported' ? 'Report months' : 'Timeline entries'}>
    {#if activeId && items.length > 1}
      <span class="sr-only" id="jump-help">Use the up and down arrows to browse. Tab to read the entry or press Enter to follow the link.</span>
      <span class="position" aria-hidden="true">{activeIndex + 1} / {items.length}</span>
      {@render step(-1)}
    {/if}
    <ol class="jump-map" bind:this={map} style:height={`${items.length * 26}px`}>
      {#each items as item, index (item.id)}
        <li>
          <a href={`#${item.id}`} data-entry-id={item.id} aria-label={accessibleName(item, index)}
            aria-current={activeId === item.id ? 'location' : undefined}
            tabindex={tabStop && tabStop !== item.id ? -1 : 0}
            aria-describedby={activeId && items.length > 1 ? 'jump-help' : undefined}
            draggable="false"
            onkeydown={(event) => navigate(event, index)}
            onpointerdown={startDrag}
            onpointermove={scrub}
            onlostpointercapture={(event) => { if (drag?.pointerId === event.pointerId) drag = null; }}
            onmouseenter={(event) => { hoveredLink = event.currentTarget; showPreview(event.currentTarget, true); }}
            onmouseleave={() => { hoveredLink = null; schedulePreviewClose(); }}
            onfocus={(event) => { focusedLink = event.currentTarget; showPreview(event.currentTarget, true); }}
            onblur={() => { focusedLink = null; schedulePreviewClose(); }}
            onclick={(event) => activate(event, index)}
          ><span aria-hidden="true"></span></a>
        </li>
      {/each}
    </ol>
    {#if activeId && items.length > 1}{@render step(1)}{/if}
  </nav>

  {#if previewItem}
    <div class="jump-label" bind:this={previewBox} aria-hidden="true"
      style:top={`${previewPosition.top}px`} style:right={`${previewPosition.right}px`}
      onmouseenter={() => { previewHovered = true; clearCloseTimer(); }}
      onmouseleave={() => { previewHovered = false; schedulePreviewClose(); }}>
      <strong>{previewItem.label}</strong><span>{previewItem.date}</span>
      {#if previewItem.detail}<span>{previewItem.detail}</span>{/if}
      {#if items.length > 1}<span>Drag or use ↑ ↓ to browse</span>{/if}
    </div>
  {/if}
{/if}

<style>
  .jump-nav, .jump-label { display: none; }
  @media (min-width: 1280px) {
    .jump-nav {
      display: flex; flex-direction: column; justify-content: center;
      position: fixed; z-index: 20; top: 16px; bottom: 72px; width: 44px;
      right: max(4px, calc((100% - var(--site-max-width)) / 2 + 4px));
      pointer-events: none;
    }
    .position { text-align: center; font-variant-numeric: tabular-nums; color: var(--secondary); font-size: 11px; line-height: 20px; }
    .step {
      display: grid; place-items: center; flex: 0 0 36px; border: 0; padding: 0;
      color: var(--ink); background: transparent; pointer-events: auto;
    }
    .step:disabled { color: var(--rule); }
    .step:hover:enabled { background: var(--hover); }
    ol { list-style: none; margin: 0; padding: 0; }
    li { margin: 0; padding: 0; }
    .jump-map {
      display: flex; flex-direction: column; min-height: 0; pointer-events: auto;
      box-shadow: inset -1px 0 0 var(--rule);
    }
    .jump-map li { flex: 1; min-height: 0; }
    .jump-map a {
      touch-action: pinch-zoom; user-select: none; -webkit-user-select: none;
      display: flex; align-items: center; justify-content: flex-end; width: 100%; height: 100%; padding-right: 4px;
    }
    .jump-map a:active { cursor: grabbing; }
    .jump-map a > span {
      width: 28px; height: 4px; background: var(--edge); transform: scaleX(0.5714) scaleY(0.5);
      transform-origin: right center; transition: transform 120ms ease, opacity 120ms ease;
    }
    .jump-map a:not([aria-current]):is(:hover, :focus-visible) > span {
      background: var(--secondary); transform: scaleX(0.8571) scaleY(0.75);
    }
    .jump-map a[aria-current] > span { background: var(--ink); transform: none; }
    .jump-map a:focus-visible { outline-offset: -2px; }
    .jump-map a:focus-visible > span { transition: none; }
    .jump-label {
      display: grid; gap: 4px; position: fixed; z-index: 21; width: max-content; max-width: 220px;
      padding: 8px 12px; border-left: 1px solid var(--rule); background: var(--paper); color: var(--ink);
      font-size: 13px; line-height: 1.4; transform: translateY(-50%); overflow-wrap: anywhere;
    }
    .jump-label strong { font-weight: 500; }
    .jump-label > span { color: var(--secondary); font-size: 12px; }
  }
  @media (prefers-reduced-motion: reduce) { .jump-map a > span { transition: none; } }
</style>
