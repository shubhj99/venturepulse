import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  decodeWatchlist, defaultPilotState, encodeWatchlist, filterDeals, makeDealExport,
  pilotSummary, readPilotState, sourceType, validatePilotSnapshot, writePilotState
} from './dist/pilot-model.js';
import {snapshotDate, weeks} from './dist/funding.js';

const snapshot = JSON.parse(readFileSync(new URL('./dist/research-data.json', import.meta.url), 'utf8'));
const deal = (id, amount, overrides = {}) => ({
  id,
  name: id,
  country: 'Spain',
  sector: 'SaaS',
  description: 'B2B software',
  stage: 'Seed',
  announcementDate: weeks.at(-1).start,
  amount,
  currency: 'USD',
  fundingType: 'equity',
  fundingSource: {title: 'Funding announcement', url: 'https://example.org/news'},
  founders: [{name: 'Test Founder', role: 'Co-founder', bio: 'Research fixture', sourceUrl: 'https://example.org/founder'}],
  ...overrides
});

test('country summaries exclude debt from equity and distinguish missing prior coverage from zero', () => {
  const records = [
    deal('large', 9_000_000), deal('small', 1_000_000), deal('unpriced', null),
    deal('loan', 99_000_000, {fundingType: 'debt'}),
    deal('prior-unpriced', null, {announcementDate: weeks.at(-2).start})
  ];
  const summary = pilotSummary(records).find(item => item.country === 'Spain');
  assert.deepEqual(summary.current, {
    cents: 1_000_000_000, rounds: 3, priced: 2, unknown: 1,
    largest: {name: 'large', cents: 900_000_000}, concentration: 90
  });
  assert.equal(summary.previous.cents, null);
  assert.equal(summary.previous.rounds, 1);
  assert.equal(summary.delta, null);
  assert.equal(summary.coverageShift, true);
  assert.equal(summary.qualifies, true);
  const absent = pilotSummary(records).find(item => item.country === 'Sweden');
  assert.equal(absent.current.cents, null);
  assert.equal(absent.current.rounds, 0);
});

test('URL round trips multi-facets and open dossier while rejecting stale or invalid values', () => {
  const parsed = readPilotState(
    '?country=Spain&country=Spain&country=Moon&sector=SaaS&stage=Seed&type=all&week=2001-01-01&sort=founders&dir=asc&deal=dated&watch=1&q=test',
    [deal('dated', 100)]
  );
  assert.deepEqual(parsed, {
    countries: ['Spain'], sectors: ['SaaS'], stages: ['Seed'], type: 'all', week: 'all',
    query: 'test', sort: 'founders', direction: 'asc', watchOnly: true, deal: 'dated'
  });
  assert.deepEqual(readPilotState(writePilotState(parsed), [deal('dated', 100)]), parsed);
});

test('search finds founders across terms and sort leaves undisclosed amounts last', () => {
  const records = [
    deal('Unpriced', null),
    deal('Large', 20_000_000),
    deal('Small', 2_000_000),
    deal('Old', 1_000, {announcementDate: weeks[0].start}),
    deal('Debt', 1, {fundingType: 'debt'})
  ];
  const state = {...defaultPilotState(), query: 'founder SaaS', week: weeks.at(-1).start, direction: 'asc'};
  assert.deepEqual(filterDeals(records, state).map(record => record.id), ['Small', 'Large', 'Unpriced']);
  assert.deepEqual(filterDeals(records, {...state, watchOnly: true}, ['Unpriced']).map(record => record.id), ['Unpriced']);
});

test('exports expose reproducible FX metadata and keep formula-like text literal', () => {
  const row = deal('export', 1_000_000, {name: '\u00a0=2+2', currency: 'EUR', notes: 'Quoted "research", with comma'});
  const payload = JSON.parse(makeDealExport([row], 'json'));
  assert.equal(payload.snapshot.date, snapshotDate);
  assert.equal(payload.records[0].original_amount, 1_000_000);
  assert.equal(payload.records[0].comparable_usd, 1_116_500);
  assert.equal(payload.records[0].eur_usd_reference, 1.1165);
  assert.ok(payload.records[0].fx_source_url.startsWith('https:'));
  assert.equal(payload.records[0].founders[0].sourceUrl, 'https://example.org/founder');
  assert.match(makeDealExport([row], 'csv'), /"'\u00a0=2\+2"/);
  assert.match(makeDealExport([row], 'csv'), /"Quoted ""research"", with comma"/);
});

test('portable watchlists round-trip unique stable IDs and reject malformed imports', () => {
  assert.deepEqual(decodeWatchlist(encodeWatchlist(['dated', 'future-record', 'dated'])), ['dated', 'future-record']);
  assert.throws(() => decodeWatchlist('{"schemaVersion":1,"ids":[]}'), /watchlist export/);
  assert.throws(() => encodeWatchlist(['a/b']), /invalid deal IDs/);
  assert.throws(() => decodeWatchlist('['), /valid JSON/);
});

test('snapshot validation rejects disguised duplicates, impossible dates and invalid evidence', () => {
  assert.equal(validatePilotSnapshot(snapshot).length, 50);
  const record = snapshot.records[0];
  assert.throws(() => validatePilotSnapshot({...snapshot, records: [record, {...record, id: 'alternate', name: record.name.toUpperCase()}]}), /duplicate/);
  assert.throws(() => validatePilotSnapshot({...snapshot, records: [{...record, announcementDate: '2026-11-00'}]}), /invalid deal/);
  assert.throws(() => validatePilotSnapshot({...snapshot, records: [{...record, currency: '__proto__'}]}), /invalid deal/);
  assert.throws(() => validatePilotSnapshot({...snapshot, records: [{...record, founders: [{...record.founders[0], sourceUrl: 'https:bad:invalid'}]}]}), /invalid deal/);
  assert.throws(() => validatePilotSnapshot({...snapshot, records: []}), /cohort incomplete/);
  assert.equal(sourceType(snapshot.records.find(row => row.name === 'Stackship')), 'Issuer or investor');
});
