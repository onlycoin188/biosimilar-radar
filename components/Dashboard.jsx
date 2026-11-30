'use client';
import { Fragment, useMemo, useState } from 'react';
import {
  Radar, FlaskConical, Activity, CalendarPlus, Pill, Search, ExternalLink, ChevronDown, Building2,
  CloudDownload, ListChecks, Landmark, GitCompareArrows, Rocket, Info, CircleAlert, History, Table2, Grid3x3,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { HBars } from '@/components/charts';
import { cn, fmt, dot, kstTime } from '@/lib/utils';

const TRIAL = 'var(--color-trial)';
const addDays = (ymd, n) => new Date(Date.parse(ymd) + n * 864e5).toISOString().slice(0, 10);

export const STATUS = {
  RECRUITING: ['모집 중', 'success'],
  NOT_YET_RECRUITING: ['모집 전', 'info'],
  ACTIVE_NOT_RECRUITING: ['진행 중', 'info'],
  ENROLLING_BY_INVITATION: ['초청 모집', 'success'],
  COMPLETED: ['완료', 'secondary'],
  TERMINATED: ['조기 종료', 'warn'],
  WITHDRAWN: ['철회', 'warn'],
  SUSPENDED: ['일시 중지', 'warn'],
  UNKNOWN: ['상태 미확인', 'outline'],
};
const ACTIVE = ['RECRUITING', 'NOT_YET_RECRUITING', 'ACTIVE_NOT_RECRUITING', 'ENROLLING_BY_INVITATION'];
const statusLabel = s => STATUS[s]?.[0] ?? s;
const StatusBadge = ({ s }) => <Badge variant={STATUS[s]?.[1] ?? 'outline'}>{statusLabel(s)}</Badge>;
const PHASE = { EARLY_PHASE1: '초기 1상', PHASE1: '1상', PHASE2: '2상', PHASE3: '3상', PHASE4: '4상', NA: '' };
// 시험 유형을 처음 보는 사람도 알 수 있게 풀어 쓴 이름
export const KIND = {
  'PK 비교': ['약물 농도 비교', '건강한 사람이나 환자에게 투여해 몸속 약물 농도가 오리지널과 같은지 봅니다 (주로 1상)'],
  '효능 비교': ['치료 효과 비교', '환자에게 투여해 치료 효과와 안전성이 오리지널과 같은지 봅니다 (주로 3상)'],
  '교체 투여': ['바꿔 써도 되는지 확인', '오리지널을 쓰던 환자를 바이오시밀러로 바꿔도 괜찮은지 봅니다'],
  '실사용·관찰': ['출시 후 실제 사용 관찰', '이미 팔리는 제품을 병원에서 쓰며 결과를 모읍니다'],
  '기타': ['기타', ''],
};
const kindLabel = k => KIND[k]?.[0] ?? k;
const phase = p => p.map(x => PHASE[x] ?? x).filter(Boolean).join('·') || '-';

function SectionHead({ id, no, title, desc }) {
  return (
    <div id={id} className="mb-4 scroll-mt-6">
      <div className="flex items-baseline gap-2">
        <span className="text-[13.5px] font-semibold tabular-nums text-slate-500">{no}</span>
        <h2 className="text-[20px] font-bold tracking-tight">{title}</h2>
      </div>
      {desc && <p className="mt-1 max-w-3xl text-[15px] text-slate-600">{desc}</p>}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, unit = '건', foot }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-[14px] text-slate-600">{label}</span>
        <span className="grid size-8 place-items-center rounded-lg bg-teal-50 text-teal-600"><Icon className="size-4" aria-hidden /></span>
      </div>
      <div className="mt-2 text-[36px] font-bold leading-none tracking-tight tabular-nums">
        {fmt(value)}<span className="ml-1 text-[16px] font-semibold text-slate-600">{unit}</span>
      </div>
      <div className="mt-3 text-[13.5px] text-slate-600">{foot}</div>
    </Card>
  );
}

