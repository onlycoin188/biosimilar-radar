// 1단계: ClinicalTrials.gov API v2에서 성분별 바이오시밀러 임상을 받아 data/raw/ctgov.json에 저장합니다.
// 인증키가 필요 없고 Node 내장 fetch만 씁니다.
import path from 'node:path';
import { TARGETS, CTGOV_API, CTGOV_TERM, PAGE, RAW_DIR, writeJson, getJson, sleep } from './lib.mjs';

const fetchedAt = new Date().toISOString();
const perTarget = {};
const studies = new Map(); // nctId -> { study, inns: Set }

for (const t of TARGETS) {
  let token = '', n = 0, total = null;
  do {
    const q = new URLSearchParams({
      // 성분명 또는 오리지널 제품명과 바이오시밀러 관련 단어가 기록 어딘가에 함께 있는 시험 (개발 코드로만 등록된 시험도 잡기 위해 중재 필드로 제한하지 않음)
      'query.term': `(${[t.inn, ...t.brands].join(' OR ')}) AND (${CTGOV_TERM})`,
      pageSize: String(PAGE),
      countTotal: 'true',
      format: 'json',
    });
    if (token) q.set('pageToken', token);
    const j = await getJson(`${CTGOV_API}?${q}`, `${t.inn} ${n + 1}~`);
    if (total == null) total = j.totalCount ?? null;
    for (const s of j.studies ?? []) {
      const id = s?.protocolSection?.identificationModule?.nctId;
      if (!id) continue;
      const cur = studies.get(id) ?? { study: s, inns: new Set() };
      cur.inns.add(t.inn);
      studies.set(id, cur);
      n++;
    }
    token = j.nextPageToken ?? '';
    await sleep(400); // 서버 부담을 줄이려고 잠깐 쉬어 갑니다
  } while (token);
  perTarget[t.inn] = { received: n, total };
  console.log(`${t.inn}: ${n}건 수신 (API 집계 ${total ?? '-'}건)`);
}

const rows = [...studies.values()].map(v => ({ inns: [...v.inns], study: v.study }));
writeJson(path.join(RAW_DIR, 'ctgov.json'), { source: 'clinicaltrials.gov', fetchedAt, term: CTGOV_TERM, perTarget, rows }, 0);
console.log(`합계: 중복 제거 후 ${rows.length}건`);
