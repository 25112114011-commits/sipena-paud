import React, { useState } from 'react';
import { CheckCircle2, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { INDICATORS } from '../data/instrument.ts';
import type { AuthUser, StimulationActivity } from '../types/sipena.ts';
import { apiFetch, formatIndonesianDate, type SipenaWorkspaceData } from '../utils/api.ts';

interface StimulationViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
}

const ActivityIllustration: React.FC<{ keyName: string }> = ({ keyName }) => {
  const palette: Record<string, { bg: string; accent: string; label: string }> = {
    shoes: { bg: '#E8F2FC', accent: '#0F2744', label: 'Kemandirian Pribadi' },
    bag: { bg: '#E0F2FE', accent: '#0284C7', label: 'Perlengkapan Diri' },
    puzzle: { bg: '#ECFDF5', accent: '#059669', label: 'Menyelesaikan Tugas' },
    task: { bg: '#F0FDF4', accent: '#16A34A', label: 'Ketuntasan Kerja' },
    instruction: { bg: '#EFF6FF', accent: '#2563EB', label: 'Mengikuti Arahan' },
    handwash: { bg: '#E0F2FE', accent: '#0369A1', label: 'Kebiasaan Sehat' },
    toys: { bg: '#FEF3C7', accent: '#D97706', label: 'Tanggung Jawab' },
    rules: { bg: '#EDE9FE', accent: '#4F46E5', label: 'Kedisiplinan' },
    initiative: { bg: '#FFEDD5', accent: '#EA580C', label: 'Inisiatif Mandiri' },
    explore: { bg: '#ECFDF5', accent: '#047857', label: 'Keberanian Mencoba' },
    choice: { bg: '#E8F2FC', accent: '#1D4ED8', label: 'Menentukan Pilihan' },
  };
  const theme = palette[keyName] || palette.shoes;

  return (
    <div
      className="h-32 rounded-xl border border-slate-200/80 flex items-center justify-between px-5 overflow-hidden"
      style={{ backgroundColor: theme.bg }}
    >
      <div className="space-y-1">
        <div
          className="text-[11px] font-semibold uppercase tracking-wide"
          style={{ color: theme.accent }}
        >
          {theme.label}
        </div>
        <div className="text-xs text-slate-600 max-w-[170px]">
          Panduan visual aktivitas stimulasi usia 5–6 tahun
        </div>
      </div>
      <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
        <circle cx="36" cy="36" r="30" fill="#FFFFFF" fillOpacity="0.85" />
        <rect
          x="22"
          y="22"
          width="28"
          height="28"
          rx="8"
          stroke={theme.accent}
          strokeWidth="2.5"
        />
        <path
          d="M29 36.5L34 41.5L44 30.5"
          stroke="#F97316"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};

export const StimulationView: React.FC<StimulationViewProps> = ({
  user,
  data,
  onRefresh,
}) => {
  const isTeacher = user.role === 'teacher';
  const [indicatorFilter, setIndicatorFilter] = useState<number | 'ALL'>('ALL');
  const [selectedActivity, setSelectedActivity] = useState<StimulationActivity | null>(
    null,
  );
  const [recChildId, setRecChildId] = useState(data.children[0]?.id || '');
  const [recNote, setRecNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredActivities = data.activities.filter(
    (a) => indicatorFilter === 'ALL' || a.indicatorId === indicatorFilter,
  );

  const handleAssignRecommendation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedActivity || !recChildId) return;
    setSaving(true);
    try {
      await apiFetch('/api/stimulations/recommend', {
        method: 'POST',
        body: JSON.stringify({
          childId: recChildId,
          activityId: selectedActivity.id,
          note: recNote,
        }),
      });
      await onRefresh();
      setSelectedActivity(null);
      setRecNote('');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveRec = async (id: string) => {
    await apiFetch(`/api/stimulations/recommend/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header & Indicator Filter */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[#0F2744]">
              Panduan Kegiatan Stimulasi Kemandirian
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Rancangan aktivitas praktis berbasis 9 indikator kemandirian untuk diterapkan di
              sekolah maupun di rumah.
            </p>
          </div>
          <select
            value={indicatorFilter}
            onChange={(e) =>
              setIndicatorFilter(
                e.target.value === 'ALL' ? 'ALL' : Number(e.target.value),
              )
            }
            className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white max-w-xs"
          >
            <option value="ALL">Semua Indikator (9 Indikator)</option>
            {INDICATORS.map((ind) => (
              <option key={ind.id} value={ind.id}>
                {ind.id}. {ind.name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Active Recommendations Section */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#EA580C]" />
          {isTeacher
            ? 'Rekomendasi Kegiatan yang Diberikan ke Anak'
            : 'Rekomendasi Stimulasi Khusus dari Guru untuk Anak Anda'}
        </h2>
        {data.recommendations.length === 0 ? (
          <p className="text-xs text-slate-500">
            Belum ada rekomendasi kegiatan khusus yang ditugaskan.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.recommendations.map((rec) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="text-xs font-bold text-emerald-950">
                    {rec.childName} — {rec.activityTitle}
                  </div>
                  <div className="text-[11px] text-emerald-800">
                    {rec.indicatorName} · Oleh {rec.teacherName} ·{' '}
                    {formatIndonesianDate(rec.assignedAt)}
                  </div>
                  {rec.note && <p className="text-xs text-slate-700 pt-1">{rec.note}</p>}
                </div>
                {isTeacher && (
                  <button
                    type="button"
                    onClick={() => handleRemoveRec(rec.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    title="Hapus rekomendasi"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Stimulation Activity Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filteredActivities.map((act) => (
          <article
            key={act.id}
            className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-4">
              <ActivityIllustration keyName={act.illustrationKey} />

              <div>
                <div className="text-xs text-slate-500">
                  Indikator {act.indicatorId} · {act.indicatorName}
                </div>
                <h3 className="font-display font-bold text-base text-[#0F2744] mt-1">
                  {act.title}
                </h3>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700">
                <div>
                  <span className="font-semibold text-[#0F2744]">Tujuan: </span>
                  {act.goal}
                </div>
                <div>
                  <span className="font-semibold text-[#0F2744]">Alat & Bahan: </span>
                  {act.materials}
                </div>
                <div>
                  <div className="font-semibold text-[#0F2744] mb-1">Langkah Pelaksanaan:</div>
                  <ol className="list-decimal list-inside space-y-1 text-slate-600">
                    {act.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div className="p-3 rounded-xl bg-[#E8F2FC]/60 border border-sky-200/70">
                    <div className="font-semibold text-[#0F2744] mb-0.5">Saran untuk Guru</div>
                    <p className="text-slate-700 leading-relaxed">{act.teacherTips}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                    <div className="font-semibold text-emerald-900 mb-0.5">
                      Saran untuk Orang Tua
                    </div>
                    <p className="text-slate-700 leading-relaxed">{act.parentTips}</p>
                  </div>
                </div>
              </div>
            </div>

            {isTeacher && (
              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedActivity(act);
                    setRecChildId(data.children[0]?.id || '');
                    setRecNote('');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Rekomendasikan ke Anak
                </button>
              </div>
            )}
          </article>
        ))}
      </section>

      {/* Assign Recommendation Modal */}
      {selectedActivity && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F2744]">
                Rekomendasikan Kegiatan Stimulasi
              </h3>
              <button
                type="button"
                onClick={() => setSelectedActivity(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs font-semibold text-slate-700">
              {selectedActivity.title}
            </div>
            <form onSubmit={handleAssignRecommendation} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Anak
                </label>
                <select
                  value={recChildId}
                  onChange={(e) => setRecChildId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  {data.children.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Kelas {c.className})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Khusus untuk Orang Tua / Pendamping
                </label>
                <textarea
                  rows={3}
                  value={recNote}
                  onChange={(e) => setRecNote(e.target.value)}
                  placeholder="Tuliskan fokus penguatan yang disarankan untuk anak ini..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedActivity(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {saving ? 'Menyimpan...' : 'Kirim Rekomendasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