// 성분 × 연도 히트맵 (한 색상 단계: 옅을수록 적음)
const STEPS = ['#e6f4f3', '#c2e6e2', '#8fd0c9', '#56b3aa', '#2a948b', '#0f766e', '#0b4f4a'];
function Heatmap({ targets, years, onPick, picked }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(...targets.flatMap(t => t.byYear), 1);
  const step = v => (v === 0 ? null : STEPS[Math.min(STEPS.length - 1, Math.floor((v / max) * (STEPS.length - 1) + 0.5))]);
  return (
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-[2px] text-[13px]">
        <thead>
          <tr>
            <th className="w-[150px] px-2 text-left font-medium text-slate-600">성분</th>
            {years.map(y => <th key={y} className="font-medium tabular-nums text-slate-500">{String(y).slice(2)}년</th>)}
            <th className="px-2 text-right font-medium text-slate-600">진행 중</th>
          </tr>
        </thead>
        <tbody>
          {targets.map(t => (
            <tr key={t.inn} className={cn('cursor-pointer', picked === t.inn && '[&>td:first-child]:bg-teal-50')} onClick={() => onPick(t.inn)}>
              <td className="rounded-md px-2 py-1" title={`오리지널: ${t.ref}`}>
                <div className="font-medium text-slate-900">{t.ko}</div>
                <div className="whitespace-nowrap text-[12px] text-slate-500">오리지널 {t.ref}</div>
              </td>
              {t.byYear.map((v, i) => {
                const bg = step(v), dark = bg && STEPS.indexOf(bg) >= 4;
                return (
                  <td key={i} onMouseEnter={() => setHover({ t, y: years[i], v })} onMouseLeave={() => setHover(null)}
                    className={cn('h-9 min-w-9 rounded-[4px] text-center tabular-nums', !bg && 'bg-slate-50 text-slate-300', dark ? 'text-white' : 'text-slate-700')}
                    style={bg ? { background: bg } : undefined}>{v || '·'}</td>
                );
              })}
              <td className="px-2 text-right font-semibold tabular-nums text-slate-900">{fmt(t.active)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-slate-600">
        <span className="flex items-center gap-1.5">적음 {STEPS.map(c => <span key={c} className="inline-block size-3 rounded-[3px]" style={{ background: c }} />)} 많음</span>
        <span>칸 숫자 = 그해 ClinicalTrials.gov에 처음 등록된 시험 수. 성분을 누르면 아래 목록이 그 성분으로 바뀝니다.</span>
      </div>
      {hover && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-md bg-slate-900 px-2.5 py-1.5 text-[13px] text-white shadow-md">
          {hover.t.ko} · {hover.y}년 등록 <b className="tabular-nums">{fmt(hover.v)}건</b>
        </div>
      )}
    </div>
  );
}

function Detail({ items }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-[13.5px] sm:grid-cols-4">
      {items.filter(([, v]) => v).map(([k, v]) => (
        <div key={k} className="min-w-0"><dt className="text-slate-500">{k}</dt><dd className="tabular-nums text-slate-700">{v}</dd></div>
      ))}
    </dl>
  );
}

function StudyTable({ studies, targets, inn, setInn, isNew }) {
  const [q, setQ] = useState('');
  const [st, setSt] = useState('active');
  const [open, setOpen] = useState(null);
  const [limit, setLimit] = useState(15);
  const ko = Object.fromEntries(targets.map(t => [t.inn, t.ko]));
  const base = studies.filter(s => inn === 'all' || s.inns.includes(inn));
  const grp = { active: s => ACTIVE.includes(s.status), done: s => s.status === 'COMPLETED', stop: s => ['TERMINATED', 'WITHDRAWN', 'SUSPENDED'].includes(s.status), all: () => true };
  const query = q.trim().toLowerCase();
  const list = base.filter(s => grp[st](s) && (!query || `${s.title} ${s.sponsor} ${s.codes.join(' ')} ${s.id} ${s.conditions.join(' ')}`.toLowerCase().includes(query)));
  return (
    <Card>
      <CardHeader className="gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2"><Table2 className="size-4 text-teal-600" aria-hidden />임상 목록</CardTitle>
          <CardDescription className="mt-1.5">등록일이 최근인 순서입니다. 행을 누르면 대상 질환, 목표 환자 수, 시험 국가를 볼 수 있습니다.</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={inn} onChange={e => { setInn(e.target.value); setLimit(15); }} aria-label="성분 선택"
            className="h-9 rounded-md border border-slate-200 bg-white px-2.5 text-[14px] outline-none focus-visible:ring-[3px] focus-visible:ring-slate-200">
            <option value="all">성분 전체</option>
            {targets.map(t => <option key={t.inn} value={t.inn}>{t.ko} ({t.total})</option>)}
          </select>
          <Segmented value={st} onChange={setSt} options={[
            { value: 'active', label: '진행 중', count: base.filter(grp.active).length },
            { value: 'done', label: '완료', count: base.filter(grp.done).length },
            { value: 'stop', label: '중단', count: base.filter(grp.stop).length },
            { value: 'all', label: '전체' },
          ]} />
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-500" aria-hidden />
            <Input value={q} onChange={e => setQ(e.target.value)} placeholder="개발 코드, 스폰서, 질환 검색" className="pl-8" aria-label="임상 목록 검색" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-2 sm:px-5">
        <Table>
          <THead><TR className="hover:bg-transparent"><TH className="w-[104px]">등록일</TH><TH>시험</TH><TH className="hidden md:table-cell">스폰서</TH><TH className="hidden sm:table-cell">단계</TH><TH className="text-right">상태</TH></TR></THead>
          <TBody>
            {list.slice(0, limit).map(s => (
              <Fragment key={s.id}>
                <TR className="cursor-pointer" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
                  <TD className="whitespace-nowrap tabular-nums text-slate-700">
                    {dot(s.posted)}{isNew(s) && <Badge variant="new" className="ml-1.5 align-[1px]">신규</Badge>}
                  </TD>
                  <TD className="min-w-[220px]">
                    <div className="flex items-start gap-1.5">
                      <ChevronDown className={cn('mt-1 size-3.5 shrink-0 text-slate-400 transition-transform', open === s.id && 'rotate-180')} aria-hidden />
                      <div>
                        <div className="font-medium text-slate-900">{s.title}</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {s.inns.map(i => <Badge key={i} variant="outline">{ko[i]}</Badge>)}
                          {s.codes.map(c => <Badge key={c} variant="secondary" className="font-mono">{c}</Badge>)}
                          <Badge variant="outline" className="text-slate-500">{kindLabel(s.kind)}</Badge>
                        </div>
                        <div className="mt-1 text-[13px] text-slate-500 md:hidden">{s.sponsor}</div>
                      </div>
                    </div>
                  </TD>
                  <TD className="hidden min-w-[140px] text-slate-700 md:table-cell">{s.sponsor}</TD>
                  <TD className="hidden whitespace-nowrap text-slate-700 sm:table-cell">{phase(s.phases)}</TD>
                  <TD className="text-right"><StatusBadge s={s.status} /></TD>
                </TR>
                {open === s.id && (
                  <tr className="border-b border-slate-100 bg-slate-50/70">
                    <td colSpan={5} className="px-3 py-3 sm:pl-[120px]">
                      <Detail items={[
                        ['대상 질환', s.conditions.join(', ')], ['목표 환자 수', s.enroll ? `${fmt(s.enroll)}명` : null],
                        ['시작일', dot(s.start)], ['1차 종료(예정)일', dot(s.pcd)],
                        ['시험 국가', s.countries.length ? `${s.countries.slice(0, 5).join(', ')}${s.countries.length > 5 ? ` 외 ${s.countries.length - 5}개국` : ''}` : null],
                        ['마지막 갱신', dot(s.updated)], ['이 화면에서 처음 확인', s.firstSeen ? dot(s.firstSeen) : '수집 시작 전부터 있음'], ['등록 번호', s.id],
                      ]} />
                      <a href={s.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-[13.5px] font-medium text-teal-700 hover:underline">
                        ClinicalTrials.gov에서 원문 보기<ExternalLink className="size-3.5" aria-hidden />
                      </a>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
            {!list.length && <TR><TD colSpan={5} className="py-10 text-center text-slate-500">해당하는 시험이 없습니다.</TD></TR>}
          </TBody>
        </Table>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[13.5px] text-slate-600">
          <span className="tabular-nums">{fmt(Math.min(limit, list.length))} / {fmt(list.length)}건</span>
          {limit < list.length && (
            <button type="button" onClick={() => setLimit(limit + 30)} className="rounded-md border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 shadow-xs hover:bg-slate-50">30건 더 보기</button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function Events({ events, byId, since, ko }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><History className="size-4 text-teal-600" aria-hidden />바뀐 점 기록</CardTitle>
        <CardDescription>매일 수집 결과를 전날과 비교해 새로 잡힌 시험과 상태가 바뀐 시험을 남깁니다. 기록 시작일은 {dot(since)}입니다.</CardDescription>
      </CardHeader>
      <CardContent>
        {!events.length ? (
          <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-[14px] text-slate-600">아직 감지된 변화가 없습니다. 매일 오전 9시에 다시 확인합니다.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {events.slice(0, 20).map((e, i) => {
              const s = byId[e.id];
              return (
                <li key={i} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2.5 text-[14px]">
                  <span className="w-[84px] shrink-0 tabular-nums text-slate-500">{dot(e.date)}</span>
                  <span className="min-w-0 flex-1">
                    {e.type === 'new'
                      ? <><Badge variant="new">새로 잡힘</Badge> <span className="text-slate-700">{s.inns.map(x => ko[x]).join(', ')}</span></>
                      : <span className="inline-flex flex-wrap items-center gap-1"><StatusBadge s={e.from} />→<StatusBadge s={e.to} /></span>}
                    <a href={s.url} target="_blank" rel="noreferrer" className="mt-0.5 block truncate text-slate-900 hover:underline">{s.codes[0] ? `${s.codes[0]} · ` : ''}{s.title}</a>
                  </span>
                  <span className="shrink-0 text-[13px] text-slate-500">{s.sponsor}</span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

const TERMS = [
  ['바이오시밀러', '특허가 끝난 바이오 의약품(오리지널)과 효과·안전성이 같다는 것을 시험으로 증명한 의약품. 합성 의약품의 제네릭과 비슷한 개념입니다.'],
  ['오리지널', '처음 개발된 제품. 예: 인플릭시맙 성분의 오리지널은 Remicade입니다.'],
  ['임상 1상·3상', '1상은 적은 인원으로 약물 농도와 안전성을, 3상은 많은 환자로 치료 효과를 확인하는 단계입니다.'],
  ['개발 코드', '제품 이름이 정해지기 전 회사가 붙이는 이름. 예: CT-P13, SB27, AVT32'],
];

function Summary({ D, recent, prevYear, topActive, ko }) {
  const { meta, studies, events } = D;
  const latest = studies[0];
  const todayEvents = events.filter(e => e.date >= addDays(meta.today, -7)).length;
  const lines = [
    <>지금 진행 중인 바이오시밀러 시험은 <b>{fmt(meta.active)}건</b>이고, 가장 많은 성분은 <b>{topActive.ko}</b>(오리지널 {topActive.ref}) <b>{fmt(topActive.active)}건</b>입니다.</>,
    <>최근 1년 동안 새로 등록된 시험은 <b>{fmt(recent)}건</b>으로, 그 전 1년({fmt(prevYear)}건)보다 {recent > prevYear ? '늘었습니다' : recent < prevYear ? '줄었습니다' : '같습니다'}.</>,
    latest && <>가장 최근 등록은 {dot(latest.posted)}, <b>{latest.sponsor}</b>의 {latest.inns.map(i => ko[i]).join('·')} 시험({kindLabel(latest.kind)})입니다.</>,
    <>최근 7일 동안 바뀐 점은 <b>{fmt(todayEvents)}건</b>입니다{todayEvents ? '. 아래 "어제와 달라진 점"에서 확인하세요.' : '.'}</>,
  ].filter(Boolean);
  return (
    <Card className="mt-4 p-5">
      <h2 className="flex items-center gap-2 text-[16px] font-semibold"><ListChecks className="size-4 text-teal-700" aria-hidden />한눈에 보기</h2>
      <ul className="mt-3 grid gap-2 text-[15px] leading-relaxed text-slate-700">
        {lines.map((l, i) => <li key={i} className="flex gap-2"><span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-teal-600" /><span className="min-w-0">{l}</span></li>)}
      </ul>
      <details className="group mt-4 border-t border-slate-100 pt-3">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[14px] font-medium text-slate-700 hover:text-slate-900">
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />처음 보는 분을 위한 용어 풀이
        </summary>
        <dl className="mt-3 grid gap-3 text-[14px] sm:grid-cols-2">
          {TERMS.map(([k, v]) => <div key={k}><dt className="font-semibold text-slate-900">{k}</dt><dd className="mt-0.5 text-slate-600">{v}</dd></div>)}
        </dl>
      </details>
    </Card>
  );
}

function Domestic({ dom, targets }) {
  const [limit, setLimit] = useState(10);
  const rows = targets.map(t => ({ ...t, ...dom.byTarget.find(b => b.inn === t.inn) })).filter(r => r.products > 0);
  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Landmark className="size-4 text-teal-700" aria-hidden />성분별 국내 허가</CardTitle>
          <CardDescription>지금 판매 허가가 유효한 품목 수입니다. 용량이 다르면 품목이 따로 잡힙니다.</CardDescription>
        </CardHeader>
        <CardContent className="px-2 sm:px-5">
          <Table>
            <THead><TR className="hover:bg-transparent"><TH>성분</TH><TH className="text-right">품목</TH><TH className="text-right">회사</TH><TH className="text-right">최근 허가</TH></TR></THead>
            <TBody>
              {rows.map(r => (
                <TR key={r.inn}>
                  <TD className="py-2"><div className="font-medium">{r.ko}</div><div className="text-[12px] text-slate-500">오리지널 {r.ref}</div></TD>
                  <TD className="py-2 text-right tabular-nums">{fmt(r.products)}</TD>
                  <TD className="py-2 text-right tabular-nums">{fmt(r.companies)}</TD>
                  <TD className="whitespace-nowrap py-2 text-right tabular-nums text-slate-600">{dot(r.latest)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </CardContent>
      </Card>
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><CalendarPlus className="size-4 text-teal-700" aria-hidden />최근 국내 허가 품목</CardTitle>
          <CardDescription>허가일이 최근인 순서입니다. 영문 제품명이 오리지널 이름과 같으면 오리지널로 표시했습니다.</CardDescription>
        </CardHeader>
        <CardContent className="px-2 sm:px-5">
          <ul className="divide-y divide-slate-100">
            {dom.items.slice(0, limit).map(it => (
              <li key={it.seq} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 px-1 py-2.5 text-[14px]">
                <span className="w-[84px] shrink-0 tabular-nums text-slate-500">{dot(it.date)}</span>
                <span className="min-w-0 flex-1">
                  <span className="break-all font-medium text-slate-900">{it.name}</span>
                  <span className="ml-1.5 text-[13px] text-slate-500">{it.company}</span>
                </span>
                <span className="flex gap-1">
                  <Badge variant="outline">{targets.find(t => t.inn === it.inn)?.ko}</Badge>
                  <Badge variant={it.original ? 'secondary' : 'info'}>{it.original ? '오리지널' : '바이오시밀러 등'}</Badge>
                </span>
              </li>
            ))}
          </ul>
          {limit < dom.items.length && (
            <button type="button" onClick={() => setLimit(limit + 20)} className="mt-3 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-[13.5px] font-medium text-slate-700 shadow-xs hover:bg-slate-50">20건 더 보기</button>
          )}
          <p className="mt-3 px-1 text-[13px] text-slate-500">출처: 식품의약품안전처 의약품 제품 허가정보 (공공데이터포털) · {kstTime(dom.fetchedAt)} 기준</p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Dashboard({ D }) {
  const { meta, targets, years, sponsors, kinds, events, studies } = D;
  const [inn, setInn] = useState('all');
  const byId = useMemo(() => Object.fromEntries(studies.map(s => [s.id, s])), [studies]);
  const ko = Object.fromEntries(targets.map(t => [t.inn, t.ko]));
  const newSince = addDays(meta.today, -14);
  const isNew = s => (s.firstSeen && s.firstSeen >= newSince) || s.posted >= newSince;
  const recent = studies.filter(s => s.posted >= addDays(meta.today, -365)).length;
  const prevYear = studies.filter(s => s.posted < addDays(meta.today, -365) && s.posted >= addDays(meta.today, -730)).length;
  const topActive = [...targets].sort((a, b) => b.active - a.active)[0];
  const pick = i => { setInn(i); document.getElementById('list')?.scrollIntoView({ behavior: 'smooth' }); };

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[14px] font-medium text-teal-700"><Radar className="size-4" aria-hidden />공개 데이터 자동 수집 · 개인 포트폴리오</div>
          <h1 className="mt-1.5 text-[28px] font-bold tracking-tight sm:text-[32px]">바이오시밀러 임상 레이더</h1>
          <p className="mt-2 max-w-2xl text-[15.5px] text-slate-600">항체 의약품 성분 {targets.length}개를 두고, 전 세계에서 어떤 바이오시밀러 임상이 새로 등록되고 끝나는지 매일 모아 보여 줍니다.</p>
        </div>
        <div className="shrink-0 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-[13.5px] shadow-sm">
          <div className="flex items-center gap-1.5 text-slate-600"><CloudDownload className="size-3.5" aria-hidden />데이터 기준</div>
          <div className="mt-0.5 font-semibold tabular-nums">{kstTime(meta.fetchedAt)} (KST)</div>
          <div className="text-slate-500">{meta.source} · 매일 09:00 확인</div>
        </div>
      </header>

      <Card className="mt-6 border-teal-100 bg-teal-50/40 p-5">
        <div className="flex gap-3">
          <Info className="mt-0.5 size-4 shrink-0 text-teal-600" aria-hidden />
          <div className="text-[14.5px] leading-relaxed text-slate-700">
            <b className="text-slate-900">만든 이유</b><br />
            회사에서 식품 법령·안전 이슈를 매일 모아 담당자에게 메일로 보내는 자동화를 3년 넘게 운영했습니다. 담당자가 사이트를 하나씩 열어 보던 일을 대신하는 일이었습니다.
            바이오시밀러 개발에서는 경쟁 제품의 임상 진행 상황이 그런 정보라고 보고, 같은 방식을 ClinicalTrials.gov 공개 데이터에 적용해 처음부터 만들었습니다.
            경쟁사 동향을 챙겨야 하는 사업개발·허가 담당자가 사이트를 일일이 검색하지 않고 이 화면 하나로 확인하는 상황을 생각했습니다.
          </div>
        </div>
      </Card>

      <Summary D={D} recent={recent} prevYear={prevYear} topActive={topActive} ko={ko} />

      <section className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="요약">
        <Kpi icon={Pill} label="추적 성분" value={targets.length} unit="개" foot="오리지널 제품 기준 항체·융합단백질" />
        <Kpi icon={FlaskConical} label="바이오시밀러 관련 임상" value={meta.total} foot={`성분 ${targets.length}개 합계, 중복 제외`} />
        <Kpi icon={Activity} label="진행 중" value={meta.active} foot={topActive ? `가장 많은 성분: ${topActive.ko} ${fmt(topActive.active)}건` : ''} />
        <Kpi icon={CalendarPlus} label="최근 1년 새 등록" value={recent} foot={`그 전 1년은 ${fmt(prevYear)}건`} />
      </section>

      <section className="mt-10">
        <SectionHead id="map" no="01" title="어떤 약의 바이오시밀러가 언제 많이 개발됐나" desc="해마다 새로 시작된 바이오시밀러 시험 수입니다. 색이 진할수록 많습니다. 오리지널 약의 특허 만료가 다가오면 그 성분에 시험이 몰립니다." />
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Grid3x3 className="size-4 text-teal-600" aria-hidden />성분 × 등록 연도</CardTitle></CardHeader>
          <CardContent><Heatmap targets={targets} years={years} onPick={pick} picked={inn} /></CardContent>
        </Card>
      </section>

      {D.domestic && (
        <section className="mt-10">
          <SectionHead id="kr" no="02" title="국내에서는 얼마나 허가됐나" desc={`식약처에 허가된 같은 성분 제품입니다. 해외 임상이 끝나면 몇 년 안에 이 목록에 새 제품이 생깁니다. 정상 허가 품목 ${fmt(D.domestic.total)}건.`} />
          <Domestic dom={D.domestic} targets={targets} />
        </section>
      )}

      <section className="mt-10">
        <SectionHead id="who" no={D.domestic ? '03' : '02'} title="누가, 어느 단계까지 와 있나" desc="지금 진행 중인 시험을 맡은 회사·기관과, 전체 시험이 어느 단계인지입니다. 단계는 시험 제목을 보고 자동으로 나눈 것이라 참고용입니다." />
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Building2 className="size-4 text-teal-600" aria-hidden />진행 중 시험이 많은 개발 회사·기관</CardTitle>
              <CardDescription>상위 {sponsors.length}곳, 진행 중 {fmt(meta.active)}건 기준</CardDescription>
            </CardHeader>
            <CardContent><HBars items={sponsors.map(s => ({ name: s.name, n: s.n }))} color={TRIAL} total={meta.active} /></CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><GitCompareArrows className="size-4 text-teal-600" aria-hidden />시험 유형</CardTitle>
              <CardDescription>보통 약물 농도 비교 → 치료 효과 비교 → 출시 → 실제 사용 관찰 순서로 진행됩니다</CardDescription>
            </CardHeader>
            <CardContent>
              <HBars items={kinds.map(k => ({ name: kindLabel(k.name), n: k.n }))} color={TRIAL} total={meta.total} />
              <dl className="mt-4 grid gap-1.5 border-t border-slate-100 pt-3 text-[13px] text-slate-600">
                {kinds.filter(k => KIND[k.name]?.[1]).map(k => <div key={k.name}><dt className="inline font-medium text-slate-800">{kindLabel(k.name)}</dt> <dd className="inline">· {KIND[k.name][1]}</dd></div>)}
              </dl>
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="mt-10">
        <SectionHead id="changes" no={D.domestic ? '04' : '03'} title="어제와 달라진 점" desc="담당자가 매일 확인할 부분입니다. 새 시험이 생기거나, 모집이 끝나거나, 시험이 중단되면 여기에 남습니다." />
        <Events events={events} byId={byId} since={meta.trackingSince} ko={ko} />
      </section>

      <section className="mt-10">
        <SectionHead id="list" no={D.domestic ? '05' : '04'} title="시험 하나씩 보기" desc="시험 이름은 등록된 영어 원문 그대로입니다. 행을 누르면 질환, 환자 수, 국가 같은 세부 내용이 나옵니다." />
        <StudyTable studies={studies} targets={targets} inn={inn} setInn={setInn} isNew={isNew} />
      </section>

      <section className="mt-10">
        <SectionHead id="how" no={D.domestic ? '06' : '05'} title="어떻게 돌아가나" />
        <Card className="p-5">
          <ol className="grid gap-4 sm:grid-cols-4">
            {[
              [CloudDownload, '수집', `GitHub Actions가 매일 09:00(KST) ClinicalTrials.gov에서 바이오시밀러 시험을, 식약처 공공데이터에서 국내 허가 품목을 받습니다.`],
              [ListChecks, '검증', '바이오시밀러를 병용약으로만 쓴 항암 시험 등은 규칙으로 거르고, 규칙이 놓친 건은 직접 확인해 사유와 함께 제외 목록에 남깁니다. 건수가 30% 넘게 줄면 화면을 바꾸지 않고 멈춥니다.'],
              [GitCompareArrows, '변경 감지', '전날 기록과 비교해 새로 잡힌 시험과 상태가 바뀐 시험을 남깁니다.'],
              [Rocket, '배포', '바뀐 날에만 커밋하고, Vercel이 정적 페이지로 다시 만듭니다. 방문할 때 API를 부르지 않습니다.'],
            ].map(([Icon, t, d], i) => (
              <li key={t} className="text-[14px]">
                <div className="flex items-center gap-2 font-semibold"><span className="grid size-6 place-items-center rounded-md bg-teal-50 text-[12px] tabular-nums text-teal-700">{i + 1}</span><Icon className="size-4 text-slate-500" aria-hidden />{t}</div>
                <p className="mt-1.5 text-slate-600">{d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 border-t border-slate-100 pt-4 text-[13.5px] text-slate-600">
            <span>이번 수집: 받은 <b className="tabular-nums text-slate-900">{fmt(meta.received)}</b>건 → 관련 <b className="tabular-nums text-slate-900">{fmt(meta.total)}</b>건 · 형식 오류로 제외 <b className="tabular-nums text-slate-900">{fmt(meta.dropped)}</b>건</span>
            <span>마지막 화면 갱신 {kstTime(meta.builtAt)}</span>
          </div>
          {meta.warnings.length > 0 && (
            <ul className="mt-3 grid gap-1 text-[13.5px] text-amber-800">
              {meta.warnings.map(w => <li key={w} className="flex items-center gap-1.5"><CircleAlert className="size-3.5" aria-hidden />{w}</li>)}
            </ul>
          )}
        </Card>
      </section>

      <footer className="mt-10 border-t border-slate-200 pt-5 text-[13px] leading-relaxed text-slate-500">
        ClinicalTrials.gov 공개 데이터로 만든 개인 포트폴리오이며 특정 기업과 관계가 없습니다. 검색어로 모은 결과라 바이오시밀러와 직접 관련 없는 시험이 섞이거나 빠진 시험이 있을 수 있습니다.
        검색 조건: (성분명 또는 오리지널 제품명) AND ({meta.term}). 받은 {fmt(meta.received)}건 중 제목·중재약·요약을 보고 바이오시밀러 시험이 아닌 {fmt(meta.offTopic)}건을 뺐습니다.
        {' '}<a href={meta.sourceUrl} target="_blank" rel="noreferrer" className="underline hover:text-slate-700">API 문서</a>
      </footer>
    </main>
  );
}
