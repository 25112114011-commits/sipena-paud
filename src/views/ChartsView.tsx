import React, { useState } from 'react';
import {
  CategoryDistributionBarChart,
  IndividualTrajectoryLineChart,
  NineIndicatorsBarChart,
  PeriodComparisonChart,
} from '../components/InteractiveCharts.tsx';
import type { AuthUser } from '../types/sipena.ts';
import type { SipenaWorkspaceData } from '../utils/api.ts';

interface ChartsViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
}

export const ChartsView: React.FC<ChartsViewProps> = ({ user, data }) => {
  const isTeacher = user.role === 'teacher';
  const completed = data.assessments.filter((a) => a.status === 'completed');

  const [selectedChildId, setSelectedChildId] = useState<string>(
    isTeacher ? 'ALL' : data.children[0]?.id || '',
  );
  const [periodFilter, setPeriodFilter] = useState<string>('ALL');

  const availablePeriods = Array.from(new Set(completed.map((a) => a.period)));

  const scopedAssessments = completed.filter((a) => {
    const matchChild =
      selectedChildId === 'ALL' || a.childId === selectedChildId;
    const matchPeriod = periodFilter === 'ALL' || a.period === periodFilter;
    return matchChild && matchPeriod;
  });

  const trajectoryChildId =
    selectedChildId !== 'ALL' ? selectedChildId : data.children[0]?.id || '';
  const trajectoryChild = data.children.find((c) => c.id === trajectoryChildId);
  const trajectoryAssessments = completed.filter(
    (a) => a.childId === trajectoryChildId,
  );

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#0F2744]">
            Grafik Perkembangan Kemandirian Anak
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Grafik diperbarui otomatis setiap kali guru menyimpan penilaian baru.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isTeacher && (
            <select
              value={selectedChildId}
              onChange={(e) => setSelectedChildId(e.target.value)}
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">Semua Anak ({data.children.length})</option>
              {data.children.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
          >
            <option value="ALL">Semua Periode</option>
            {availablePeriods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* 1 & 2: Nine Indicators + Category Distribution */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
          <NineIndicatorsBarChart assessments={scopedAssessments} />
        </div>
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5">
          <CategoryDistributionBarChart assessments={scopedAssessments} />
        </div>
      </section>

      {/* 3 & 4: Period Comparison + Individual Trajectory */}
      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <PeriodComparisonChart
            assessments={completed.filter(
              (a) => selectedChildId === 'ALL' || a.childId === selectedChildId,
            )}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <IndividualTrajectoryLineChart
            assessments={trajectoryAssessments}
            childName={trajectoryChild?.name || 'Anak'}
          />
        </div>
      </section>
    </div>
  );
};
