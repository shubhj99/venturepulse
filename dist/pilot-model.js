import {
  fx, qualifies, researchCountries, snapshotDate, usdCents, validateResearch,
  weekIndex, weeks, weeklyTotals, wow
} from './funding.js';

export const fundingTypes = ['equity', 'debt', 'mixed', 'grant', 'undisclosed', 'all'];
const sortFields = ['amount', 'date', 'name', 'country', 'founders'];
const validWatchId = /^[a-z0-9][a-z0-9._-]{0,119}$/i;
const maxWatchIds = 500;
export const watchlistMaxBytes = 128 * 1024;

export function defaultPilotState() {
  return {
    countries: [], sectors: [], stages: [], type: 'equity', week: 'all',
    query: '', sort: 'amount', direction: 'desc', watchOnly: false, deal: ''
  };
}

export function readPilotState(search, records) {
  const params = new URLSearchParams(search);
  const state = defaultPilotState();
  const validValues = {
    country: researchCountries,
    sector: records.map(record => record.sector),
    stage: records.map(record => record.stage)
  };
  function selected(key) {
    return Array.from(new Set(params.getAll(key))).filter(value => validValues[key].includes(value));
  }
  state.countries = selected('country');
  state.sectors = selected('sector');
  state.stages = selected('stage');
  if (fundingTypes.includes(params.get('type'))) state.type = params.get('type');
  if (weeks.some(week => week.start === params.get('week'))) state.week = params.get('week');
  if (sortFields.includes(params.get('sort'))) state.sort = params.get('sort');
  if (params.get('dir') === 'asc') state.direction = 'asc';
  state.query = (params.get('q') || '').slice(0, 200);
  state.watchOnly = params.get('watch') === '1';
  if (records.some(record => record.id === params.get('deal'))) state.deal = params.get('deal');
  return state;
}

export function writePilotState(state) {
  const params = new URLSearchParams();
  for (const [key, values] of [['country', state.countries], ['sector', state.sectors], ['stage', state.stages]]) {
    for (const value of values) params.append(key, value);
  }
  if (state.type !== 'equity') params.set('type', state.type);
  if (state.week !== 'all') params.set('week', state.week);
  if (state.query) params.set('q', state.query);
  if (state.sort !== 'amount') params.set('sort', state.sort);
  if (state.direction === 'asc') params.set('dir', 'asc');
  if (state.watchOnly) params.set('watch', '1');
  if (state.deal) params.set('deal', state.deal);
  return params.size ? '?' + params.toString() : '';
}

function countryWeek(rows, totals, index) {
  let largest = null;
  for (const record of rows) {
    if (weekIndex(record.announcementDate) !== index) continue;
    const cents = usdCents(record);
    if (cents !== null && (largest === null || cents > largest.cents)) {
      largest = {name: record.name, cents};
    }
  }
  return {
    ...totals,
    largest,
    concentration: largest && totals.cents > 0 ? 100 * largest.cents / totals.cents : null
  };
}

export function pilotSummary(records, type = 'equity') {
  return researchCountries.map(country => {
    const countryRecords = records.filter(record => record.country === country);
    const rows = countryRecords.filter(record => type === 'all' || record.fundingType === type);
    const observations = weeklyTotals(countryRecords, country, type)
      .map((totals, index) => countryWeek(rows, totals, index));
    const current = observations.at(-1);
    const previous = observations.at(-2);
    return {
      country,
      current,
      previous,
      weeks: observations,
      delta: wow(current.cents, previous.cents),
      coverageShift: current.rounds !== previous.rounds || current.unknown !== previous.unknown,
      qualifies: qualifies(countryRecords, country),
      tracked: countryRecords.length
    };
  });
}

