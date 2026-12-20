import React, { useState } from 'react';
import { Download, Printer, Search, Trash2 } from 'lucide-react';
import { CATEGORY_DETAILS, OBSERVATION_ITEMS } from '../data/instrument.ts';
import type { AuthUser } from '../types/sipena.ts';
import { apiFetch, formatIndonesianDate, type SipenaWorkspaceData } from '../utils/api.ts';
import { downloadAssessmentPdf } from '../utils/pdfExport.ts';

interface AssessmentResultsViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
}

export const AssessmentResultsView: React.FC<AssessmentResultsViewProps> = ({
  user,
  data,
  onRefresh,
}) => {
  const isTeacher = user.role === 'teacher';
  const [search, setSearch] = useState('');
  const [childFilter, setChildFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'completed' | 'draft'>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(
    data.assessments[0]?.id || null,
  );

  const filtered = data.assessments.filter((a) => {
    const matchesChild = childFilter === 'ALL' || a.childId === childFilter;
    const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
    const matchesSearch =
      !search.trim() ||
      (a.childName || '').toLowerCase().includes(search.toLowerCase()) ||
      a.teacherName.toLowerCase().includes(search.toLowerCase()) ||
      a.period.toLowerCase().includes(search.toLowerCase());
    return matchesChild && matchesStatus && matchesSearch;
  });

  const active =
    filtered.find((a) => a.id === selectedId) || filtered[0] || undefined;
  const activeChild = active
    ? data.children.find((c) => c.id === active.childId)
    : undefined;

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/assessments/${id}`, { method: 'DELETE' });
    setSelectedId(null);
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <section className="no-print bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama anak, guru penilai, atau periode..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={childFilter}
            onChange={(e) => setChildFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
          >
            <option value="ALL">Semua Anak</option>
            {data.children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {isTeacher && (
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'ALL' | 'completed' | 'draft')
              }
              className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
            >
              <option value="ALL">Semua Status</option>
              <option value="completed">Selesai</option>
              <option value="draft">Draft</option>
            </select>
          )}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          Belum ada hasil penilaian yang sesuai dengan pencarian atau filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left selector list */}
          <div className="no-print xl:col-span-4 space-y-2.5">
            {filtered.map((a) => {
              const isSelected = active?.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedId(a.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                    isSelected
                      ? 'bg-[#0F2744] text-white border-[#0F2744]'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm">
                      {a.childName}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isSelected ? 'text-sky-200' : 'text-[#0F2744]'
                      }`}
                    >
                      {a.totalScore}/{a.maxScore}
                    </span>
                  </div>
                  <div
                    className={`text-xs mt-1 ${
                      isSelected ? 'text-sky-100/90' : 'text-slate-600'
                    }`}
                  >
                    {a.period}
                  </div>
                  <div
                    className={`text-[11px] mt-1.5 flex items-center justify-between ${
                      isSelected ? 'text-sky-200/80' : 'text-slate-500'
                    }`}
                  >
                    <span>
                      {formatIndonesianDate(a.observedDate)} · {a.teacherName}
                    </span>
                    <span>
                      {a.status === 'completed' ? 'Selesai' : 'Draft'}
                      {a.isDemo ? ' · Demo' : ''}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Detailed Result Card */}
          {active && (
            <div className="xl:col-span-8 bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <div className="text-xs text-slate-500">
                    {active.isDemo ? 'Data Demonstrasi · ' : ''}
                    {active.period}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#0F2744] mt-0.5">
                    Hasil Penilaian: {active.childName}
                  </h2>
                  <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                    <div>
                      Kelas: {activeChild?.className || active.childClass || 'B1'} · Usia:{' '}
                      {activeChild?.ageLabel || '-'}
                    </div>
                    <div>
                      Guru Penilai: <strong>{active.teacherName}</strong> · Tanggal Observasi:{' '}
                      {formatIndonesianDate(active.observedDate)}
                    </div>
                    <div>
                      Tingkat Bantuan Dominan: <strong>{active.dominantAssistance}</strong>
                    </div>
                  </div>
                </div>

                <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Cetak
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadAssessmentPdf(active, activeChild, data.schoolSettings)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh PDF
                  </button>
                  {isTeacher && (
                    <button
                      type="button"
                      onClick={() => handleDelete(active.id)}
                      className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Hapus hasil penilaian"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Recap Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 rounded-xl bg-[#E8F2FC] border border-sky-200">
                  <div className="text-[11px] text-[#0F2744] font-medium">Skor Pengolahan</div>
                  <div className="font-mono text-xl font-bold text-[#0F2744] tabular-nums mt-0.5">
                    {active.totalScore}/{active.maxScore}
                  </div>
                </div>
                {(['BB', 'MB', 'BSH', 'BSB'] as const).map((code) => (
                  <div
                    key={code}
                    className={`p-3 rounded-xl border ${CATEGORY_DETAILS[code].badgeBg}`}
                  >
                    <div className="text-[11px] font-medium">{code}</div>
                    <div className="font-mono text-xl font-bold tabular-nums mt-0.5">
                      {active.categoryCounts[code]}
                    </div>
                  </div>
                ))}
              </div>

              {/* 9 Indicators Recap Table */}
              <div>
                <h3 className="font-display font-bold text-sm text-[#0F2744] mb-3">
                  Rekapitulasi Sembilan Indikator
                </h3>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2.5 px-3">No</th>
                        <th className="py-2.5 px-3">Indikator Kemandirian</th>
                        <th className="py-2.5 px-3">Butir Positif</th>
                        <th className="py-2.5 px-3">Butir Negatif</th>
                        <th className="py-2.5 px-3 text-right">Skor Indikator</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {active.indicatorScores.map((ind) => (
                        <tr key={ind.indicatorId}>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {ind.indicatorId}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-slate-900">
                            {ind.indicatorName}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                            {ind.positiveCategory}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-slate-800">
                            {ind.negativeCategory}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-[#0F2744] tabular-nums">
                            {ind.score} / {ind.maxScore}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* 18 Observation Items */}
              <div>
                <h3 className="font-display font-bold text-sm text-[#0F2744] mb-3">
                  Rincian 18 Butir Pengamatan
                </h3>
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th className="py-2.5 px-3">No</th>
                        <th className="py-2.5 px-3">Pernyataan Pengamatan</th>
                        <th className="py-2.5 px-3">Kategori</th>
                        <th className="py-2.5 px-3 text-right">Skor</th>
                        <th className="py-2.5 px-3">Bantuan & Catatan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {active.items.map((item) => {
                        const def = OBSERVATION_ITEMS.find(
                          (d) => d.itemNumber === item.itemNumber,
                        );
                        return (
                          <tr key={item.itemNumber} className="align-top">
                            <td className="py-2.5 px-3 font-mono text-slate-500">
                              {item.itemNumber}
                            </td>
                            <td className="py-2.5 px-3 text-slate-800">
                              <div>{def?.statement}</div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {item.isNegative ? 'Pernyataan Negatif' : 'Pernyataan Positif'}
                                {item.situation ? ` · ${item.situation}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="font-mono font-bold text-[#0F2744]">
                                {item.category}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                              {item.score}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              <div className="font-medium text-slate-800">
                                {item.assistanceLevel}
                              </div>
                              {item.teacherNote && (
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  {item.teacherNote}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* General Teacher Notes */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="text-xs font-bold text-[#0F2744]">Catatan Guru</div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {active.generalNotes || 'Tidak ada catatan tambahan.'}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
