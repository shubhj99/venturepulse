export const researchCountries=['Australia','Netherlands','Spain','Sweden','Switzerland'];
export const researchFlags={Australia:'🇦🇺',Netherlands:'🇳🇱',Spain:'🇪🇸',Sweden:'🇸🇪',Switzerland:'🇨🇭'};
export const snapshotDate='2026-11-21';
export const fx={date:'2026-11-06',source:'https://www.ecb.europa.eu/stats/exchange/eurofxref/shared/pdf/2026/11/20261106.pdf',perEuro:{EUR:10000,USD:11165,AUD:16250,CHF:9143,SEK:110260}};
const DAY=86400000;
export function reportingWeeks(asOf=snapshotDate){const d=new Date(asOf+'T00:00:00Z');if(!Number.isFinite(d.getTime()))throw new Error('Invalid reporting date');const weekday=(d.getUTCDay()+6)%7;const currentMonday=d.getTime()-weekday*DAY;return Array.from({length:4},(_,i)=>({start:new Date(currentMonday-(4-i)*7*DAY).toISOString().slice(0,10),end:new Date(currentMonday-(3-i)*7*DAY-DAY).toISOString().slice(0,10)}));}
export const weeks=reportingWeeks();
export const dateLabel=date=>new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
export const snapshotLabel=dateLabel(snapshotDate);
export const periodLabel=dateLabel(weeks[0].start)+' – '+dateLabel(weeks[3].end);
export function weekIndex(date){return weeks.findIndex(w=>date>=w.start&&date<=w.end)}
export function usdCents(record){if(record.amount===null||record.amount===undefined||!Number.isFinite(record.amount)||record.amount<0)return null;const minor=Math.round(record.amount*100);if(!Number.isSafeInteger(minor))return null;const divisor=fx.perEuro[record.currency];if(!divisor)return null;const total=(BigInt(minor)*11165n+BigInt(divisor)/2n)/BigInt(divisor);return Number(total)}
export function wow(current,previous){return current===null||previous===null||previous===0?null:Math.round((current-previous)*10000/previous)/100}
export function weeklyTotals(records,country,type='equity'){return weeks.map((_,i)=>{let rows=records.filter(r=>r.country===country&&weekIndex(r.announcementDate)===i&&(type==='all'||r.fundingType===type));const known=rows.map(usdCents).filter(v=>v!==null);return {cents:known.length?known.reduce((a,b)=>a+b,0):null,rounds:rows.length,priced:known.length,unknown:rows.length-known.length}})}
export function qualifies(records,country){return weeklyTotals(records,country,'all').some(w=>w.cents!==null&&w.cents>100000000)}
export function validateResearch(records){if(!Array.isArray(records))throw new Error('Research data must be a list');const ids=new Set();for(const r of records){if(!r.id||ids.has(r.id)||!r.name||!researchCountries.includes(r.country)||weekIndex(r.announcementDate)<0||!Array.isArray(r.founders)||!/^https:\/\//.test(r.fundingSource?.url??'')||!['equity','debt','mixed','grant','undisclosed'].includes(r.fundingType))throw new Error('Invalid research record: '+r.name);ids.add(r.id);if(r.amount!==null&&(!Number.isFinite(r.amount)||r.amount<=0))throw new Error('Invalid funding amount');}return records}
