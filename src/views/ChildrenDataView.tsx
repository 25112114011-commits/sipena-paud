import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  KeyRound,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  IndividualTrajectoryLineChart,
  NineIndicatorsBarChart,
} from '../components/InteractiveCharts.tsx';
import { UserAvatar } from '../components/SipenaLogo.tsx';
import type { AuthUser, ChildRecord } from '../types/sipena.ts';
import {
  apiFetch,
  fileToDataUrl,
  formatIndonesianDate,
  type SipenaWorkspaceData,
} from '../utils/api.ts';

interface ChildrenDataViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  selectedChildId: string | null;
  onSelectChild: (childId: string | null) => void;
  onRefresh: () => Promise<void>;
}

export const ChildrenDataView: React.FC<ChildrenDataViewProps> = ({
  user,
  data,
  selectedChildId,
  onSelectChild,
  onRefresh,
}) => {
  const isTeacher = user.role === 'teacher';
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingChild, setEditingChild] = useState<ChildRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChildRecord | null>(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [linkCodeInput, setLinkCodeInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'Laki-laki' | 'Perempuan'>('Perempuan');
  const [birthPlace, setBirthPlace] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [ageLabel, setAgeLabel] = useState('5 tahun 6 bulan');
  const [groupName, setGroupName] = useState('B');
  const [className, setClassName] = useState('B1');
  const [parentName, setParentName] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  const openCreateModal = () => {
    setEditingChild(null);
    setName('');
    setGender('Perempuan');
    setBirthPlace('Surabaya');
    setBirthDate('2021-01-15');
    setAgeLabel('5 tahun 10 bulan');
    setGroupName('B');
    setClassName(data.schoolSettings.classes[0] || 'B1');
    setParentName('');
    setParentEmail('');
    setParentPhone('');
    setAccessCode('');
    setPhotoUrl('');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (child: ChildRecord) => {
    setEditingChild(child);
    setName(child.name);
    setGender(child.gender);
    setBirthPlace(child.birthPlace);
    setBirthDate(child.birthDate);
    setAgeLabel(child.ageLabel);
    setGroupName(child.groupName);
    setClassName(child.className);
    setParentName(child.parentName);
    setParentEmail(child.parentEmail);
    setParentPhone(child.parentPhone);
    setAccessCode(child.accessCode);
    setPhotoUrl(child.photoUrl);
    setError('');
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setPhotoUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    }
  };

  const handleSaveChild = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = {
        name,
        gender,
        birthPlace,
        birthDate,
        ageLabel,
        groupName,
        className,
        parentName,
        parentEmail,
        parentPhone,
        accessCode: accessCode.trim() || undefined,
        photoUrl,
      };
      if (editingChild) {
        await apiFetch(`/api/children/${editingChild.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/children', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data anak.');
    } finally {
      setSaving(false);
    }
  };

  const handleRegenerateCode = async (childId: string) => {
    await apiFetch(`/api/children/${childId}/regenerate-code`, { method: 'POST' });
    await onRefresh();
  };

  const handleToggleCodeActive = async (child: ChildRecord) => {
    await apiFetch(`/api/children/${child.id}`, {
      method: 'PUT',
      body: JSON.stringify({ accessCodeActive: !child.accessCodeActive }),
    });
    await onRefresh();
  };

  const handleDeleteChild = async () => {
    if (!deleteTarget) return;
    await apiFetch(`/api/children/${deleteTarget.id}`, { method: 'DELETE' });
    if (selectedChildId === deleteTarget.id) onSelectChild(null);
    setDeleteTarget(null);
    await onRefresh();
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  const handleParentLinkChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkCodeInput.trim()) return;
    setError('');
    try {
      await apiFetch('/api/parent/link-child', {
        method: 'POST',
        body: JSON.stringify({ accessCode: linkCodeInput }),
      });
      setLinkCodeInput('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kode akses gagal ditautkan.');
    }
  };

  // For parent view, automatically show their child detail profile if 1 child or selected
  const activeDetailChild =
    (selectedChildId
      ? data.children.find((c) => c.id === selectedChildId)
      : !isTeacher
        ? data.children[0]
        : undefined) || undefined;

  if (activeDetailChild) {
    const childAssessments = data.assessments.filter(
      (a) => a.childId === activeDetailChild.id,
    );
    const completedAssessments = childAssessments.filter(
      (a) => a.status === 'completed',
    );
    const childNotes = data.anecdotes.filter(
      (n) => n.childId === activeDetailChild.id,
    );
    const childPhotos = data.photos.filter(
      (p) => p.childId === activeDetailChild.id,
    );
    const childReports = data.reports.filter(
      (r) => r.childId === activeDetailChild.id,
    );
    const childRecs = data.recommendations.filter(
      (r) => r.childId === activeDetailChild.id,
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {isTeacher ? (
            <button
              type="button"
              onClick={() => onSelectChild(null)}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0F2744] hover:bg-slate-50"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Daftar Anak
            </button>
          ) : (
            <div />
          )}

          {isTeacher && (
            <button
              type="button"
              onClick={() => openEditModal(activeDetailChild)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
            >
              <Edit3 className="w-4 h-4" />
              Edit Data Anak
            </button>
          )}
        </div>

        {/* 1. Identitas Anak */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <UserAvatar
                name={activeDetailChild.name}
                src={activeDetailChild.photoUrl}
                size="xl"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>Kelompok {activeDetailChild.groupName}</span>
                  <span aria-hidden="true">·</span>
                  <span>Kelas {activeDetailChild.className}</span>
                  {activeDetailChild.isDemo && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-amber-700">
                        Data Demonstrasi (Ilustrasi)
                      </span>
                    </>
                  )}
                </div>
                <h2 className="font-display text-2xl font-bold text-[#0F2744] mt-1">
                  {activeDetailChild.name}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 text-xs text-slate-600 mt-2">
                  <div>Jenis Kelamin: {activeDetailChild.gender}</div>
                  <div>Usia: {activeDetailChild.ageLabel}</div>
                  <div>
                    TTL: {activeDetailChild.birthPlace || '-'},{' '}
                    {formatIndonesianDate(activeDetailChild.birthDate)}
                  </div>
                  <div>Orang Tua: {activeDetailChild.parentName}</div>
                  <div>Email Ortu: {activeDetailChild.parentEmail || '-'}</div>
                  <div>Telp Ortu: {activeDetailChild.parentPhone || '-'}</div>
                </div>
              </div>
            </div>

            {isTeacher && (
              <div className="p-4 rounded-xl bg-[#E8F2FC] border border-sky-200 space-y-2 min-w-[230px]">
                <div className="text-xs font-medium text-[#0F2744]">
                  Kode Akses Orang Tua
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-base text-[#0F2744]">
                    {activeDetailChild.accessCode}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(activeDetailChild.accessCode)}
                    className="p-1.5 rounded-lg bg-white border border-sky-200 text-[#0F2744] hover:bg-sky-50"
                    title="Salin kode akses"
                  >
                    {copiedCode === activeDetailChild.accessCode ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleRegenerateCode(activeDetailChild.id)}
                    className="text-[11px] font-semibold text-[#0F2744] hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Perbarui Kode
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => handleToggleCodeActive(activeDetailChild)}
                    className="text-[11px] font-semibold text-amber-700 hover:underline"
                  >
                    {activeDetailChild.accessCodeActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 2 & 3. Grafik Perkembangan & Riwayat Penilaian */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-6">
            <NineIndicatorsBarChart
              assessments={completedAssessments.slice(0, 1)}
              title={`Skor 9 Indikator Terkini — ${activeDetailChild.name}`}
            />
            <IndividualTrajectoryLineChart
              assessments={completedAssessments}
              childName={activeDetailChild.name}
            />
          </div>

          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="font-display font-bold text-sm text-[#0F2744]">
              Riwayat Penilaian ({childAssessments.length})
            </h3>
            {childAssessments.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada penilaian tercatat.</p>
            ) : (
              <div className="space-y-3">
                {childAssessments.map((a) => (
                  <div
                    key={a.id}
                    className="p-3.5 rounded-xl border border-slate-200 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-[#0F2744]">
                      <span>{a.period}</span>
                      <span className="font-mono tabular-nums">
                        {a.totalScore}/{a.maxScore}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {formatIndonesianDate(a.observedDate)} · Penilai: {a.teacherName} · Bantuan
                      Dominan: {a.dominantAssistance}
                    </div>
                    <div className="text-[11px] font-mono text-slate-700">
                      BB:{a.categoryCounts.BB} · MB:{a.categoryCounts.MB} · BSH:
                      {a.categoryCounts.BSH} · BSB:{a.categoryCounts.BSB}
                    </div>
                    <p className="text-xs text-slate-600">{a.generalNotes}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4 & 5. Catatan Anekdot & Rekomendasi Stimulasi */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="font-display font-bold text-sm text-[#0F2744]">
              Catatan Anekdot ({childNotes.length})
            </h3>
            {childNotes.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada catatan anekdot.</p>
            ) : (
              <div className="space-y-3">
                {childNotes.map((n) => (
                  <div key={n.id} className="p-3.5 rounded-xl border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#0F2744]">
                      <span>{n.activity}</span>
                      <span className="font-mono text-[11px] text-slate-500">{n.dateTime}</span>
                    </div>
                    <p className="text-xs text-slate-700">{n.observedBehavior}</p>
                    <div className="text-[11px] text-slate-500">
                      Pencatat: {n.teacherName} · Bantuan: {n.assistanceLevel}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="font-display font-bold text-sm text-[#0F2744]">
              Rekomendasi Stimulasi & Laporan ({childRecs.length} stimulasi · {childReports.length}{' '}
              laporan)
            </h3>
            {childRecs.map((rec) => (
              <div key={rec.id} className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200">
                <div className="text-xs font-semibold text-emerald-900">{rec.activityTitle}</div>
                <div className="text-[11px] text-emerald-800 mt-0.5">{rec.note}</div>
              </div>
            ))}
            {childReports.map((rep) => (
              <div key={rep.id} className="p-3 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-[#0F2744]">
                  <span>Laporan: {rep.period}</span>
                  <span className="text-[11px] text-slate-500">{rep.status}</span>
                </div>
                <p className="text-xs text-slate-600 line-clamp-2">{rep.strengths}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Dokumentasi Foto */}
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <h3 className="font-display font-bold text-sm text-[#0F2744]">
            Dokumentasi Foto Kegiatan ({childPhotos.length})
          </h3>
          {childPhotos.length === 0 ? (
            <p className="text-xs text-slate-500">
              {!isTeacher && (activeDetailChild.photoRestricted || !activeDetailChild.photoConsent)
                ? 'Dokumentasi foto dibatasi sesuai pengaturan privasi orang tua.'
                : 'Belum ada dokumentasi foto untuk anak ini.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {childPhotos.map((p) => (
                <div
                  key={p.id}
                  className="rounded-xl border border-slate-200 overflow-hidden bg-white"
                >
                  <img
                    src={p.imageUrl}
                    alt={p.activityName}
                    referrerPolicy="no-referrer"
                    className="w-full h-44 object-cover"
                  />
                  <div className="p-3 space-y-1">
                    <div className="text-xs font-semibold text-[#0F2744]">{p.activityName}</div>
                    <div className="text-[11px] text-slate-500">
                      {formatIndonesianDate(p.date)} · {p.indicatorName}
                    </div>
                    <p className="text-xs text-slate-600">{p.caption}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  // Filter table for Teachers
  const filtered = data.children.filter((c) => {
    const matchesSearch =
      !search.trim() ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.parentName.toLowerCase().includes(search.toLowerCase()) ||
      c.accessCode.toLowerCase().includes(search.toLowerCase());
    const matchesClass = classFilter === 'ALL' || c.className === classFilter;
    return matchesSearch && matchesClass;
  });

  const classes = Array.from(
    new Set([...data.schoolSettings.classes, ...data.children.map((c) => c.className)]),
  );

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#0F2744]">
            {isTeacher ? 'Pengelolaan Data Anak' : 'Profil Anak Terhubung'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isTeacher
              ? 'Klik nama anak untuk membuka profil lengkap, riwayat penilaian, grafik, anekdot, dan kode akses.'
              : 'Anda hanya dapat mengakses data anak yang terhubung dengan kode akses Anda.'}
          </p>
        </div>

        {isTeacher ? (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Tambah Anak
          </button>
        ) : (
          <form onSubmit={handleParentLinkChild} className="flex items-center gap-2">
            <input
              type="text"
              value={linkCodeInput}
              onChange={(e) => setLinkCodeInput(e.target.value.toUpperCase())}
              placeholder="Tambah Kode Akses"
              className="px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              className="px-3 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold whitespace-nowrap"
            >
              Tautkan
            </button>
          </form>
        )}
      </div>

      {/* Search and Filters */}
      {isTeacher && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama anak, nama orang tua, atau kode akses..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-500">Filter Kelas:</span>
            <button
              type="button"
              onClick={() => setClassFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                classFilter === 'ALL'
                  ? 'bg-[#0F2744] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Semua
            </button>
            {classes.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setClassFilter(cls)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                  classFilter === cls
                    ? 'bg-[#0F2744] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Kelas {cls}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Professional Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Anak</th>
                <th className="py-3 px-3">L/P · Usia</th>
                <th className="py-3 px-3">TTL</th>
                <th className="py-3 px-3">Kelompok / Kelas</th>
                <th className="py-3 px-3">Orang Tua & Kontak</th>
                <th className="py-3 px-3">Kode Akses</th>
                <th className="py-3 px-3">Status Penilaian</th>
                {isTeacher && <th className="py-3 px-4 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    Tidak ada data anak yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => onSelectChild(c.id)}
                        className="flex items-center gap-3 text-left group"
                      >
                        <UserAvatar name={c.name} src={c.photoUrl} size="md" />
                        <div>
                          <div className="font-semibold text-[#0F2744] group-hover:underline">
                            {c.name}
                          </div>
                          {c.isDemo && (
                            <div className="text-[11px] text-amber-700 font-medium">
                              Data Demonstrasi
                            </div>
                          )}
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      <div>{c.gender}</div>
                      <div className="text-[11px] text-slate-500">{c.ageLabel}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                      <div>{c.birthPlace || '-'}</div>
                      <div className="text-[11px] text-slate-500">
                        {formatIndonesianDate(c.birthDate)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-700 whitespace-nowrap">
                      Kel. {c.groupName} · {c.className}
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      <div className="font-medium">{c.parentName}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.parentEmail || '-'} · {c.parentPhone || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`font-mono font-semibold ${
                            c.accessCodeActive ? 'text-[#0F2744]' : 'text-slate-400 line-through'
                          }`}
                        >
                          {c.accessCode}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(c.accessCode)}
                          className="p-1 text-slate-400 hover:text-[#0F2744]"
                          title="Salin kode"
                        >
                          {copiedCode === c.accessCode ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {c.accessCodeActive ? 'Aktif' : 'Nonaktif'}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          c.assessmentStatus === 'Sudah Dinilai'
                            ? 'text-emerald-700'
                            : c.assessmentStatus === 'Draft'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {c.assessmentStatus || 'Belum Dinilai'}
                      </span>
                      {c.latestAssessmentDate && (
                        <div className="text-[11px] text-slate-500">
                          {formatIndonesianDate(c.latestAssessmentDate)}
                        </div>
                      )}
                    </td>
                    {isTeacher && (
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleRegenerateCode(c.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F2744] hover:bg-slate-100"
                            title="Perbarui kode akses"
                          >
                            <KeyRound className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-[#0F2744] hover:bg-slate-100"
                            title="Edit data anak"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                            title="Hapus data anak"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Child Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#0F2744]">
                {editingChild ? `Edit Data: ${editingChild.name}` : 'Tambah Data Anak Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSaveChild} className="space-y-4">
              {/* Photo upload */}
              <div className="flex items-center gap-4">
                <UserAvatar name={name || 'Anak'} src={photoUrl} size="lg" />
                <div>
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>Unggah Foto Anak</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <p className="text-[11px] text-slate-500 mt-1">JPG, PNG, atau WEBP maks. 4 MB.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap Anak
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={gender}
                    onChange={(e) =>
                      setGender(e.target.value as 'Laki-laki' | 'Perempuan')
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Perempuan">Perempuan</option>
                    <option value="Laki-laki">Laki-laki</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    value={birthPlace}
                    onChange={(e) => setBirthPlace(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Usia</label>
                  <input
                    type="text"
                    value={ageLabel}
                    onChange={(e) => setAgeLabel(e.target.value)}
                    placeholder="Contoh: 5 tahun 8 bulan"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kelompok
                    </label>
                    <input
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Kelas</label>
                    <input
                      type="text"
                      value={className}
                      onChange={(e) => setClassName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Orang Tua
                  </label>
                  <input
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email Orang Tua
                  </label>
                  <input
                    type="email"
                    value={parentEmail}
                    onChange={(e) => setParentEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor Telepon Orang Tua
                  </label>
                  <input
                    type="text"
                    value={parentPhone}
                    onChange={(e) => setParentPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Akses Orang Tua (Opsional: otomatis jika kosong)
                  </label>
                  <input
                    type="text"
                    value={accessCode}
                    onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                    placeholder="Contoh: SIP-NAMA03"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B] disabled:opacity-60"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data Anak'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-[#0F2744]">
              Konfirmasi Penghapusan Data Anak
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Apakah Anda yakin ingin menghapus data <strong>{deleteTarget.name}</strong>? Seluruh
              riwayat penilaian, catatan anekdot, foto, dan laporan terkait akan ikut terhapus
              secara permanen.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteChild}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                Ya, Hapus Permanen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
