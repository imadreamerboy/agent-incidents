import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const read = file => JSON.parse(readFileSync(file, 'utf8'));
const records = readdirSync('content/incidents').filter(file => file.endsWith('.json')).sort()
  .map(file => read('content/incidents/' + file));
const head = git('rev-parse', 'HEAD');
if (process.argv.includes('--release')) {
  const remote = git('ls-remote', 'origin', 'refs/heads/main').split(/\s/)[0];
  if (remote !== head || git('status', '--porcelain')) throw new Error('Release requires a clean checkout at remote main.');
  const runs = JSON.parse(execFileSync('gh', ['run', 'list', '--workflow', 'check.yml', '--branch', 'main',
    '--event', 'push', '--commit', head, '--json', 'headSha,conclusion']));
  if (runs[0]?.headSha !== head || runs[0].conclusion !== 'success') throw new Error('Missing successful main push check.');
}
console.log(JSON.stringify({
  head, contentTree: git('rev-parse', 'HEAD:content'),
  homepageSha256: createHash('sha256').update(readFileSync('build/index.html')).digest('hex'),
  updatedDate: read('content/site.json').updatedDate,
  incidents: records.length,
  events: records.flatMap(record => record.events ?? []).length,
  sources: records.flatMap(record => record.sources).length,
  ids: records.map(record => record.id)
}, null, 2));
