// 2단계: 받은 원본을 검증하고, 시험 유형을 나누고, 지난 실행과 비교해 바뀐 점을 찾은 뒤 화면용 JSON을 만듭니다.
import fs from 'node:fs';
import path from 'node:path';
import {
  ROOT, TARGETS, ACTIVE, CTGOV_STUDY, CTGOV_TERM, RAW_DIR, SEEN_FILE, OUT_FILE,
  readJson, writeJson, normDate, clean, todayKst, addDays,
} from './lib.mjs';

const raw = readJson(path.join(RAW_DIR, 'ctgov.json'));
if (!raw) { console.error('data/raw/ctgov.json이 없습니다. 먼저 npm run fetch를 실행하세요.'); process.exit(1); }

const today = todayKst();
const prevOut = readJson(OUT_FILE);
const warnings = [];

// ── 1. 정규화 ───────────────────────────────────────────
// 날짜는 '2024-03' 처럼 월까지만 오는 경우가 있어 1일로 채웁니다
const ymd = s => (s && /^\d{4}-\d{2}$/.test(s) ? `${s}-01` : normDate(s));

// 개발 코드 추출 (예: CT-P13, SB17, ABP 654, AVT04). 질환·표적 이름은 뺍니다.
const NOT_CODE = new Set(['HER2', 'IL-6', 'IL-12', 'IL-17', 'IL-17A', 'IL-23', 'COVID-19', 'CD20', 'CD19', 'TNF', 'VEGF', 'PD-1', 'PD-L1', 'IGE', 'RANKL', 'HIV-1', 'H1N1', 'TYPE 2', 'IV', 'SC', 'G1', 'G2']);
function devCodes(texts) {
  const out = new Set();
  for (const t of texts) {
    for (const m of String(t ?? '').matchAll(/\b([A-Z]{1,5}(?:[- ]?[A-Z]{1,2})?[- ]?\d{2,8}[A-Z]?\d?)\b/g)) {
      const c = m[1].replace(/\s+/g, ' ').trim();
      if (NOT_CODE.has(c.toUpperCase()) || /^(CD|F-?|IL-?)\d+$/i.test(c) || /^(NCT|EUDRACT|PHASE)/i.test(c) || /^\d/.test(c)) continue;
      out.add(c);
    }
  }
  return [...out].slice(0, 3);
}

// 시험 유형: 순서대로 먼저 걸리는 것 하나
function studyKind(s) {
  const t = `${s.title} ${s.official}`.toLowerCase();
  if (s.studyType === 'OBSERVATIONAL') return '실사용·관찰';
  if (/switch|interchangeab|transition|alternat/.test(t)) return '교체 투여';
  if (/pharmacokinetic|\bpk\b|bioequivalence/.test(t) || (s.phases.includes('PHASE1') && !s.phases.includes('PHASE3'))) return 'PK 비교';
  if (/equivalen|compar|similar|versus|\bvs\b/.test(t)) return '효능 비교';
  return '기타';
}

