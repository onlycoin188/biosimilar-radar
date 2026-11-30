// 식약처 의약품 제품 허가정보 API(공공데이터포털, DrugPrdtPrmsnInfoService08)의 검색 조건과 응답 필드를 확인하는 점검용 스크립트.
// 인증키는 로그에 남기지 않습니다.
const KEY = process.env.DATA_GO_KR_KEY?.trim();
if (!KEY) { console.error('DATA_GO_KR_KEY가 없습니다.'); process.exit(1); }
const base = 'https://apis.data.go.kr/1471000/DrugPrdtPrmsnInfoService08';
const cases = [
  ['getDrugPrdtPrmsnInq08', {}],
  ['getDrugPrdtPrmsnDtlInq08', {}],
  ['getDrugPrdtPrmsnInq08', { item_name: '램시마' }],
  ['getDrugPrdtPrmsnDtlInq08', { item_name: '램시마' }],
  ['getDrugPrdtMcpnDtlInq08', { mtral_nm: '인플릭시맙' }],
  ['getDrugPrdtMcpnDtlInq08', { MTRAL_NM: '인플릭시맙' }],
  ['getDrugPrdtMcpnDtlInq08', { main_ingr_eng: 'Infliximab' }],
  ['getDrugPrdtMcpnDtlInq08', { prduct: '램시마' }],
  ['getDrugPrdtPrmsnInq08', { item_ingr_name: '인플릭시맙' }],
  ['getDrugPrdtPrmsnDtlInq08', { item_ingr_name: '인플릭시맙' }],
  ['getDrugPrdtPrmsnDtlInq08', { main_item_ingr: '인플릭시맙' }],
];
for (const [op, extra] of cases) {
  const q = new URLSearchParams({ serviceKey: KEY, pageNo: '1', numOfRows: '2', type: 'json', ...extra });
  try {
    const res = await fetch(`${base}/${op}?${q}`, { signal: AbortSignal.timeout(20000) });
    const text = await res.text();
    let j = null; try { j = JSON.parse(text); } catch {}
    const body = j?.body ?? j?.response?.body;
    const items = body?.items?.item ?? body?.items;
    const first = Array.isArray(items) ? items[0] : items;
    console.log(`${op} ${JSON.stringify(extra)} → HTTP ${res.status} · total ${body?.totalCount ?? '-'}`);
    if (first) console.log(`   필드: ${Object.keys(first).join(', ')}\n   예시: ${JSON.stringify(first).slice(0, 900)}`);
  } catch (e) { console.log(`${op} → 실패 ${e.message}`); }
}
