import { contexts, behaviours, type Behaviour } from '../content/facets';
import type { Incident, IncidentDate, IncidentEvent, Provider, Source } from '../content/schema';

export type Mode = 'incident' | 'first' | 'reported';
export const chronologyLabels = { incident: 'Incident date', first: 'First reported', reported: 'Sources' } as const;
export type Order = 'asc' | 'desc';
export const CONTEXT_LABELS = { 'external-deployment': 'External deployment', 'internal-deployment': 'Internal deployment', training: 'Training', evaluation: 'Evaluation', mixed: 'Mixed contexts', unknown: 'Unknown context', 'related-security': 'Related security incident' } as const;
export type ViewState = { mode: Mode; order: Order; providerIds: string[]; contexts?: Incident['context'][]; behaviours?: Behaviour[]; year?: string; month?: string };
export type IncidentGroup = { id: 'dated' | 'unknown'; label: string | null; incidents: Incident[] };
export type EventGroup = { id: 'dated' | 'unknown'; label: string | null; events: IncidentEvent[] };
export type ReportEntry = { id: string; incident: Incident; source: Source };
export type ReportGroup = { id: string; label: string; date: string | null; entries: ReportEntry[] };
export type ReportMonthGroup = { id: string; month: string | null; label: string; sourceCount: number };

function parseSelection<T extends string>(raw: string | null, valid: readonly T[]): T[] | null {
  if (raw === null) return [];
  const values = [...new Set(raw.split(','))].sort();
  return values.every((value): value is T => valid.some(id => id === value)) ? values : null;
}

export function parseView(search: URLSearchParams, providers: Provider[]): { state: ViewState; error: string | null } {
  const initial: ViewState = { mode: 'incident', order: 'desc', providerIds: [] };
  for (const key of ['mode', 'order', 'providers', 'year', 'month', 'context', 'behaviour']) {
    if (search.getAll(key).length > 1) return { state: initial, error: `Unrecognised filter: repeated ${key} parameter.` };
  }
  const mode = search.get('mode') ?? 'incident';
  if (mode !== 'incident' && mode !== 'first' && mode !== 'reported') return { state: initial, error: 'Unrecognised filter: choose Incident date, First reported or Sources.' };
  const order = search.get('order') ?? 'desc';
  if (order !== 'asc' && order !== 'desc') return { state: { ...initial, mode }, error: 'Unrecognised filter: choose ascending or descending order.' };
  const raw = search.get('providers');
  const ids = raw === null ? [] : raw.split(',');
  const allowed = new Set(providers.map((provider) => provider.id));
  if (ids.some((id) => !allowed.has(id))) return { state: { mode, order, providerIds: [] }, error: 'Unrecognised filter: one or more providers or evaluators are invalid.' };
  if (search.has('q')) {
    return { state: initial, error: 'Search is not available in this timeline preview.' };
  }
  const state: ViewState = { mode, order, providerIds: [...new Set(ids)].sort() };
  const settings = parseSelection(search.get('context'), contexts);
  const actions = parseSelection(search.get('behaviour'), behaviours);
  if (!settings || !actions) return { state: initial, error: 'Unrecognised filter: invalid context or behaviour.' };
  if (settings.length) state.contexts = settings;
  if (actions.length) state.behaviours = actions;
  const year = search.get('year');
  const month = search.get('month');
  if (year !== null) {
    if (!/^\d{4}$/.test(year)) return { state, error: 'Unrecognised filter: choose a four-digit year.' };
    state.year = year;
  }
  if (month !== null) {
    if (!year || !/^(0[1-9]|1[0-2])$/.test(month)) return { state, error: 'Unrecognised filter: choose a year and a month from 01 to 12.' };
    state.month = month;
  }
  return { state, error: null };
}

export function serializeView(state: ViewState): URLSearchParams {
  const search = new URLSearchParams();
  if (state.mode !== 'incident') search.set('mode', state.mode);
  if (state.order !== 'desc') search.set('order', state.order);
  if (state.providerIds.length) search.set('providers', [...new Set(state.providerIds)].sort().join(','));
  if (state.contexts?.length) search.set('context', [...new Set(state.contexts)].sort().join(','));
  if (state.behaviours?.length) search.set('behaviour', [...new Set(state.behaviours)].sort().join(','));
  if (state.year) search.set('year', state.year);
  if (state.month) search.set('month', state.month);
  return search;
}

export function toggleProvider<T extends string>(selected: T[], id: T): T[] {
  return selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id].sort();
}

export function matchingParents(records: Incident[], view: ViewState): Incident[] {
  return filterIncidents(records, view.providerIds).filter(i =>
    (!view.contexts?.length || view.contexts.includes(i.context)) &&
    (!view.behaviours?.length || i.behaviours?.some(b => view.behaviours?.includes(b.id)))
  );
}

