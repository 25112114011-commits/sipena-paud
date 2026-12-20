import React, { useState } from 'react';
import { Camera, Lock, Plus, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import { INDICATORS } from '../data/instrument.ts';
import type { AuthUser } from '../types/sipena.ts';
import {
  apiFetch,
  fileToDataUrl,
  formatIndonesianDate,
  type SipenaWorkspaceData,
} from '../utils/api.ts';

interface PhotoDocsViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
}

export const PhotoDocsView: React.FC<PhotoDocsViewProps> = ({
  user,
  data,
  onRefresh,
}) => {
  const isTeacher = user.role === 'teacher';
  const [childFilter, setChildFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Upload form state
  const [childId, setChildId] = useState(data.children[0]?.id || '');
  const [activityName, setActivityName] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [indicatorId, setIndicatorId] = useState<number>(1);
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState('');

  const filteredPhotos = data.photos.filter(
    (p) => childFilter === 'ALL' || p.childId === childFilter,
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setImageUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    }
  };

  const handleCreatePhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl) {
      setError('Silakan pilih berkas foto terlebih dahulu.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await apiFetch('/api/photos', {
        method: 'POST',
        body: JSON.stringify({
          childId,
          activityName,
          date,
          indicatorId,
          caption,
          imageUrl,
        }),
      });
      await onRefresh();
      setModalOpen(false);
      setActivityName('');
      setCaption('');
      setImageUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan dokumentasi.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleConsent = async (
    targetChildId: string,
    patch: { photoConsent?: boolean; photoRestricted?: boolean },
  ) => {
    await apiFetch(`/api/children/${targetChildId}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    await onRefresh();
  };

  const handleDeletePhoto = async (id: string) => {
    await apiFetch(`/api/photos/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#0F2744]">
            Dokumentasi Foto Kegiatan Anak
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Galeri kegiatan kemandirian anak. Gambar pada data demonstrasi merupakan ilustrasi
            edukatif, bukan dokumentasi nyata anak.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isTeacher && (
            <>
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
              <button
                type="button"
                onClick={() => {
                  setChildId(data.children[0]?.id || '');
                  setError('');
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
              >
                <Plus className="w-4 h-4" />
                Unggah Dokumentasi Foto
              </button>
            </>
          )}
        </div>
      </section>

      {/* Parent Photo Consent & Access Restriction Panel */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-display font-bold text-[#0F2744]">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          <span>Pengaturan Persetujuan Orang Tua & Pembatasan Akses Foto</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.children.map((c) => (
            <div
              key={c.id}
              className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-semibold text-[#0F2744]">{c.name}</div>
                <div className="text-[11px] text-slate-500">
                  Persetujuan dokumentasi: {c.photoConsent ? 'Disetujui' : 'Tidak Disetujui'} ·
                  Pembatasan akses: {c.photoRestricted ? 'Dibatasi (Privat)' : 'Terbuka untuk Orang Tua'}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    handleToggleConsent(c.id, { photoConsent: !c.photoConsent })
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
                    c.photoConsent
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {c.photoConsent ? 'Izin Aktif' : 'Izin Nonaktif'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleToggleConsent(c.id, { photoRestricted: !c.photoRestricted })
                  }
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 ${
                    c.photoRestricted
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <Lock className="w-3 h-3" />
                  {c.photoRestricted ? 'Akses Dibatasi' : 'Batasi Akses'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Photo Gallery */}
      {filteredPhotos.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500 space-y-2">
          <Camera className="w-8 h-8 text-slate-300 mx-auto" />
          <p>
            Belum ada foto yang dapat ditampilkan (atau akses foto sedang dibatasi melalui
            pengaturan privasi).
          </p>
        </div>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPhotos.map((p) => (
            <article
              key={p.id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="relative bg-slate-100">
                  <img
                    src={p.imageUrl}
                    alt={p.activityName}
                    referrerPolicy="no-referrer"
                    className="w-full h-52 object-cover"
                  />
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span>
                      {p.childName} · {formatIndonesianDate(p.date)}
                    </span>
                    {p.isDemo && (
                      <span className="font-semibold text-amber-700">Ilustrasi Demo</span>
                    )}
                  </div>
                  <h3 className="font-display font-bold text-sm text-[#0F2744]">
                    {p.activityName}
                  </h3>
                  <div className="text-[11px] font-medium text-sky-800">
                    Indikator {p.indicatorId}: {p.indicatorName}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{p.caption}</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span>Pengunggah: {p.teacherName}</span>
                {isTeacher && (
                  <button
                    type="button"
                    onClick={() => handleDeletePhoto(p.id)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                    title="Hapus foto"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Upload Photo Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F2744]">
                Unggah Dokumentasi Foto Kegiatan
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleCreatePhoto} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Foto Anak
                </label>
                <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-xl p-4 cursor-pointer hover:bg-slate-50">
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt="Pratinjau"
                      className="h-36 object-contain rounded-lg"
                    />
                  ) : (
                    <div className="text-center space-y-1">
                      <Upload className="w-6 h-6 text-slate-400 mx-auto" />
                      <div className="text-xs text-slate-600">
                        Klik untuk memilih foto (JPG/PNG/WEBP maks. 4 MB)
                      </div>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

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
                        {c.name} {!c.photoConsent ? '(Izin Nonaktif)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Kegiatan
                </label>
                <input
                  type="text"
                  required
                  value={activityName}
                  onChange={(e) => setActivityName(e.target.value)}
                  placeholder="Contoh: Merapikan Peralatan Menggambar"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Indikator yang Diamati
                </label>
                <select
                  value={indicatorId}
                  onChange={(e) => setIndicatorId(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  {INDICATORS.map((ind) => (
                    <option key={ind.id} value={ind.id}>
                      {ind.id}. {ind.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan Kegiatan
                </label>
                <textarea
                  rows={2}
                  required
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder="Deskripsi singkat kegiatan yang tampak pada foto..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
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
                  {saving ? 'Mengunggah...' : 'Simpan Dokumentasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
