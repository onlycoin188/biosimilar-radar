// 공통 설정과 도구 함수 (Node 내장 기능만 사용)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RAW_DIR = path.join(ROOT, 'data/raw');          // 원본 응답 (git 제외)
export const SEEN_FILE = path.join(ROOT, 'data/state/seen.json'); // 처음 본 날짜 기록 (변경 감지용, 커밋함)
export const OUT_FILE = path.join(ROOT, 'public/data/dashboard.json');

// 추적 대상: 바이오시밀러 개발이 활발한 항체·융합단백질 의약품 성분 14개
// (ko: 화면 표시용 한글 성분명, ref: 오리지널 제품명)
export const TARGETS = [
  { inn: 'infliximab', ko: '인플릭시맙', ref: 'Remicade', brands: ['Remicade'] },
  { inn: 'adalimumab', ko: '아달리무맙', ref: 'Humira', brands: ['Humira'] },
  { inn: 'rituximab', ko: '리툭시맙', ref: 'Rituxan', brands: ['Rituxan', 'MabThera'] },
  { inn: 'trastuzumab', ko: '트라스투주맙', ref: 'Herceptin', brands: ['Herceptin'] },
  { inn: 'bevacizumab', ko: '베바시주맙', ref: 'Avastin', brands: ['Avastin'] },
  { inn: 'ustekinumab', ko: '우스테키누맙', ref: 'Stelara', brands: ['Stelara'] },
  { inn: 'denosumab', ko: '데노수맙', ref: 'Prolia·Xgeva', brands: ['Prolia', 'Xgeva'] },
  { inn: 'aflibercept', ko: '애플리버셉트', ref: 'Eylea', brands: ['Eylea'] },
  { inn: 'omalizumab', ko: '오말리주맙', ref: 'Xolair', brands: ['Xolair'] },
  { inn: 'tocilizumab', ko: '토실리주맙', ref: 'Actemra', brands: ['Actemra', 'RoActemra'] },
  { inn: 'golimumab', ko: '골리무맙', ref: 'Simponi', brands: ['Simponi'] },
  { inn: 'ocrelizumab', ko: '오크렐리주맙', ref: 'Ocrevus', brands: ['Ocrevus'] },
  { inn: 'pembrolizumab', ko: '펨브롤리주맙', ref: 'Keytruda', brands: ['Keytruda'] },
  { inn: 'secukinumab', ko: '세쿠키누맙', ref: 'Cosentyx', brands: ['Cosentyx'] },
];

// ClinicalTrials.gov API v2 (인증키 없음). 한 페이지 최대 1,000건.
export const CTGOV_API = 'https://clinicaltrials.gov/api/v2/studies';
export const CTGOV_STUDY = id => `https://clinicaltrials.gov/study/${id}`;
// 바이오시밀러 관련 단어. 검색으로 넓게 받은 뒤 aggregate.mjs에서 관련성 규칙으로 다시 거릅니다
export const CTGOV_TERM = 'biosimilar OR biosimilars OR biosimilarity OR "proposed biosimilar" OR "similar biotherapeutic"';
export const PAGE = 1000;

// 진행 중으로 보는 상태
export const ACTIVE = ['RECRUITING', 'NOT_YET_RECRUITING', 'ACTIVE_NOT_RECRUITING', 'ENROLLING_BY_INVITATION'];

export function loadEnv() {
  const p = path.join(ROOT, '.env');
  if (fs.existsSync(p)) {
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return process.env;
}

export function readJson(p, fallback = null) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return fallback; }
}
export function writeJson(p, data, pretty = 1) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, pretty) + '\n');
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const hash = s => crypto.createHash('sha1').update(s).digest('hex').slice(0, 12);

// '2026-11-03 10:20:11', '20261103', '2026.11.03' -> '2026-11-03' (못 읽으면 null)
export function normDate(s) {
  const d = String(s ?? '').replace(/\D/g, '').slice(0, 8);
  if (d.length !== 8) return null;
  const out = `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
  return Number.isNaN(Date.parse(out)) ? null : out;
}
export const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
export const addMonths = (ym, n) => {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
export const addDays = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);
// 한국 시간 기준 오늘
export const todayKst = (d = new Date()) => new Date(d.getTime() + 9 * 36e5).toISOString().slice(0, 10);

export async function getJson(url, label, tries = 3) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (e) {
      last = e;
      console.warn(`${label} 요청 실패 (${i}/${tries}): ${e.message}`);
      if (i < tries) await sleep(3000 * i);
    }
  }
  throw last;
}

// 키가 경로에 들어가므로 로그에는 가린 주소만 남깁니다
export const mask = (url, key) => url.split(key).join('***');