/** Only drop recognised timeline targets. Preserve document links and unrelated fragments. */
export function hiddenTarget(hash: string, records: Incident[], view: ViewState): boolean {
  if (!hash) return false;
  const id = hash.slice(1);
  const visible = filterTimelineDate(matchingParents(records, view), view.mode, view.year, view.month);
  if (id.startsWith('group-report-date--')) return view.mode !== 'reported' || !groupReports(visible).some(g => 'group-' + g.id === id);
  if (id === 'group-dated' || id === 'group-unknown') return view.mode === 'reported' || !groupIncidents(visible, view.order, view.mode).some(g => 'group-' + g.id === id);
  const parts = id.split('--');
  if (parts.length === 3 && ['report', 'source', 'event'].includes(parts[0])) {
    const [kind, parent, item] = parts;
    if ((kind === 'report') !== (view.mode === 'reported')) return true;
    const record = visible.find(i => i.id === parent);
    return !record || !(kind === 'event' ? record.events : record.sources).some(s => s.id === item);
  }
  return records.some(i => i.id === id) && (view.mode === 'reported' || !visible.some(i => i.id === id));
}

export function filterIncidents(incidents: Incident[], providerIds: string[]): Incident[] {
  const selected = new Set(providerIds);
  return incidents.filter((incident) => !selected.size || [...incident.providerIds, ...incident.evaluatorIds].some((id) => selected.has(id)));
}

const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
const dateCompare = (a: string, b: string, order: Order) => compare(a, b) * (order === 'asc' ? 1 : -1);
/** Ordering anchor only; displayed dates retain their original precision. */
export function chronologyDate(date: IncidentDate): string | null {
  switch (date.kind) {
    case 'exact': return date.date;
    case 'range': return date.start;
    case 'month': return `${date.month}-01`;
    case 'approximate': return date.sortDate ?? null;
    case 'unknown': return null;
  }
}

/** Each dated incident occupies one bin. In Reports each dated source occupies one bin. */
export function dateHistogram(incidents: Incident[], mode: Mode): Record<string, number[]> {
  const years: Record<string, number[]> = {};
  function count(date: string | null | undefined) {
    if (!date) return;
    const year = date.slice(0, 4);
    const months = years[year] ??= Array<number>(12).fill(0);
    months[Number(date.slice(5, 7)) - 1]++;
  }
  for (const incident of incidents) {
    if (mode === 'incident') count(chronologyDate(incident.incidentDate));
    else if (mode === 'first') count(incident.reportedDate);
    else for (const source of incident.sources) count(source.publishedDate);
  }
  return years;
}

export function filterTimelineDate(incidents: Incident[], mode: Mode, year?: string, month?: string): Incident[] {
  if (!year) return incidents;
  const prefix = month ? `${year}-${month}-` : `${year}-`;
  if (mode === 'incident') {
    return incidents.filter((incident) => chronologyDate(incident.incidentDate)?.startsWith(prefix));
  }
  if (mode === 'first') return incidents.filter(incident => incident.reportedDate.startsWith(prefix));
  return incidents.flatMap((incident) => {
    const sources = incident.sources.filter((source) => source.publishedDate?.startsWith(prefix));
    return sources.length ? [{ ...incident, sources }] : [];
  });
}

/** Compare the same calendar month across dates, before applying the date filter. */
export function monthComparison(records: Incident[], year: string, month: string) {
  const reported = filterTimelineDate(records, 'reported', year, month);
  return {
    dated: filterTimelineDate(records, 'incident', year, month).length,
    firstReported: filterTimelineDate(records, 'first', year, month).length,
    sources: reported.reduce((sum, record) => sum + record.sources.length, 0),
    covered: reported.length
  };
}

export function groupIncidents(incidents: Incident[], order: Order = 'desc', mode: 'incident' | 'first' = 'incident'): IncidentGroup[] {
  const byReport = (a: Incident, b: Incident) => dateCompare(a.reportedDate, b.reportedDate, order) || compare(a.id, b.id);
  if (mode === 'first') {
    return incidents.length ? [{ id: 'dated', label: null, incidents: [...incidents].sort(byReport) }] : [];
  }
  const groups: IncidentGroup[] = [
    { id: 'dated', label: null, incidents: [] },
    { id: 'unknown', label: 'Incident date unknown', incidents: [] }
  ];
  for (const incident of incidents) groups[chronologyDate(incident.incidentDate) === null ? 1 : 0].incidents.push(incident);
  groups[0].incidents.sort((a, b) => dateCompare(chronologyDate(a.incidentDate)!, chronologyDate(b.incidentDate)!, order) || byReport(a, b));
  groups[1].incidents.sort(byReport);
  return groups.filter((group) => group.incidents.length);
}

