// 1-2단계: 식약처 의약품 제품 허가정보(공공데이터포털 DrugPrdtPrmsnInfoService08)에서 성분별 국내 허가 품목을 받아 data/raw/mfds.json에 저장합니다.
// 인증키(DATA_GO_KR_KEY)가 없거나 실패하면 이 부분만 건너뛰고, 임상 화면은 그대로 갱신됩니다.
import path from 'node:path';
import { loadEnv, TARGETS, RAW_DIR, writeJson, getJson, sleep } from './lib.mjs';

const KEY = loadEnv().DATA_GO_KR_KEY?.trim();
if (!KEY) { console.log('DATA_GO_KR_KEY가 없어 국내 허가 수집을 건너뜁니다.'); process.exit(0); }

const API = 'https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08/getDrugPrdtPrmsnInq08';
const ROWS = 100;
const cap = s => s[0].toUpperCase() + s.slice(1);
const fetchedAt = new Date().toISOString();
const items = [];
for (const t of TARGETS) {
  let page = 1, total = 0, got = 0;
  do {
    // 성분 검색은 영문 성분명(ITEM_INGR_NAME, 예: Infliximab)으로 합니다
    const q = new URLSearchParams({ serviceKey: KEY, type: 'json', pageNo: String(page), numOfRows: String(ROWS), item_ingr_name: cap(t.inn) });
    const j = await getJson(`${API}?${q}`, `${t.inn} 국내 허가 ${page}쪽`);
    const body = j?.body;
    if (j?.header?.resultCode !== '00' || !body) throw new Error(`${t.inn} 응답 오류: ${j?.header?.resultCode} ${j?.header?.resultMsg}`);
    total = Number(body.totalCount);
    // 검색 조건이 무시되면 전체(4만 건 이상)가 오므로 여기서 멈춥니다
    if (total > 1000) throw new Error(`${t.inn}: 검색 결과가 ${total}건이라 성분 조건이 적용되지 않은 것으로 보입니다.`);
    const list = body.items?.item ?? body.items ?? [];
    for (const it of Array.isArray(list) ? list : [list]) items.push({ inn: t.inn, ...it });
    got += Array.isArray(list) ? list.length : 1;
    page++;
    await sleep(300);
  } while (got < total);
  console.log(`${t.inn}: 국내 허가 품목 ${total}건`);
}
writeJson(path.join(RAW_DIR, 'mfds.json'), { source: 'mfds', fetchedAt, items }, 0);
