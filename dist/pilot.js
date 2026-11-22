import {dateLabel, fx, periodLabel, snapshotDate, snapshotLabel, usdCents, weeks, wow} from './funding.js';
import {
  decodeWatchlist, defaultPilotState, encodeWatchlist, filterDeals, fundingTypes,
  makeDealExport, pilotSummary, readPilotState, sourceType, validatePilotSnapshot,
  watchlistMaxBytes, writePilotState
} from './pilot-model.js';

const byId = id => document.getElementById(id);
const html = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const money = cents => cents === null ? 'Unavailable' : '$' + (cents / 100000000).toLocaleString('en-US', {maximumFractionDigits: 2}) + 'M';
const delta = value => value === null ? 'N/A' : (value > 0 ? '+' : '') + value.toLocaleString('en-US') + '%';
const financing = {equity:'Equity', debt:'Debt', mixed:'Mixed', grant:'Grant', undisclosed:'Undisclosed type', all:'All financing'};
const sorting = {amount:'Comparable USD', date:'Announcement date', name:'Company', country:'Country', founders:'Founder count'};
const storageKey = 'venturepulse-research-watchlist-v1';
let records = [];
let state = defaultPilotState();
let saved = [];
let ledgerRows = [];
let noticeTimer;
let drawerTrigger;
let loading = false;

function notice(message) {
  clearTimeout(noticeTimer);
  byId('notice').textContent = message;
  noticeTimer = setTimeout(() => { byId('notice').textContent = ''; }, 4500);
}

function sourceLink(url, label) {
  let link;
  try {
    link = new URL(url);
  } catch {
    return html(label);
  }
  if (link.protocol !== 'https:' || link.username || link.password) return html(label);
  return '<a href="' + html(link.href) + '" target="_blank" rel="noopener noreferrer">' + html(label) + '</a>';
}

function original(record) {
  if (record.amount === null) return 'Undisclosed';
  return [record.amountQualifier, record.currency, record.amount.toLocaleString('en-US')].filter(Boolean).join(' ');
}

function saveWatchlist(next) {
  const payload = encodeWatchlist(next);
  saved = decodeWatchlist(payload);
  try {
    localStorage.setItem(storageKey, payload);
    return true;
  } catch {
    return false;
  }
}

