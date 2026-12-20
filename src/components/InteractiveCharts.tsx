import React, { useState } from 'react';
import { INDICATORS } from '../data/instrument.ts';
import type { AssessmentRecord, CategoryCode } from '../types/sipena.ts';

export const NineIndicatorsBarChart: React.FC<{
  assessments: AssessmentRecord[];
  title?: string;
}> = ({ assessments, title = 'Skor Sembilan Indikator Kemandirian (Maks. 8/Indikator)' }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (assessments.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
        Belum ada data penilaian selesai untuk ditampilkan pada grafik indikator.
      </div>
    );
  }

  // Average per indicator across the provided assessments
  const data = INDICATORS.map((ind) => {
    const scores = assessments.map(
      (a) => a.indicatorScores.find((s) => s.indicatorId === ind.id)?.score ?? 0,
    );
    const avg = scores.reduce((sum, v) => sum + v, 0) / scores.length;
    return {
      id: ind.id,
      name: ind.name,
      short: `Ind. ${ind.id}`,
      value: Number(avg.toFixed(2)),
    };
  });

  const width = 720;
  const height = 270;
  const padLeft = 40;
  const padBottom = 46;
  const padTop = 20;
  const padRight = 16;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const barSlot = chartW / data.length;
  const barW = Math.min(38, barSlot * 0.56);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <h4 className="font-display font-semibold text-sm text-[#0F2744]">{title}</h4>
        <span className="text-xs text-slate-500 tabular-nums">
          Basis: {assessments.length} penilaian
        </span>
      </div>
      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[540px] h-auto select-none"
          role="img"
          aria-label={title}
        >
          {[0, 2, 4, 6, 8].map((tick) => {
            const y = padTop + chartH - (tick / 8) * chartH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={tick === 0 ? undefined : '3 3'}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {data.map((d, idx) => {
            const x = padLeft + idx * barSlot + (barSlot - barW) / 2;
            const barH = (d.value / 8) * chartH;
            const y = padTop + chartH - barH;
            const isHover = hoveredIdx === idx;
            const fill =
              d.value >= 6.5 ? '#10B981' : d.value >= 4.5 ? '#2563EB' : '#F97316';

            return (
              <g
                key={d.id}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={Math.max(2, barH)}
                  rx={6}
                  fill={fill}
                  opacity={hoveredIdx === null || isHover ? 1 : 0.6}
                  className="transition-opacity duration-150"
                />
                <text
                  x={x + barW / 2}
                  y={y - 6}
                  textAnchor="middle"
                  className="fill-slate-700 text-[10.5px] font-mono font-semibold"
                >
                  {d.value}
                </text>
                <text
                  x={x + barW / 2}
                  y={height - 24}
                  textAnchor="middle"
                  className="fill-slate-600 text-[10.5px] font-medium"
                >
                  {d.short}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {hoveredIdx !== null && data[hoveredIdx] ? (
        <div className="mt-2 px-3 py-2 rounded-lg bg-[#E8F2FC] border border-sky-200 text-xs text-[#0F2744] flex items-center justify-between gap-2">
          <span className="font-medium">
            Indikator {data[hoveredIdx].id}: {data[hoveredIdx].name}
          </span>
          <span className="font-mono font-semibold tabular-nums shrink-0">
            Rata-rata {data[hoveredIdx].value} / 8.00
          </span>
        </div>
      ) : (
        <div className="mt-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
          Arahkan kursor pada batang indikator untuk melihat rincian nama indikator dan skor rata-rata.
        </div>
      )}
    </div>
  );
};

export const CategoryDistributionBarChart: React.FC<{
  assessments: AssessmentRecord[];
  title?: string;
}> = ({ assessments, title = 'Distribusi Kategori Pengamatan (BB, MB, BSH, BSB)' }) => {
  const [hovered, setHovered] = useState<CategoryCode | null>(null);

  const totals: Record<CategoryCode, number> = { BB: 0, MB: 0, BSH: 0, BSB: 0 };
  for (const a of assessments) {
    totals.BB += a.categoryCounts.BB || 0;
    totals.MB += a.categoryCounts.MB || 0;
    totals.BSH += a.categoryCounts.BSH || 0;
    totals.BSB += a.categoryCounts.BSB || 0;
  }

  const grandTotal = totals.BB + totals.MB + totals.BSH + totals.BSB;
  const maxVal = Math.max(1, totals.BB, totals.MB, totals.BSH, totals.BSB);

  const categories: Array<{
    code: CategoryCode;
    label: string;
    color: string;
    bg: string;
  }> = [
    { code: 'BB', label: 'Belum Berkembang', color: '#E11D48', bg: 'bg-rose-50 text-rose-700' },
    { code: 'MB', label: 'Mulai Berkembang', color: '#F97316', bg: 'bg-amber-50 text-amber-700' },
    { code: 'BSH', label: 'Berkembang Sesuai Harapan', color: '#2563EB', bg: 'bg-sky-50 text-sky-700' },
    { code: 'BSB', label: 'Berkembang Sangat Baik', color: '#10B981', bg: 'bg-emerald-50 text-emerald-700' },
  ];

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 gap-2">
        <h4 className="font-display font-semibold text-sm text-[#0F2744]">{title}</h4>
        <span className="text-xs text-slate-500 tabular-nums">
          Total butir: {grandTotal}
        </span>
      </div>

      <div className="space-y-3">
        {categories.map((cat) => {
          const count = totals[cat.code];
          const pct = grandTotal > 0 ? Math.round((count / grandTotal) * 100) : 0;
          const barPct = maxVal > 0 ? (count / maxVal) * 100 : 0;
          return (
            <div
              key={cat.code}
              onMouseEnter={() => setHovered(cat.code)}
              onMouseLeave={() => setHovered(null)}
              className={`p-2.5 rounded-xl border transition-colors ${
                hovered === cat.code
                  ? 'border-slate-300 bg-slate-50'
                  : 'border-slate-100 bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`px-2 py-0.5 rounded font-mono font-semibold text-[11px] ${cat.bg}`}>
                    {cat.code}
                  </span>
                  <span className="text-slate-700 font-medium truncate">{cat.label}</span>
                </div>
                <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                  {count} butir ({pct}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${barPct}%`, backgroundColor: cat.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const PeriodComparisonChart: React.FC<{
  assessments: AssessmentRecord[];
}> = ({ assessments }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (assessments.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
        Belum ada riwayat penilaian antarperiode untuk dibandingkan.
      </div>
    );
  }

  // Group assessments by period preserving chronological appearance
  const ordered = [...assessments].sort((a, b) =>
    a.observedDate.localeCompare(b.observedDate),
  );

  const periodMap = new Map<string, { total: number; count: number; latestDate: string }>();
  for (const a of ordered) {
    const prev = periodMap.get(a.period) || { total: 0, count: 0, latestDate: a.observedDate };
    periodMap.set(a.period, {
      total: prev.total + a.totalScore,
      count: prev.count + 1,
      latestDate: a.observedDate,
    });
  }

  const points = Array.from(periodMap.entries()).map(([period, val], idx) => ({
    idx,
    period,
    shortLabel: period.length > 24 ? `${period.slice(0, 22)}…` : period,
    avgScore: Number((val.total / val.count).toFixed(1)),
    count: val.count,
  }));

  const width = 660;
  const height = 240;
  const padL = 44;
  const padR = 24;
  const padT = 22;
  const padB = 48;
  const cw = width - padL - padR;
  const ch = height - padT - padB;

  const getX = (i: number) =>
    points.length === 1 ? padL + cw / 2 : padL + (i / (points.length - 1)) * cw;
  const getY = (score: number) => padT + ch - (score / 72) * ch;

  const polyline = points.map((p, i) => `${getX(i)},${getY(p.avgScore)}`).join(' ');

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <h4 className="font-display font-semibold text-sm text-[#0F2744]">
          Perbandingan Skor Pengolahan Antarperiode (Maks. 72)
        </h4>
        <span className="text-xs text-slate-500 tabular-nums">
          {points.length} periode tercatat
        </span>
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[480px] h-auto select-none">
          {[0, 18, 36, 54, 72].map((t) => {
            const y = getY(t);
            return (
              <g key={t}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={t === 0 ? undefined : '3 3'}
                />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                  {t}
                </text>
              </g>
            );
          })}

          {/* Bar background + line overlay */}
          {points.map((p, i) => {
            const cx = getX(i);
            const y = getY(p.avgScore);
            return (
              <rect
                key={`bar-${p.period}`}
                x={cx - 18}
                y={y}
                width={36}
                height={Math.max(2, padT + ch - y)}
                rx={6}
                fill="#D6E8FA"
                opacity={hoveredIdx === i ? 0.95 : 0.65}
              />
            );
          })}

          {points.length > 1 && (
            <polyline
              fill="none"
              stroke="#0F2744"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
          )}

          {points.map((p, i) => {
            const cx = getX(i);
            const cy = getY(p.avgScore);
            const active = hoveredIdx === i;
            return (
              <g
                key={p.period}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={active ? 7 : 5}
                  fill="#F97316"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={cx}
                  y={cy - 11}
                  textAnchor="middle"
                  className="fill-[#0F2744] text-[11px] font-mono font-semibold"
                >
                  {p.avgScore}
                </text>
                <text
                  x={cx}
                  y={height - 20}
                  textAnchor="middle"
                  className="fill-slate-600 text-[10px]"
                >
                  {p.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      {hoveredIdx !== null && points[hoveredIdx] && (
        <div className="mt-2 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
          <span>{points[hoveredIdx].period}</span>
          <span className="font-mono font-semibold tabular-nums">
            Rata-rata Skor: {points[hoveredIdx].avgScore} / 72 ({points[hoveredIdx].count} penilaian)
          </span>
        </div>
      )}
    </div>
  );
};

export const IndividualTrajectoryLineChart: React.FC<{
  assessments: AssessmentRecord[];
  childName: string;
}> = ({ assessments, childName }) => {
  const sorted = [...assessments].sort((a, b) =>
    a.observedDate.localeCompare(b.observedDate),
  );

  if (sorted.length === 0) {
    return (
      <div className="p-6 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl">
        Belum ada riwayat penilaian untuk {childName}.
      </div>
    );
  }

  const width = 660;
  const height = 220;
  const padL = 44;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const cw = width - padL - padR;
  const ch = height - padT - padB;

  const getX = (i: number) =>
    sorted.length === 1 ? padL + cw / 2 : padL + (i / (sorted.length - 1)) * cw;
  const getY = (score: number) => padT + ch - (score / 72) * ch;

  const linePts = sorted.map((a, i) => `${getX(i)},${getY(a.totalScore)}`).join(' ');

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-3 gap-2 flex-wrap">
        <h4 className="font-display font-semibold text-sm text-[#0F2744]">
          Grafik Perkembangan Individual: {childName}
        </h4>
        <span className="text-xs text-slate-500 tabular-nums">
          {sorted.length} titik pengamatan
        </span>
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[460px] h-auto">
          {[0, 18, 36, 54, 72].map((t) => {
            const y = getY(t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E8F0" strokeDasharray="3 3" />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="fill-slate-400 text-[10px] font-mono">
                  {t}
                </text>
              </g>
            );
          })}

          {sorted.length > 1 && (
            <polyline
              fill="none"
              stroke="#10B981"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={linePts}
            />
          )}

          {sorted.map((a, i) => {
            const cx = getX(i);
            const cy = getY(a.totalScore);
            return (
              <g key={a.id}>
                <circle cx={cx} cy={cy} r={5.5} fill="#0F2744" stroke="#FFFFFF" strokeWidth="2" />
                <text x={cx} y={cy - 10} textAnchor="middle" className="fill-[#0F2744] text-[11px] font-mono font-semibold">
                  {a.totalScore}/72
                </text>
                <text x={cx} y={height - 16} textAnchor="middle" className="fill-slate-600 text-[10px] font-mono">
                  {a.observedDate}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
