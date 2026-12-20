import React, { useState } from 'react';
import { NotebookPen, Plus, Search, Trash2, X } from 'lucide-react';
import { ASSISTANCE_LEVELS } from '../data/instrument.ts';
import type { AssistanceLevel, AuthUser } from '../types/sipena.ts';
import { apiFetch, type SipenaWorkspaceData } from '../utils/api.ts';

interface AnecdotalNotesViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
}

export const AnecdotalNotesView: React.FC<AnecdotalNotesViewProps> = ({
  user,
  data,
  onRefresh,
}) => {
  const isTeacher = user.role === 'teacher';
  const [search, setSearch] = useState('');
  const [childFilter, setChildFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [childId, setChildId] = useState(data.children[0]?.id || '');
  const [dateTime, setDateTime] = useState(
    new Date().toISOString().slice(0, 16).replace('T', ' '),
  );
  const [activity, setActivity] = useState('');
  const [situation, setSituation] = useState('');
  const [observedBehavior, setObservedBehavior] = useState('');
  const [assistanceLevel, setAssistanceLevel] =
    useState<AssistanceLevel>('Petunjuk verbal');
  const [interpretation, setInterpretation] = useState('');
  const [followUp, setFollowUp] = useState('');

  const filtered = data.anecdotes.filter((n) => {
    const matchChild = childFilter === 'ALL' || n.childId === childFilter;
    const matchSearch =
      !search.trim() ||
      (n.childName || '').toLowerCase().includes(search.toLowerCase()) ||
      n.activity.toLowerCase().includes(search.toLowerCase()) ||
      n.observedBehavior.toLowerCase().includes(search.toLowerCase());
    return matchChild && matchSearch;
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/anecdotal-notes', {
        method: 'POST',
        body: JSON.stringify({
          childId,
          dateTime,
          activity,
          situation,
          observedBehavior,
          assistanceLevel,
          interpretation,
          followUp,
        }),
      });
      await onRefresh();
      setModalOpen(false);
      setActivity('');
      setSituation('');
      setObservedBehavior('');
      setInterpretation('');
      setFollowUp('');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/anecdotal-notes/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#0F2744]">
            Catatan Anekdot Kemandirian Anak
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Dokumentasi kejadian nyata menggunakan bahasa objektif tanpa pelabelan negatif,
            terhubung dengan profil anak dan orang tua.
          </p>
        </div>

        {isTeacher && (
          <button
            type="button"
            onClick={() => {
              setChildId(data.children[0]?.id || '');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Catatan Anekdot
          </button>
        )}
      </section>

      {/* Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kegiatan, nama anak, atau perilaku terlihat..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
          />
        </div>
        {isTeacher && (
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
        )}
      </section>

      {/* Notes List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          Belum ada catatan anekdot yang tersedia.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.map((n) => (
            <article
              key={n.id}
              className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">
                    {n.childName} · <span className="font-mono">{n.dateTime}</span>
                    {n.isDemo ? ' · Data Demonstrasi' : ''}
                  </div>
                  <h3 className="font-display font-bold text-base text-[#0F2744] mt-0.5 flex items-center gap-2">
                    <NotebookPen className="w-4 h-4 text-emerald-700 shrink-0" />
                    <span>{n.activity}</span>
                  </h3>
                </div>
                {isTeacher && (
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                    title="Hapus catatan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="space-y-2 text-xs text-slate-700">
                <div>
                  <span className="font-semibold text-[#0F2744]">Situasi Pengamatan: </span>
                  {n.situation || '-'}
                </div>
                <div>
                  <span className="font-semibold text-[#0F2744]">Perilaku yang Terlihat: </span>
                  {n.observedBehavior}
                </div>
                <div>
                  <span className="font-semibold text-[#0F2744]">Tingkat Bantuan: </span>
                  {n.assistanceLevel}
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="font-semibold text-[#0F2744] mb-0.5">
                    Interpretasi Perkembangan
                  </div>
                  <p className="text-slate-600">{n.interpretation || '-'}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <div className="font-semibold text-emerald-900 mb-0.5">Tindak Lanjut</div>
                  <p className="text-emerald-900/90">{n.followUp || '-'}</p>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
                Guru Pencatat: <strong>{n.teacherName}</strong>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F2744]">
                Formulir Catatan Anekdot Objektif
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Anak
                  </label>
                  <select
                    value={childId}
                    onChange={(e) => setChildId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    {data.children.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal dan Waktu
                  </label>
                  <input
                    type="text"
                    required
                    value={dateTime}
                    onChange={(e) => setDateTime(e.target.value)}
                    placeholder="2026-12-07 09:30"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kegiatan
                  </label>
                  <input
                    type="text"
                    required
                    value={activity}
                    onChange={(e) => setActivity(e.target.value)}
                    placeholder="Contoh: Merapikan alat makan setelah snack"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tingkat Bantuan
                  </label>
                  <select
                    value={assistanceLevel}
                    onChange={(e) =>
                      setAssistanceLevel(e.target.value as AssistanceLevel)
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    {ASSISTANCE_LEVELS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Situasi Pengamatan
                </label>
                <input
                  type="text"
                  required
                  value={situation}
                  onChange={(e) => setSituation(e.target.value)}
                  placeholder="Lokasi, kondisi, dan konteks saat peristiwa terjadi"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Perilaku yang Terlihat (Gunakan bahasa deskriptif objektif)
                </label>
                <textarea
                  rows={3}
                  required
                  value={observedBehavior}
                  onChange={(e) => setObservedBehavior(e.target.value)}
                  placeholder="Catat apa yang benar-benar dilakukan dan diucapkan anak tanpa label negatif..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Interpretasi Perkembangan
                  </label>
                  <textarea
                    rows={2}
                    value={interpretation}
                    onChange={(e) => setInterpretation(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tindak Lanjut
                  </label>
                  <textarea
                    rows={2}
                    value={followUp}
                    onChange={(e) => setFollowUp(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