const VALID_STATUS = new Set([...ACTIVE, 'COMPLETED', 'TERMINATED', 'WITHDRAWN', 'SUSPENDED', 'UNKNOWN', 'AVAILABLE', 'NO_LONGER_AVAILABLE', 'TEMPORARILY_NOT_AVAILABLE', 'APPROVED_FOR_MARKETING', 'WITHHELD']);
// 관련성 규칙: 항암 병용 시험처럼 "biosimilar"가 약물 별칭에만 들어간 시험을 빼기 위한 것
const BIO = /biosimilar|biosimilarity|similar biotherapeutic/i;
const COMPARE = /compar|equivalen|similar|pharmacokinetic|versus|\bvs\b|switch|interchangeab|bioequivalen/i;
const BRANDS = new RegExp(`\\b(${TARGETS.flatMap(t => t.brands).join('|')})\\b`, 'i');
const SIMILAR = /\bsimilar|equivalen|compar/i;
const COMBO = /combin|\bplus\b|\+|with or without|\bwith\b.*(chemo|sintilimab|camrelizumab|toripalimab|tislelizumab|atezolizumab)/i;
const EXCLUDE = Object.fromEntries((readJson(path.join(ROOT, 'data/exclude.json'), []) ?? []).map(e => [e.id, e.reason]));
let dropped = 0, offTopic = 0, noInn = 0, combo = 0, manual = 0;
const studies = [];
for (let { inns, study } of raw.rows) {
  const p = study?.protocolSection ?? {};
  const id = p.identificationModule?.nctId;
  const status = p.statusModule?.overallStatus;
  if (!/^NCT\d{8}$/.test(id ?? '') || !VALID_STATUS.has(status)) { dropped++; continue; }
  const ivs = p.armsInterventionsModule?.interventions ?? [];
  const head = `${p.identificationModule?.briefTitle ?? ''} ${p.identificationModule?.officialTitle ?? ''} ${p.identificationModule?.acronym ?? ''}`;
  const summary = p.descriptionModule?.briefSummary ?? '';
  const ivNames = ivs.map(i => i.name);
  const ivCodes = devCodes(ivNames);
  // (1) 제목에 바이오시밀러가 있거나 (2) 중재약 개발 코드가 제목에 나오고 오리지널 제품명이나 동등성·유사성 언급이 있거나 (3) 요약에 바이오시밀러가 있고 제목에 오리지널 제품명과 비교 표현이 함께 있을 때만 남깁니다
  const codeInHead = ivCodes.some(c => head.toUpperCase().includes(c.toUpperCase()));
  const brandInHead = BRANDS.test(head);
  // (3)은 오리지널 제품명이 제목에 나와도 다른 약 시험일 수 있어(예: 'A 약을 B 약 다음에 투여') 비교 표현까지 있어야 인정합니다
  const why = BIO.test(head) ? 'title' : (codeInHead && (brandInHead || SIMILAR.test(head))) ? 'code' : (BIO.test(summary) && brandInHead && SIMILAR.test(head)) ? 'summary' : null;
  const relevant = !!why;
  if (!relevant) { offTopic++; continue; }
  // 사람이 확인해 바이오시밀러 시험이 아니라고 판단한 것은 data/exclude.json에 사유와 함께 적어 둡니다
  if (EXCLUDE[id]) { manual++; continue; }
  // 바이오시밀러를 병용약으로 쓴 항암 시험(예: 'A Plus Bevacizumab Biosimilar')은 개발 임상이 아니므로 뺍니다
  if (COMBO.test(head) && !SIMILAR.test(head) && !brandInHead) { combo++; continue; }
  const hay = `${head} ${summary} ${ivNames.join(' ')} ${ivs.flatMap(i => i.otherNames ?? []).join(' ')}`.toLowerCase();
  inns = inns.filter(i => hay.includes(i) || TARGETS.find(t => t.inn === i).brands.some(b => hay.includes(b.toLowerCase())));
  if (!inns.length) { noInn++; continue; }
  const s = {
    id,
    inns: TARGETS.map(t => t.inn).filter(i => inns.includes(i)),
    title: clean(p.identificationModule?.briefTitle),
    official: clean(p.identificationModule?.officialTitle),
    status,
    studyType: p.designModule?.studyType ?? '',
    phases: p.designModule?.phases ?? [],
    enroll: p.designModule?.enrollmentInfo?.count ?? null,
    sponsor: clean(p.sponsorCollaboratorsModule?.leadSponsor?.name),
    sponsorClass: p.sponsorCollaboratorsModule?.leadSponsor?.class ?? '',
    conditions: (p.conditionsModule?.conditions ?? []).slice(0, 4).map(clean),
    countries: [...new Set((p.contactsLocationsModule?.locations ?? []).map(l => l.country).filter(Boolean))],
    posted: ymd(p.statusModule?.studyFirstPostDateStruct?.date),
    start: ymd(p.statusModule?.startDateStruct?.date),
    pcd: ymd(p.statusModule?.primaryCompletionDateStruct?.date),
    updated: ymd(p.statusModule?.lastUpdatePostDateStruct?.date),
  };
  s.codes = devCodes([...ivNames, s.title, p.identificationModule?.acronym]);
  s.kind = studyKind(s);
  s.why = why;
  if (!s.posted) { dropped++; continue; }
  studies.push(s);
}
studies.sort((a, b) => b.posted.localeCompare(a.posted) || b.id.localeCompare(a.id));

