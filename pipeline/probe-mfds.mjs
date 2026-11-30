// 식약처 의약품 제품 허가정보 API(공공데이터포털)의 주소와 응답 필드를 확인하는 점검용 스크립트.
// 인증키는 로그에 남기지 않습니다.
const KEY = process.env.DATA_GO_KR_KEY?.trim();
if (!KEY) { console.error('DATA_GO_KR_KEY가 없습니다.'); process.exit(1); }
const base = 'https://apis.data.go.kr/1471000';
const tries = [];
for (const v of ['08', '07', '06', '05']) {
  tries.push(`DrugPrdtPrmsnInfoService${v}/getDrugPrdtPrmsnInq${v}`);
  tries.push(`DrugPrdtPrmsnInfoService${v}/getDrugPrdtPrmsnDtlInq${v === '08' ? '07' : v}`);
  tries.push(`DrugPrdtPrmsnInfoService${v}/getDrugPrdtPrmsnDtlInq${v}`);
  tries.push(`DrugPrdtPrmsnInfoService${v}/getDrugPrdtMcpnDtlInq${v}`);
}
for (const p of [...new Set(tries)]) {
  const q = new URLSearchParams({ serviceKey: KEY, pageNo: '1', numOfRows: '3', type: 'json', item_name: '인플릭시맙' });
  try {
    const res = await fetch(`${base}/${p}?${q}`, { signal: AbortSignal.timeout(20000) });
    const text = await res.text();
    let j = null; try { j = JSON.parse(text); } catch {}
    const body = j?.body ?? j?.response?.body;
    const head = j?.header ?? j?.response?.header;
    const items = body?.items?.item ?? body?.items;
    const first = Array.isArray(items) ? items[0] : items;
    console.log(`${p} → HTTP ${res.status} · ${head?.resultCode ?? '-'} ${head?.resultMsg ?? ''} · total ${body?.totalCount ?? '-'}`);
    if (first) console.log(`   필드: ${Object.keys(first).join(', ')}\n   예시: ${JSON.stringify(first).slice(0, 600)}`);
    else if (!j) console.log(`   본문: ${text.replace(KEY, '***').slice(0, 200)}`);
  } catch (e) { console.log(`${p} → 실패 ${e.message}`); }
}
