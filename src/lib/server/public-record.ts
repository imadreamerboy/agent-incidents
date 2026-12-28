import type { Incident, IncidentDate } from '../content/schema';

function publicDate(date: IncidentDate): IncidentDate {
  if (date.kind === 'unknown') return date;
  const { evidenceNote, ...rest } = date;
  return rest;
}

/** Keep editorial notes out of prerendered pages and navigation payloads. */
export function publicRecord(record: Incident): Incident {
  const { contextEvidence, reportedDateEvidence, ...fields } = record;
  return {
    ...fields,
    incidentDate: publicDate(record.incidentDate),
    sources: record.sources.map(({ evidenceNote, ...source }) => source),
    events: record.events.map(event => ({ ...event, date: publicDate(event.date) }))
  };
}