// ── 2. 검증: 이상하면 기존 화면을 덮어쓰지 않고 실패로 끝냅니다 ──────
const fail = msg => { console.error(`검증 실패: ${msg}\n기존 dashboard.json을 유지합니다.`); process.exit(1); };
if (!studies.length) fail('정상 행이 0건입니다.');
if (dropped > studies.length * 0.05) fail(`형식이 맞지 않는 행이 ${dropped}건으로 5%를 넘습니다.`);
const prevTotal = prevOut?.meta?.total;
if (prevTotal && studies.length < prevTotal * 0.7) fail(`전체 건수가 ${prevTotal} → ${studies.length}건으로 30% 넘게 줄었습니다.`);
for (const t of TARGETS) {
  const n = studies.filter(s => s.inns.includes(t.inn)).length;
  const before = prevOut?.targets?.find(x => x.inn === t.inn)?.total;
  if (before >= 5 && n === 0) fail(`${t.inn} 건수가 ${before} → 0건이 됐습니다.`);
  if (!n) warnings.push(`${t.inn}: 검색 결과 0건`);
  const api = raw.perTarget?.[t.inn];
  if (api?.total != null && api.received !== api.total) warnings.push(`${t.inn}: API 집계 ${api.total}건 중 ${api.received}건만 수신`);
}

// ── 3. 변경 감지: 지난 실행 기록과 비교 ─────────────────────
const state = readJson(SEEN_FILE, null);
const first = !state;
const seen = state?.studies ?? {};
let events = state?.events ?? [];
for (const s of studies) {
  const was = seen[s.id];
  if (!was) {
    if (!first) events.push({ date: today, id: s.id, type: 'new' });
    seen[s.id] = { first: first ? null : today, status: s.status };
  } else if (was.status !== s.status) {
    events.push({ date: today, id: s.id, type: 'status', from: was.status, to: s.status });
    was.status = s.status;
  }
  s.firstSeen = seen[s.id].first;
}
events = events.filter(e => e.date >= addDays(today, -180));
const trackingSince = state?.trackingSince ?? today;
writeJson(SEEN_FILE, { trackingSince, studies: seen, events });

// ── 4. 화면용 집계 ─────────────────────────────────────
const isActive = s => ACTIVE.includes(s.status);
const y0 = Number(today.slice(0, 4)) - 9;
const years = Array.from({ length: 10 }, (_, i) => y0 + i);

const targets = TARGETS.map(t => {
  const list = studies.filter(s => s.inns.includes(t.inn));
  const byYear = years.map(y => list.filter(s => Number(s.posted.slice(0, 4)) === y).length);
  return {
    ...t,
    total: list.length,
    active: list.filter(isActive).length,
    recent365: list.filter(s => s.posted >= addDays(today, -365)).length,
    sponsors: new Set(list.filter(isActive).map(s => s.sponsor)).size,
    byYear,
  };
});

const sponsorMap = new Map();
for (const s of studies.filter(isActive)) {
  const m = sponsorMap.get(s.sponsor) ?? { name: s.sponsor, n: 0, inns: new Set(), cls: s.sponsorClass };
  m.n++; s.inns.forEach(i => m.inns.add(i));
  sponsorMap.set(s.sponsor, m);
}
const sponsors = [...sponsorMap.values()].sort((a, b) => b.n - a.n).slice(0, 12).map(m => ({ ...m, inns: [...m.inns] }));

const kinds = {};
for (const s of studies) kinds[s.kind] = (kinds[s.kind] ?? 0) + 1;