export function filterDeals(records, state, watchIds = []) {
  const saved = new Set(watchIds);
  const words = state.query.toLocaleLowerCase('en').trim().split(/\s+/).filter(Boolean);
  const selectedWeek = weeks.findIndex(week => week.start === state.week);
  const results = records.filter(record => {
    if (state.countries.length && !state.countries.includes(record.country)) return false;
    if (state.sectors.length && !state.sectors.includes(record.sector)) return false;
    if (state.stages.length && !state.stages.includes(record.stage)) return false;
    if (state.type !== 'all' && record.fundingType !== state.type) return false;
    if (state.watchOnly && !saved.has(record.id)) return false;
    if (selectedWeek >= 0 && weekIndex(record.announcementDate) !== selectedWeek) return false;
    const tokens = [
      record.name, record.country, record.sector, record.stage,
      record.description, ...record.founders.map(founder => founder.name)
    ].join(' ').toLocaleLowerCase('en');
    return words.every(word => tokens.includes(word));
  });
  const getValue = {
    amount: usdCents,
    date: record => record.announcementDate,
    name: record => record.name,
    country: record => record.country,
    founders: record => record.founders.length
  }[state.sort];
  const direction = state.direction === 'asc' ? 1 : -1;
  return results.sort((a, b) => {
    const left = getValue(a);
    const right = getValue(b);
    if (left === null && right !== null) return 1;
    if (right === null && left !== null) return -1;
    const comparison = left === null ? 0 : typeof left === 'number'
      ? left - right : left.localeCompare(right, 'en');
    return direction * comparison || a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id);
  });
}

const issuerHosts = new Set([
  'syncrowin.com.au', 'vudoo.com', 'q-ctrl.com', 'return.energy', 'kpnventures.com',
  'hardt.global', 'photonbridge.com', 'greenvoltis.com', 'pixelsystems.com', 'legora.com',
  'optics11.com', 'vectorytx.com', 'allox.bio', 'artiso.ai', 'yk-robotics.com',
  'hawkbiosystems.com', 'nouscom.com', 'pentagreen.com', 'lightframe.tech',
  'inverto.earth', 'almi.se'
]);
const pressWireHosts = new Set(['prnewswire.com', 'einnews.com', 'mynewsdesk.com', 'streetinsider.com']);
const editorialHosts = new Set([
  'forbes.com.au', 'thesaasnews.com', 'startupdaily.net', 'securityweek.com', 'oresundstartups.com',
  'thenextweb.com', 'eu-startups.com', 'cincodias.elpais.com', 'mekawire.com', 'firstwordpharma.com',
  'moneycab.com', 'medinside.ch', 'europapress.es'
]);

export function sourceType(record) {
  const host = new URL(record.fundingSource.url).hostname.replace(/^www\./, '');
  if (issuerHosts.has(host)) return 'Issuer or investor';
  if (pressWireHosts.has(host)) return 'Press release distributor';
  if (editorialHosts.has(host)) return 'Editorial reporting';
  return 'Secondary summary';
}

function weekStart(record) {
  return weeks[weekIndex(record.announcementDate)]?.start ?? null;
}

function exportRow(record) {
  const cents = usdCents(record);
  const converted = cents !== null && record.currency !== 'USD';
  return {
    deal_id: record.id,
    company: record.name,
    country: record.country,
    country_basis: 'Reported operating base; see research notes for attribution caveats',
    sector: record.sector,
    stage: record.stage,
    financing_type: record.fundingType,
    announced_on: record.announcementDate,
    week_start: weekStart(record),
    original_amount: record.amount,
    original_currency: record.currency,
    amount_qualifier: record.amountQualifier ?? null,
    amount_status: record.amount === null ? 'undisclosed' : 'disclosed',
    comparable_usd: cents === null ? null : cents / 100,
    usd_basis: cents === null ? null : converted ? 'Fixed ECB reference rates' : 'Original USD amount',
    fx_date: converted ? fx.date : null,
    fx_source_url: converted ? fx.source : null,
    eur_usd_reference: converted ? fx.perEuro.USD / 10000 : null,
    eur_original_currency_reference: converted ? fx.perEuro[record.currency] / 10000 : null,
    reported_usd_equivalent: record.usdAmount ?? null,
    reported_usd_source_url: record.usdSource?.url ?? null,
    funding_source_title: record.fundingSource.title,
    funding_source_url: record.fundingSource.url,
    source_type: sourceType(record),
    founder_names: record.founders.map(founder => founder.name).join('; '),
    founder_evidence_urls: record.founders.map(founder => founder.sourceUrl).join(' '),
    description: record.description,
    research_notes: record.notes ?? null,
    snapshot_date: snapshotDate,
    snapshot_period_start: weeks[0].start,
    snapshot_period_end: weeks.at(-1).end,
    coverage: 'Curated cohort of sourced announcements',
    retained_from_snapshot: record.retainedFromResearchDate ?? null
  };
}

function csvCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return String(value);
  const plain = String(value);
  // Excel can evaluate a formula even when its containing CSV field is quoted.
  const safe = /^[\s\p{Cf}]*[=+\-@]|^[\t\r\n]/u.test(plain) ? "'" + plain : plain;
  return '"' + safe.replaceAll('"', '""') + '"';
}

const exportFields = Object.keys(exportRow({
  announcementDate: '', amount: null, fundingSource: {url: 'https://example.org'}, founders: []
}));

export function makeDealExport(records, format) {
  const rows = records.map(exportRow);
  if (format.toLowerCase() === 'json') {
    return JSON.stringify({
      schemaVersion: 1,
      snapshot: {date: snapshotDate, start: weeks[0].start, end: weeks.at(-1).end, coverage: 'curated cohort'},
      fx,
      records: rows.map((row, index) => ({...row, founders: records[index].founders}))
    }, null, 2);
  }
  if (format.toLowerCase() !== 'csv') throw new Error('Choose CSV or JSON.');
  return '\uFEFF' + [exportFields.join(','), ...rows.map(row => exportFields.map(field => csvCell(row[field])).join(','))].join('\r\n');
}

function checkedWatchIds(ids) {
  if (!Array.isArray(ids) || ids.length > maxWatchIds ||
    ids.some(id => typeof id !== 'string' || !validWatchId.test(id))) {
    throw new Error('This watchlist has invalid deal IDs or exceeds 500 entries.');
  }
  return Array.from(new Set(ids));
}

export function encodeWatchlist(ids) {
  return JSON.stringify({kind: 'venturepulse-watchlist', schemaVersion: 1, ids: checkedWatchIds(ids)}, null, 2);
}

export function decodeWatchlist(text) {
  if (typeof text !== 'string' || text.length > watchlistMaxBytes) throw new Error('Watchlist file is too large.');
  let file;
  try {
    file = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Watchlist file must be valid JSON.');
  }
  if (file?.kind !== 'venturepulse-watchlist' || file.schemaVersion !== 1) {
    throw new Error('Choose a VenturePulse watchlist export.');
  }
  return checkedWatchIds(file.ids);
}

function httpsLink(value) {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function validatePilotSnapshot(document) {
  if (document?.schemaVersion !== 1 || document.researchedAt !== snapshotDate ||
    document.windowStart !== weeks[0].start || document.windowEnd !== weeks.at(-1).end) {
    throw new Error('The research file does not match the active reporting period.');
  }
  if (!Array.isArray(document.records)) throw new Error('The research file is missing deal records.');
  const publishedRounds = new Set();
  for (const record of document.records) {
    if (!record || !validWatchId.test(record.id ?? '') ||
      ![record.name, record.country, record.sector, record.stage, record.description, record.fundingSource?.title].every(isText) ||
      !isDate(record.announcementDate) || !httpsLink(record.fundingSource?.url) ||
      (record.amount !== null && (!Object.hasOwn(fx.perEuro, record.currency) || usdCents(record) === null)) ||
      !Array.isArray(record.founders) || record.founders.some(founder => (
        !founder || ![founder.name, founder.role, founder.bio].every(isText) || !httpsLink(founder.sourceUrl)
      ))) {
      throw new Error('The research file contains an invalid deal or evidence entry.');
    }
    const roundKey = [record.name.trim().normalize('NFKC').toLocaleLowerCase('en'), record.country, record.announcementDate].join('|');
    if (publishedRounds.has(roundKey)) throw new Error('The research file contains a duplicate company announcement.');
    publishedRounds.add(roundKey);
  }
  const records = validateResearch(document.records);
  for (const country of researchCountries) {
    const cohort = records.filter(record => record.country === country);
    if (cohort.length !== 10) throw new Error('Research cohort incomplete for ' + country + '.');
    if (!qualifies(cohort, country)) throw new Error('Funding threshold was not met for ' + country + '.');
  }
  return records;
}