/** Event chronology is independent of the curated incident and first-report dates. */
export function groupEvents(events: IncidentEvent[]): EventGroup[] {
  const groups: EventGroup[] = [
    { id: 'dated', label: null, events: [] },
    { id: 'unknown', label: 'Event date unknown', events: [] }
  ];
  for (const event of events) groups[chronologyDate(event.date) === null ? 1 : 0].events.push(event);
  // Stable sort preserves the authored sequence for events with the same ordering anchor.
  groups[0].events.sort((a, b) => compare(chronologyDate(a.date)!, chronologyDate(b.date)!));
  return groups.filter((group) => group.events.length);
}

/** Expand sources after incident filtering, so a provider union never duplicates an incident's reports. */
export function groupReports(incidents: Incident[], order: Order = 'desc'): ReportGroup[] {
  const dated = new Map<string, ReportEntry[]>();
  const undated: ReportEntry[] = [];
  for (const incident of incidents) {
    for (const source of incident.sources) {
      // Strict IDs contain no double hyphens, making this tuple encoding unambiguous.
      const entry: ReportEntry = { id: `report--${incident.id}--${source.id}`, incident, source };
      if (!source.publishedDate) undated.push(entry);
      else {
        const entries = dated.get(source.publishedDate) ?? [];
        entries.push(entry);
        dated.set(source.publishedDate, entries);
      }
    }
  }
  const byIdentity = (a: ReportEntry, b: ReportEntry) => compare(a.incident.id, b.incident.id) || compare(a.source.id, b.source.id);
  const groups: ReportGroup[] = [...dated.keys()].sort((a, b) => dateCompare(a, b, order)).map((date) => ({
    id: `report-date--${date}`, label: formatDate(date), date, entries: dated.get(date)!.sort(byIdentity)
  }));
  if (undated.length) groups.push({ id: 'report-date--unknown', label: 'Publication date unknown', date: null, entries: undated.sort(byIdentity) });
  return groups;
}

/** Keep the same order as the timeline, with one row per case and only the relevant citations. */
export function monthRows(records: Incident[], mode: Mode, year: string, month: string, order: Order) {
  const cases = filterTimelineDate(records, mode, year, month);
  const published = mode === 'reported' ? cases : filterTimelineDate(records, 'reported', year, month);
  const publications = new Map<string, { incident: Incident; sources: Source[]; target: string }>();
  for (const group of groupReports(published, order)) {
    for (const { id, incident, source } of group.entries) {
      const row = publications.get(incident.id);
      if (row) row.sources.push(source);
      else publications.set(incident.id, { incident, sources: [source], target: id });
    }
  }
  if (mode === 'reported') {
    return [...publications.values()].map(row => ({ ...row, sourceCount: row.sources.length }));
  }
  return groupIncidents(cases, order, mode).flatMap(group => group.incidents.map(incident => {
    const date = incident.incidentDate;
    const ids = mode === 'first' ? [incident.reportedDateSourceId] : date.kind === 'unknown' ? [] : date.sourceIds;
    return {
      incident, sources: ids.map(id => incident.sources.find(s => s.id === id)!),
      sourceCount: publications.get(incident.id)?.sources.length ?? 0, target: incident.id
    };
  }));
}

/** Navigation only: each month targets its first source in the visible daily chronology. */
export function groupReportMonths(incidents: Incident[], order: Order = 'desc'): ReportMonthGroup[] {
  const groups = new Map<string | null, ReportMonthGroup>();
  for (const group of groupReports(incidents, order)) {
    const month = group.date?.slice(0, 7) ?? null;
    const existing = groups.get(month);
    if (existing) existing.sourceCount += group.entries.length;
    else groups.set(month, {
      id: group.entries[0].id,
      month,
      label: month ? formatMonth(month) : group.label,
      sourceCount: group.entries.length
    });
  }
  return [...groups.values()];
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatMonth(date: string): string {
  const [year, month] = date.split('-');
  return `${months[Number(month) - 1]} ${year}`;
}
export function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  return `${Number(day)} ${months[Number(month) - 1]} ${year}`;
}
export function formatIncidentDate(date: IncidentDate): string {
  switch (date.kind) {
    case 'exact': return formatDate(date.date);
    case 'month': return formatMonth(date.month);
    case 'range': return `${formatDate(date.start)} – ${formatDate(date.end)}`;
    case 'approximate': return date.label;
    case 'unknown': return 'Unknown';
  }
}