// 국내 허가 (식약처). 이번 실행에서 못 받았으면 지난 화면의 값을 그대로 둡니다
function buildDomestic() {
  const m = readJson(path.join(RAW_DIR, 'mfds.json'));
  if (!m) return prevOut?.domestic ?? null;
  const brandOf = Object.fromEntries(TARGETS.map(t => [t.inn, new RegExp(t.brands.join('|'), 'i')]));
  const items = m.items
    .filter(it => String(it.ITEM_INGR_NAME ?? '').toLowerCase().includes(it.inn))
    .map(it => ({
      seq: it.ITEM_SEQ,
      inn: it.inn,
      name: clean(String(it.ITEM_NAME ?? '').replace(/\(.*$/, '')),
      fullName: clean(it.ITEM_NAME),
      eng: clean(it.ITEM_ENG_NAME),
      company: clean(it.ENTP_NAME),
      date: normDate(it.ITEM_PERMIT_DATE),
      kind: it.PERMIT_KIND_CODE ?? '',
      cancelled: (it.CANCEL_NAME ?? '정상') !== '정상',
      original: brandOf[it.inn].test(`${it.ITEM_ENG_NAME ?? ''} ${it.ITEM_NAME ?? ''}`),
    }))
    .filter(it => it.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  const live = items.filter(i => !i.cancelled);
  return {
    fetchedAt: m.fetchedAt,
    total: live.length,
    byTarget: TARGETS.map(t => {
      const l = live.filter(i => i.inn === t.inn);
      return { inn: t.inn, products: l.length, companies: new Set(l.map(i => i.company)).size, biosimilarCompanies: new Set(l.filter(i => !i.original).map(i => i.company)).size, latest: l[0]?.date ?? null };
    }),
    items: live,
  };
}
const domestic = buildDomestic();
if (domestic) console.log(`- 국내 허가(식약처): 정상 품목 ${domestic.total}건`);

const byId = Object.fromEntries(studies.map(s => [s.id, s]));
const out = {
  meta: {
    title: '바이오시밀러 임상 레이더',
    fetchedAt: raw.fetchedAt,
    builtAt: new Date().toISOString(),
    today,
    trackingSince,
    total: studies.length,
    active: studies.filter(isActive).length,
    dropped,
    offTopic: offTopic + combo + manual,
    received: raw.rows.length,
    warnings,
    term: CTGOV_TERM,
    source: 'ClinicalTrials.gov API v2',
    sourceUrl: 'https://clinicaltrials.gov/data-api/api',
  },
  years,
  targets,
  sponsors,
  domestic,
  kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n })),
  events: events.filter(e => byId[e.id]).sort((a, b) => b.date.localeCompare(a.date)),
  studies: studies.map(({ official, studyType, sponsorClass, ...s }) => ({ ...s, url: CTGOV_STUDY(s.id) })),
};

// 수집 시각만 바뀐 날은 커밋하지 않도록 시각 필드를 빼고 비교합니다
const strip = o => o && { ...o, meta: { ...o.meta, builtAt: 0, fetchedAt: 0, today: 0 }, domestic: o.domestic && { ...o.domestic, fetchedAt: 0 } };
const changed = JSON.stringify(strip(out)) !== JSON.stringify(strip(prevOut));
if (changed || !fs.existsSync(OUT_FILE)) writeJson(OUT_FILE, out, 0);

console.log(`## 바이오시밀러 임상 수집 결과 (${today})`);
console.log(`- 수신 ${raw.rows.length}건 → 관련 ${studies.length}건 (진행 중 ${out.meta.active}) · 관련성 낮아 제외 ${offTopic}건 · 병용 시험 제외 ${combo}건 · 수동 제외 ${manual}건 · 성분 불일치 ${noInn}건 · 형식 오류 ${dropped}건`);
console.log(`- 이번 실행에서 찾은 변화: ${events.filter(e => e.date === today).length}건${first ? ' (첫 실행이라 기준선만 기록)' : ''}`);
for (const t of targets) console.log(`- ${t.inn}: ${t.total}건 (진행 중 ${t.active})`);
for (const w of warnings) console.log(`- 경고: ${w}`);
console.log(changed ? '- 화면 데이터 갱신' : '- 화면 데이터 변경 없음');
