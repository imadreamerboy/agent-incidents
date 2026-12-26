import { expect, it } from 'vitest';
import { incidentSchema } from '../../src/lib/content/schema';
import { projectChanges, rss } from '../../src/lib/server/changes';
import { publicRecord } from '../../src/lib/server/public-record';
import example from '../fixtures/incidents/example-incident-a.json';
import rows from '../fixtures/changes.json';

const record = incidentSchema.parse(example);
const project = (raw: unknown) => projectChanges(raw, [record], '2026-12-24');

it.each([
  [rows[0], rows[0]], [{ ...rows[0], changedOn: '2026-11-31' }],
  [{ ...rows[0], changedOn: '2026-12-25' }], [{ ...rows[0], sourceIds: ['foreign'] }],
  [{ ...rows[0], incidentId: 'other' }]
])('rejects invalid change sets', (...items) => {
  expect(() => project(items)).toThrow();
});

it('preserves the original chronology and safely serialises a correction', () => {
  const changes = project(rows);
  expect(changes[0].kind).toBe('corrected');
  expect(rss(changes)).toContain('&lt;review&gt; to “Tasks &amp; reviews”');
  expect(project([...rows].reverse())).toEqual(changes);
  expect(record.reportedDate).toBe('2026-09-18');
  expect(JSON.stringify(publicRecord(record))).not.toContain('contextEvidence');
  expect(JSON.stringify(changes)).not.toContain('contextEvidence');
});
