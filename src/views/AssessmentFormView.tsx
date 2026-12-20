import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileEdit, Info, Save } from 'lucide-react';
import {
  ASSISTANCE_LEVELS,
  CATEGORY_DETAILS,
  computeAssessmentSummary,
  INDICATORS,
  OBSERVATION_ITEMS,
  PERIOD_OPTIONS,
} from '../data/instrument.ts';
import type {
  AssessmentItemEntry,
  AssessmentRecord,
  AssistanceLevel,
  CategoryCode,
  TeacherMenu,
} from '../types/sipena.ts';
import { apiFetch, formatIndonesianDate, type SipenaWorkspaceData } from '../utils/api.ts';

interface AssessmentFormViewProps {
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
  onNavigate: (menu: TeacherMenu) => void;
}

function createInitialItems(): AssessmentItemEntry[] {
  return OBSERVATION_ITEMS.map((def) => ({
    itemNumber: def.itemNumber,
    indicatorId: def.indicatorId,
    isNegative: def.isNegative,
    category: 'BSH',
    score: def.isNegative ? 2 : 3,
    assistanceLevel: 'Petunjuk verbal',
    situation: '',
    activity: '',
    teacherNote: '',
  }));
}

export const AssessmentFormView: React.FC<AssessmentFormViewProps> = ({
  data,
  onRefresh,
  onNavigate,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [childId, setChildId] = useState<string>(data.children[0]?.id || '');
  const [observedDate, setObservedDate] = useState<string>(
    new Date().toISOString().slice(0, 10),
  );
  const [period, setPeriod] = useState<string>(
    data.schoolSettings.defaultPeriod || PERIOD_OPTIONS[2],
  );
  const [items, setItems] = useState<AssessmentItemEntry[]>(createInitialItems);
  const [generalNotes, setGeneralNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const liveSummary = useMemo(() => computeAssessmentSummary(items), [items]);
  const drafts = data.assessments.filter((a) => a.status === 'draft');

  const updateItem = (
    itemNumber: number,
    patch: Partial<AssessmentItemEntry>,
  ) => {
    setItems((prev) =>
      prev.map((it) =>
        it.itemNumber === itemNumber ? { ...it, ...patch } : it,
      ),
    );
  };

  const loadDraftOrAssessment = (a: AssessmentRecord) => {
    setEditingId(a.id);
    setChildId(a.childId);
    setObservedDate(a.observedDate);
    setPeriod(a.period);
    setItems(a.items);
    setGeneralNotes(a.generalNotes);
    setMessage('');
    setError('');
  };

  const resetForm = () => {
    setEditingId(null);
    setChildId(data.children[0]?.id || '');
    setObservedDate(new Date().toISOString().slice(0, 10));
    setPeriod(data.schoolSettings.defaultPeriod || PERIOD_OPTIONS[2]);
    setItems(createInitialItems());
    setGeneralNotes('');
    setError('');
    setMessage('');
  };

  const handleSubmit = async (status: 'draft' | 'completed') => {
    if (!childId) {
      setError('Pilih anak yang akan dinilai terlebih dahulu.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        childId,
        observedDate,
        period,
        status,
        items: liveSummary.normalizedItems,
        generalNotes,
      };
      if (editingId) {
        await apiFetch(`/api/assessments/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/assessments', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      setMessage(
        status === 'completed'
          ? 'Penilaian berhasil diselesaikan dan disimpan permanen ke database.'
          : 'Draft penilaian berhasil disimpan. Anda dapat melanjutkannya kapan saja.',
      );
      if (status === 'completed') {
        setEditingId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan penilaian.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Instructions */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[#0F2744]">
              Instrumen Penilaian Kemandirian Anak (Usia 5–6 Tahun / TK B)
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Terdiri atas 9 indikator dan 18 butir pengamatan dengan tingkat bantuan ZPD. Data lama
              tetap tersimpan ketika Anda membuat penilaian baru.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Buat Penilaian Baru
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('hasil-penilaian')}
              className="px-3.5 py-2 rounded-xl bg-[#E8F2FC] text-[#0F2744] text-xs font-semibold hover:bg-sky-100"
            >
              Lihat Hasil Penilaian
            </button>
          </div>
        </div>

        {/* Category Guide */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {(['BB', 'MB', 'BSH', 'BSB'] as CategoryCode[]).map((code) => {
            const cat = CATEGORY_DETAILS[code];
            return (
              <div key={code} className={`p-3 rounded-xl border text-xs ${cat.badgeBg}`}>
                <div className="font-bold">
                  {cat.code}: {cat.label}
                </div>
                <p className="mt-1 opacity-90 leading-relaxed">{cat.description}</p>
              </div>
            );
          })}
        </div>

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-2">
          <Info className="w-4 h-4 text-[#0F2744] shrink-0 mt-0.5" />
          <span>
            Pedoman Pengolahan Nilai Otomatis: Pernyataan Positif (BB=1, MB=2, BSH=3, BSB=4) dan
            Pernyataan Negatif (BB=4, MB=3, BSH=2, BSB=1). Pembalikan skor hanya untuk pengolahan
            angka; kategori yang ditampilkan tetap mengikuti pilihan guru.
          </span>
        </div>
      </section>

      {/* Existing Drafts Selector */}
      {drafts.length > 0 && (
        <section className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-amber-900 flex items-center gap-2">
            <FileEdit className="w-4 h-4" />
            Draft Penilaian Tersimpan ({drafts.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {drafts.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => loadDraftOrAssessment(d)}
                className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-xs text-amber-950 hover:bg-amber-100/60"
              >
                Lanjutkan: <strong>{d.childName}</strong> ({formatIndonesianDate(d.observedDate)})
              </button>
            ))}
          </div>
        </section>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Child, Date, Period Selection */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Pilih Nama Anak
          </label>
          <select
            value={childId}
            onChange={(e) => setChildId(e.target.value)}
            disabled={Boolean(editingId)}
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
          >
            {data.children.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — Kelas {c.className} {c.isDemo ? '(Demo)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Tanggal Pengamatan
          </label>
          <input
            type="date"
            value={observedDate}
            onChange={(e) => setObservedDate(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Periode Penilaian
          </label>
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* 9 Indicators & 18 Observation Items */}
      <section className="space-y-5">
        {INDICATORS.map((ind) => {
          const pairDefs = OBSERVATION_ITEMS.filter((o) => o.indicatorId === ind.id);
          const indSummary = liveSummary.indicatorScores.find(
            (s) => s.indicatorId === ind.id,
          );
          return (
            <div
              key={ind.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden"
            >
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-sm text-[#0F2744]">
                    Indikator {ind.id}: {ind.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{ind.subIndicator}</p>
                </div>
                <div className="text-xs font-mono font-semibold text-[#0F2744] bg-white px-3 py-1.5 rounded-lg border border-slate-200 tabular-nums shrink-0">
                  Skor Indikator: {indSummary?.score ?? 0} / 8
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {pairDefs.map((def) => {
                  const entry = liveSummary.normalizedItems.find(
                    (i) => i.itemNumber === def.itemNumber,
                  )!;

                  return (
                    <div key={def.itemNumber} className="p-5 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1 flex-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[#0F2744]">
                              Butir {def.itemNumber}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-medium ${
                                def.isNegative ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {def.isNegative ? 'Pernyataan Negatif' : 'Pernyataan Positif'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-600 tabular-nums">
                              Skor Olah: {entry.score}
                            </span>
                          </div>
                          <p className="text-sm font-medium text-slate-900">{def.statement}</p>
                        </div>

                        {/* Category Selection Buttons */}
                        <div className="grid grid-cols-4 gap-1.5 shrink-0">
                          {(['BB', 'MB', 'BSH', 'BSB'] as CategoryCode[]).map((cat) => {
                            const selected = entry.category === cat;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() =>
                                  updateItem(def.itemNumber, { category: cat })
                                }
                                className={`px-3.5 py-2 rounded-xl text-xs font-mono font-bold border transition-colors ${
                                  selected
                                    ? 'bg-[#0F2744] text-white border-[#0F2744]'
                                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}
                              >
                                {cat}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Assistance Level & Observation Notes */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Tingkat Bantuan (ZPD)
                          </label>
                          <select
                            value={entry.assistanceLevel}
                            onChange={(e) =>
                              updateItem(def.itemNumber, {
                                assistanceLevel: e.target.value as AssistanceLevel,
                              })
                            }
                            className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl bg-white"
                          >
                            {ASSISTANCE_LEVELS.map((lvl, idx) => (
                              <option key={lvl} value={lvl}>
                                {idx + 1}. {lvl}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Situasi Pengamatan
                          </label>
                          <input
                            type="text"
                            value={entry.situation}
                            onChange={(e) =>
                              updateItem(def.itemNumber, { situation: e.target.value })
                            }
                            placeholder="Contoh: Saat kedatangan pagi"
                            className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Aktivitas Anak
                          </label>
                          <input
                            type="text"
                            value={entry.activity}
                            onChange={(e) =>
                              updateItem(def.itemNumber, { activity: e.target.value })
                            }
                            placeholder="Contoh: Sentra balok / makan bekal"
                            className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Catatan Guru
                          </label>
                          <input
                            type="text"
                            value={entry.teacherNote}
                            onChange={(e) =>
                              updateItem(def.itemNumber, { teacherNote: e.target.value })
                            }
                            placeholder="Catatan objektif pengamatan..."
                            className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-xl"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </section>

      {/* Live Recap & Submit Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-2">
            <label className="block text-xs font-semibold text-[#0F2744]">
              Catatan Umum & Gambaran Perkembangan Anak
            </label>
            <textarea
              rows={4}
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
              placeholder="Tuliskan ringkasan objektif kemandirian yang sudah terlihat dan aspek yang perlu distimulasi..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div className="lg:col-span-5 p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2.5">
            <div className="text-xs font-bold text-[#0F2744]">
              Ringkasan Pengolahan Nilai Otomatis
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-white border border-slate-200">
                <div className="text-slate-500">Total Skor Pengolahan</div>
                <div className="font-mono font-bold text-base text-[#0F2744] tabular-nums">
                  {liveSummary.totalScore} / {liveSummary.maxScore}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-white border border-slate-200">
                <div className="text-slate-500">Bantuan Dominan</div>
                <div className="font-semibold text-xs text-[#0F2744] mt-0.5">
                  {liveSummary.dominantAssistance}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs font-mono pt-1 tabular-nums">
              <span className="text-rose-700">BB: {liveSummary.categoryCounts.BB}</span>
              <span className="text-amber-700">MB: {liveSummary.categoryCounts.MB}</span>
              <span className="text-sky-700">BSH: {liveSummary.categoryCounts.BSH}</span>
              <span className="text-emerald-700">BSB: {liveSummary.categoryCounts.BSB}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit('draft')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            Simpan sebagai Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSubmit('completed')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B] disabled:opacity-60"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Selesaikan Penilaian'}
          </button>
        </div>
      </section>
    </div>
  );
};