function download(contents, filename, mime) {
  const url = URL.createObjectURL(new Blob([contents], {type: mime}));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function update(next, focusId) {
  state = {...state, ...next};
  history.replaceState(null, '', location.pathname + writePilotState(state));
  render();
  if (focusId) byId(focusId)?.focus();
}

function setupFilters() {
  byId('financing').innerHTML = fundingTypes.map(type => '<option value="' + type + '">' + financing[type] + '</option>').join('');
  byId('week').innerHTML = '<option value="all">All four weeks</option>' + weeks.map(week =>
    '<option value="' + week.start + '">' + week.start.slice(5) + ' to ' + week.end.slice(5) + '</option>').join('');
  byId('sort').innerHTML = Object.entries(sorting).flatMap(([key,label]) => ['desc','asc'].map(direction =>
    '<option value="' + key + '-' + direction + '">' + label + ' · ' + (direction === 'desc' ? 'descending' : 'ascending') + '</option>')).join('');
  const fields = [['countries','Country','country'],['sectors','Sector','sector'],['stages','Stage','stage']];
  byId('facet-options').innerHTML = fields.map(([key,label,field]) => {
    const options = [...new Set(records.map(record => record[field]))].sort();
    return '<fieldset><legend>' + label + '</legend>' + options.map(value =>
      '<label><input type="checkbox" data-facet="' + key + '" value="' + html(value) + '"> ' + html(value) + '</label>').join('') + '</fieldset>';
  }).join('');
}

function renderCountries() {
  const summaries = pilotSummary(records);
  byId('countries').innerHTML = summaries.map(({country,current,previous,delta:change,coverageShift}) => `
    <button type="button" id="country-${country}" data-country="${country}" aria-pressed="${state.countries.includes(country)}">
      <b>${country}</b><strong>${money(current.cents)}</strong>
      <small>WoW ${delta(change)} · ${current.rounds} ${current.rounds === 1 ? 'deal' : 'deals'}</small>
      ${current.unknown ? '<small>' + current.unknown + ' unpriced</small>' : ''}
      ${previous.cents === null ? '<small>Prior week unavailable</small>' : ''}
      ${coverageShift ? '<small>Deal count ' + previous.rounds + ' to ' + current.rounds + '</small>' : ''}
      ${current.concentration >= 75 ? '<span class="country-note">' + html(current.largest.name) + ' · ' + Math.round(current.concentration) + '% of priced total</span>' : ''}
    </button>`).join('');
  byId('history').innerHTML = `<table class="history-table"><thead><tr><th scope="col">Country</th>
    ${weeks.map(week => '<th scope="col">' + week.start.slice(5) + ' to ' + week.end.slice(5) + '</th>').join('')}
    </tr></thead><tbody>${summaries.map(row => '<tr><th scope="row">' + row.country + '<small>' + row.tracked +
    ' profiles · ' + (row.qualifies ? 'Qualifies' : 'Threshold unverified') + '</small></th>' +
    row.weeks.map((week,i) => '<td data-label="' + weeks[i].start.slice(5) + ' to ' + weeks[i].end.slice(5) + '">' +
      money(week.cents) + '<small>' + week.rounds + ' deals · ' + week.unknown + ' unpriced</small>' +
      (i ? '<small>WoW ' + delta(wow(week.cents, row.weeks[i - 1].cents)) + '</small>' : '') + '</td>').join('') + '</tr>').join('')}
    </tbody></table>`;
}

function renderLedger() {
  ledgerRows = filterDeals(records, state, saved);
  const activeSaved = records.filter(record => saved.includes(record.id)).length;
  byId('watch-count').textContent = activeSaved;
  byId('watch-view').setAttribute('aria-pressed', state.watchOnly);
  byId('result-count').textContent = ledgerRows.length + ' of ' + records.length + ' tracked deals' +
    (state.watchOnly ? ' · Watchlist' : '') +
    (state.watchOnly && saved.length > activeSaved ? ' · ' + (saved.length - activeSaved) + ' saved IDs outside this snapshot' : '');
  for (const button of document.querySelectorAll('[data-export="csv"],[data-export="json"]')) button.disabled = !ledgerRows.length;
  if (!ledgerRows.length) {
    byId('deal-ledger').innerHTML = '<div class="empty"><b>No matching deals</b><p>Clear filters to return to the full snapshot.</p><button type="button" data-reset>Clear filters</button></div>';
    return;
  }
  const columns = [['Company','name'],['Country','country'],['Round'],['Comparable USD','amount'],['Announced','date'],['Founders','founders'],['Evidence'],['Watchlist']];
  const headers = columns.map(([label,key]) => {
    const active = key === state.sort;
    const order = active ? ' aria-sort="' + (state.direction === 'asc' ? 'ascending' : 'descending') + '"' : '';
    return '<th scope="col"' + order + '>' + (key ? '<button type="button" id="sort-' + key + '" data-sort="' + key + '">' + label +
      (active ? ' <span aria-hidden="true">' + (state.direction === 'asc' ? '↑' : '↓') + '</span>' : '') + '</button>' : label) + '</th>';
  }).join('');
  byId('deal-ledger').innerHTML = '<table class="deals"><thead><tr>' + headers + '</tr></thead><tbody>' +
    ledgerRows.map(record => {
      const id = html(record.id);
      const watched = saved.includes(record.id);
      const cell = (label, content) => '<td data-label="' + label + '">' + content + '</td>';
      return '<tr data-row="' + id + '">' +
        cell('Company', '<button type="button" class="deal-title" id="deal-' + id + '" data-deal="' + id + '">' + html(record.name) +
          '</button><small>' + html(record.sector) + '</small>') +
        cell('Country', html(record.country)) +
        cell('Round', html(record.stage) + '<small>' + financing[record.fundingType] + '</small>') +
        cell('Comparable USD', '<strong>' + money(usdCents(record)) + '</strong><small>' + html(original(record)) + '</small>') +
        cell('Announced', '<time datetime="' + record.announcementDate + '">' + record.announcementDate + '</time>') +
        cell('Founders', record.founders.length + '<small>' + html(record.founders.map(founder => founder.name).join(', ')) + '</small>') +
        cell('Evidence', html(sourceType(record))) +
        cell('Watchlist', '<button type="button" class="watch-deal" id="save-' + id + '" data-save="' + id +
          '" aria-pressed="' + watched + '" aria-label="' + (watched ? 'Remove ' : 'Save ') + html(record.name) +
          (watched ? ' from watchlist' : ' to watchlist') + '">' + (watched ? 'Saved' : 'Save') + '</button>') + '</tr>';
    }).join('') + '</tbody></table>';
}

function render() {
  byId('search').value = state.query;
  byId('financing').value = state.type;
  byId('week').value = state.week;
  byId('sort').value = state.sort + '-' + state.direction;
  for (const input of document.querySelectorAll('[data-facet]')) input.checked = state[input.dataset.facet].includes(input.value);
  const chips = ['countries','sectors','stages'].flatMap(key => state[key].map(value =>
    '<button type="button" data-clear="' + key + '" data-value="' + html(value) + '" aria-label="Clear ' + html(value) + ' filter">' + html(value) + ' ×</button>'));
  if (state.query) chips.push('<button type="button" data-clear="query">Search ×</button>');
  if (state.type !== 'equity') chips.push('<button type="button" data-clear="type">' + financing[state.type] + ' ×</button>');
  if (state.week !== 'all') chips.push('<button type="button" data-clear="week">Week of ' + state.week + ' ×</button>');
  if (chips.length || state.watchOnly) chips.push('<button type="button" data-reset>Clear all filters</button>');
  byId('chips').innerHTML = chips.join('');
  renderCountries();
  renderLedger();
}

function showDossier(id, trigger) {
  const record = records.find(deal => deal.id === id);
  if (!record) return;
  drawerTrigger = trigger ?? drawerTrigger;
  state.deal = id;
  history.replaceState(null, '', location.pathname + writePilotState(state));
  const watched = saved.includes(id);
  const originalUsd = record.currency === 'USD';
  const converted = usdCents(record);
  const fxBasis = converted === null ? 'No priced amount' : originalUsd ? 'Original USD amount' :
    'Fixed ECB rates, ' + dateLabel(fx.date) + '. EUR 1 = USD ' + fx.perEuro.USD / 10000 +
    ' and ' + html(record.currency) + ' ' + fx.perEuro[record.currency] / 10000 + '.';
  byId('dossier-content').innerHTML = `<h2 id="dossier-title">${html(record.name)}</h2>
    <p class="muted">${html(record.country)} · ${html(record.sector)}</p>
    <p>${html(record.description)}</p>
    <section><h3>Financing</h3><dl>
      <dt>Announced</dt><dd>${record.announcementDate}</dd>
      <dt>Round</dt><dd>${html(record.stage)} · ${financing[record.fundingType]}</dd>
      <dt>Reported amount</dt><dd>${html(original(record))}</dd>
      <dt>Comparable USD</dt><dd>${money(converted)}</dd>
      <dt>USD basis</dt><dd>${fxBasis}</dd>
      ${record.usdAmount && !originalUsd ? '<dt>Source USD equivalent</dt><dd>USD ' + record.usdAmount.toLocaleString('en-US') +
        (record.usdSource ? ' · ' + sourceLink(record.usdSource.url, 'Equivalent source') : '') + '</dd>' : ''}
    </dl><p>${sourceLink(record.fundingSource.url, record.fundingSource.title)}</p>
    <p class="muted">${html(sourceType(record))} · source category, with commercial reuse status pending</p>
    ${converted !== null && !originalUsd ? '<p>' + sourceLink(fx.source,'ECB reference rates') + '</p>' : ''}</section>
    <section><h3>Founder evidence</h3>${record.founders.map(founder => '<div class="founder"><b>' + html(founder.name) +
      '</b><p>' + html(founder.role) + ' · ' + html(founder.bio) + '</p>' + sourceLink(founder.sourceUrl,'Source for ' + founder.name) + '</div>').join('') ||
      '<p>No founder evidence supplied.</p>'}</section>
    <section><h3>Research notes</h3><p>Country follows the reported operating base. Multi-market attribution can differ across providers.</p>
      <p>${html(record.notes || 'No additional notes.')}</p>
      ${record.retainedFromResearchDate ? '<p class="muted">Carried forward from ' + html(record.retainedFromResearchDate) + '.</p>' : ''}</section>
    <section><button type="button" id="drawer-save" data-save="${html(id)}" aria-pressed="${watched}">${watched ? 'Remove from watchlist' : 'Save to watchlist'}</button></section>`;
  const dialog = byId('dossier');
  if (!dialog.open) {
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}

function closeDossier() {
  state.deal = '';
  history.replaceState(null, '', location.pathname + writePilotState(state));
  const target = drawerTrigger && byId(drawerTrigger);
  (target || byId('ledger-title')).focus();
  drawerTrigger = undefined;
}

function toggleSave(id, origin) {
  const next = saved.includes(id) ? saved.filter(value => value !== id) : [...saved, id];
  try {
    const persisted = saveWatchlist(next);
    renderLedger();
    if (byId('dossier').open) {
      showDossier(id);
      byId('drawer-save').focus();
    } else {
      (byId(origin) || byId('watch-view')).focus();
    }
    notice(persisted ? (saved.includes(id) ? 'Saved to watchlist.' : 'Removed from watchlist.') : 'Watchlist updated for this session. Export it to keep a copy.');
  } catch (error) {
    notice(error.message);
  }
}

async function load() {
  if (loading) return;
  loading = true;
  const status = byId('load-state');
  status.textContent = 'Loading the research snapshot…';
  try {
    const response = await fetch('./research-data.json?snapshot=' + snapshotDate, {
      cache:'no-cache', signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) throw new Error('Research response returned HTTP ' + response.status);
    records = validatePilotSnapshot(await response.json());
    state = readPilotState(location.search, records);
    setupFilters();
    render();
    status.textContent = '';
    byId('workspace').hidden = false;
    if (state.deal) showDossier(state.deal);
  } catch (error) {
    console.error('Research snapshot could not be loaded', error);
    status.innerHTML = '<p role="alert">The research snapshot could not be loaded or validated.</p><button type="button" id="retry">Retry loading</button>';
    byId('retry').focus();
  } finally {
    loading = false;
  }
}

byId('edition-period').textContent = periodLabel;
byId('macro-period').textContent = 'Tracked equity · ' + weeks.at(-1).start.slice(5) + ' to ' + weeks.at(-1).end.slice(5);
const age = Math.floor((Date.now() - Date.parse(snapshotDate + 'T00:00:00Z')) / 86400000);
byId('freshness').textContent = 'Published ' + snapshotLabel + (age >= 7 ? ' · Stale snapshot' : '');
byId('methodology').innerHTML = `<p>The country monitor compares the latest two completed weeks of the curated cohort. Each country has 10 tracked profiles across the snapshot. Coverage and deal mix can change between weeks. The equity monitor stays fixed while you filter the ledger.</p>
  <p>Countries qualify when disclosed funding across financing types exceeds US$1M in at least one observed week. Undisclosed amounts count as deals and are excluded from capital sums. A missing or unpriced comparison produces N/A.</p>
  <p>Comparable dollars use fixed, publicly available ECB rates dated ${dateLabel(fx.date)}. VenturePulse calculates the conversions. Qualified and approximate reported amounts contribute their disclosed figures. ${sourceLink(fx.source,'View ECB rates')}.</p>`;

try {
  const raw = localStorage.getItem(storageKey);
  saved = raw ? decodeWatchlist(raw) : [];
} catch {
  notice('The saved watchlist could not be loaded. You can import a backup.');
}

byId('search').addEventListener('input', event => {
  state.query = event.target.value;
  history.replaceState(null, '', location.pathname + writePilotState(state));
  render();
});
byId('financing').addEventListener('change', event => update({type:event.target.value}));
byId('week').addEventListener('change', event => update({week:event.target.value}));
byId('sort').addEventListener('change', event => {
  const [sort,direction] = event.target.value.split('-');
  update({sort,direction});
});
byId('facet-options').addEventListener('change', event => {
  const {facet} = event.target.dataset;
  if (!facet) return;
  const values = [...document.querySelectorAll('[data-facet]:checked')]
    .filter(input => input.dataset.facet === facet).map(input => input.value);
  update({[facet]:values});
});
byId('watch-view').addEventListener('click', () => update({watchOnly:!state.watchOnly}));
byId('close-dossier').addEventListener('click', () => byId('dossier').close());
byId('dossier').addEventListener('close', closeDossier);
byId('import-button').addEventListener('click', () => byId('watch-import').click());
byId('watch-import').addEventListener('change', async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  byId('export-menu').open = false;
  byId('export-menu').querySelector('summary').focus();
  try {
    if (file.size > watchlistMaxBytes) throw new Error('Watchlist file is too large.');
    const incoming = decodeWatchlist(await file.text());
    const persisted = saveWatchlist([...new Set([...saved, ...incoming])]);
    renderLedger();
    notice(persisted ? 'Watchlist imported.' : 'Watchlist imported for this session. Export it to retain a copy.');
  } catch (error) {
    notice(error.message);
  }
});

document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.ctrlKey && !event.altKey && !event.metaKey && !byId('dossier').open &&
      !byId('workspace').hidden && !event.target.closest('input,select,textarea,[contenteditable]')) {
    event.preventDefault();
    byId('search').focus();
  }
});
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) {
    const row = event.target.closest('[data-row]');
    if (row) showDossier(row.dataset.row, 'deal-' + row.dataset.row);
    return;
  }
  const {country, sort, deal, save, clear, value, export:format} = button.dataset;
  if (button.id === 'retry') load();
  if (country) update({countries:state.countries.includes(country) ? state.countries.filter(c => c !== country) : [...state.countries,country]}, button.id);
  if (sort) update({sort,direction:state.sort === sort && state.direction === 'desc' ? 'asc' : 'desc'}, button.id);
  if (deal) showDossier(deal, button.id);
  if (save) toggleSave(save, button.id);
  if (clear) {
    const next = Array.isArray(state[clear]) ? state[clear].filter(item => item !== value) : defaultPilotState()[clear];
    update({[clear]:next}, 'search');
  }
  if (button.hasAttribute('data-reset')) update(defaultPilotState(), 'search');
  if (format) {
    byId('export-menu').open = false;
    byId('export-menu').querySelector('summary').focus();
    if (format === 'watch') {
      download(encodeWatchlist(saved),'venturepulse-watchlist.json','application/json');
      notice('Watchlist backup prepared.');
    } else {
      download(makeDealExport(ledgerRows,format),'venturepulse-' + snapshotDate + '.' + format, format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json');
      notice('Prepared ' + ledgerRows.length + ' deals as ' + format.toUpperCase() + '.');
    }
  }
});
window.addEventListener('popstate', () => {
  if (byId('workspace').hidden) return;
  state = readPilotState(location.search, records);
  const id = state.deal;
  render();
  if (id) showDossier(id);
  else if (byId('dossier').open) byId('dossier').close();
});
load();
