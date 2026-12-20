import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  History,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Upload,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { UserAvatar } from '../components/SipenaLogo.tsx';
import type { AuthUser } from '../types/sipena.ts';
import {
  apiFetch,
  fileToDataUrl,
  formatIndonesianDateTime,
  type SipenaWorkspaceData,
} from '../utils/api.ts';

interface SettingsViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
  onUserUpdated: (user: AuthUser) => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  data,
  onRefresh,
  onUserUpdated,
  onLogout,
}) => {
  const isTeacher = user.role === 'teacher';
  const [tab, setTab] = useState<
    'profile' | 'teachers' | 'school' | 'access_codes' | 'audit'
  >('profile');

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  // Profile states
  const [profName, setProfName] = useState(user.name);
  const [profTitle, setProfTitle] = useState(user.title);
  const [profPhone, setProfPhone] = useState(user.phone || '');
  const [profAvatar, setProfAvatar] = useState(user.avatarUrl);

  // Password states
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');

  // School & Classes states
  const [schoolName, setSchoolName] = useState(data.schoolSettings.schoolName);
  const [npsn, setNpsn] = useState(data.schoolSettings.npsn);
  const [address, setAddress] = useState(data.schoolSettings.address);
  const [headmaster, setHeadmaster] = useState(data.schoolSettings.headmaster);
  const [academicYear, setAcademicYear] = useState(
    data.schoolSettings.academicYear,
  );
  const [classesInput, setClassesInput] = useState(
    data.schoolSettings.classes.join(', '),
  );
  const [privacyNotice, setPrivacyNotice] = useState(
    data.schoolSettings.privacyNotice,
  );
  const [notifyAssessment, setNotifyAssessment] = useState(
    data.schoolSettings.notifyAssessment,
  );
  const [notifyFeedback, setNotifyFeedback] = useState(
    data.schoolSettings.notifyFeedback,
  );

  // Teacher management states
  const [teacherSearch, setTeacherSearch] = useState('');
  const [teacherModal, setTeacherModal] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<AuthUser | null>(null);
  const [tName, setTName] = useState('');
  const [tEmail, setTEmail] = useState('');
  const [tTitle, setTTitle] = useState('Guru Kelompok B');
  const [tPhone, setTPhone] = useState('');
  const [tPassword, setTPassword] = useState('');

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await apiFetch<{ url: string }>('/api/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      setProfAvatar(res.url);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengunggah foto.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ user: AuthUser }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: profName,
          title: profTitle,
          phone: profPhone,
          avatarUrl: profAvatar,
        }),
      });
      onUserUpdated(res.user);
      await onRefresh();
      setMsg('Profil akun berhasil diperbarui.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal memperbarui profil.');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/password', {
        method: 'PUT',
        body: JSON.stringify({
          currentPassword: currPass,
          newPassword: newPass,
        }),
      });
      setCurrPass('');
      setNewPass('');
      setMsg(res.message);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengubah password.');
    }
  };

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const classes = classesInput
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      await apiFetch('/api/settings', {
        method: 'PUT',
        body: JSON.stringify({
          schoolName,
          npsn,
          address,
          headmaster,
          academicYear,
          classes,
          privacyNotice,
          notifyAssessment,
          notifyFeedback,
        }),
      });
      await onRefresh();
      setMsg('Pengaturan sekolah, kelas, privasi, dan notifikasi berhasil disimpan.');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyimpan pengaturan.');
    }
  };

  const openAddTeacher = () => {
    setEditingTeacher(null);
    setTName('');
    setTEmail('');
    setTTitle('Guru Kelompok B');
    setTPhone('');
    setTPassword('');
    setErr('');
    setTeacherModal(true);
  };

  const openEditTeacher = (t: AuthUser) => {
    setEditingTeacher(t);
    setTName(t.name);
    setTEmail(t.email);
    setTTitle(t.title || 'Guru Kelompok B');
    setTPhone(t.phone || '');
    setTPassword('');
    setErr('');
    setTeacherModal(true);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    try {
      if (editingTeacher) {
        await apiFetch(`/api/teachers/${editingTeacher.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: tName,
            email: tEmail,
            title: tTitle,
            phone: tPhone,
            newPassword: tPassword.trim() || undefined,
          }),
        });
        setMsg(`Data guru ${tName} berhasil diperbarui.`);
      } else {
        await apiFetch('/api/teachers', {
          method: 'POST',
          body: JSON.stringify({
            name: tName,
            email: tEmail,
            title: tTitle,
            phone: tPhone,
            password: tPassword,
          }),
        });
        setMsg(`Akun guru baru ${tName} (${tEmail}) berhasil dibuat dan siap digunakan login.`);
      }
      await onRefresh();
      setTeacherModal(false);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal menyimpan akun guru.');
    }
  };

  const handleToggleTeacherActive = async (t: AuthUser) => {
    setErr('');
    setMsg('');
    try {
      await apiFetch(`/api/teachers/${t.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !t.isActive }),
      });
      await onRefresh();
      setMsg(
        `Akun ${t.name} berhasil ${!t.isActive ? 'diaktifkan kembali' : 'dinonaktifkan'}.`,
      );
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal mengubah status akun.');
    }
  };

  const filteredTeachers = data.teachers.filter((t) => {
    if (!teacherSearch.trim()) return true;
    const q = teacherSearch.toLowerCase();
    return (
      t.name.toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-[#0F2744]">
              Pengaturan Sistem & Manajemen Akun
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Kelola profil pribadi, kata sandi, identitas sekolah, akun guru, dan kode akses orang
              tua.
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-rose-200 text-rose-700 text-xs font-semibold hover:bg-rose-50 self-start sm:self-auto"
          >
            <LogOut className="w-4 h-4" />
            Keluar dari Akun
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
              tab === 'profile'
                ? 'bg-[#0F2744] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Profil & Password
          </button>

          {isTeacher && (
            <>
              <button
                type="button"
                onClick={() => setTab('teachers')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                  tab === 'teachers'
                    ? 'bg-[#0F2744] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Manajemen Guru ({data.teachers.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('school')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                  tab === 'school'
                    ? 'bg-[#0F2744] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Sekolah, Kelas & Privasi
              </button>
              <button
                type="button"
                onClick={() => setTab('access_codes')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                  tab === 'access_codes'
                    ? 'bg-[#0F2744] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Kode Akses Orang Tua
              </button>
              <button
                type="button"
                onClick={() => setTab('audit')}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                  tab === 'audit'
                    ? 'bg-[#0F2744] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Riwayat Perubahan
              </button>
            </>
          )}
        </div>
      </section>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {err}
        </div>
      )}

      {/* TAB 1: Profile & Password */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <h2 className="font-display font-bold text-sm text-[#0F2744]">
              Profil Pengguna
            </h2>

            <div className="flex items-center gap-4">
              <UserAvatar name={profName} src={profAvatar} size="lg" />
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="w-4 h-4" />
                Ubah Foto Profil
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap
              </label>
              <input
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Akun
              </label>
              <input
                type="email"
                disabled
                value={user.email}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 text-slate-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jabatan / Peran
                </label>
                <input
                  type="text"
                  value={profTitle}
                  onChange={(e) => setProfTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Telepon
                </label>
                <input
                  type="text"
                  value={profPhone}
                  onChange={(e) => setProfPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
            >
              Simpan Perubahan Profil
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 self-start"
          >
            <h2 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#0F2744]" />
              Pengaturan Kata Sandi
            </h2>
            <p className="text-xs text-slate-500">
              Kata sandi disimpan menggunakan hashing kriptografis yang aman dan tidak pernah
              disimpan dalam teks biasa.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kata Sandi Saat Ini
              </label>
              <input
                type="password"
                required
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kata Sandi Baru (Min. 6 Karakter)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C]"
            >
              Perbarui Kata Sandi
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: Teacher Management */}
      {tab === 'teachers' && isTeacher && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base text-[#0F2744] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0F2744]" />
                Manajemen Akun Guru
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Setiap email guru bersifat unik. Akun yang dinonaktifkan tidak dapat digunakan untuk
                masuk ke sistem.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddTeacher}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B] whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              + Tambah Guru
            </button>
          </div>

          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={teacherSearch}
              onChange={(e) => setTeacherSearch(e.target.value)}
              placeholder="Cari nama atau email guru..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-xl"
            />
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-3">Email</th>
                  <th className="py-3 px-3">Jabatan</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTeachers.map((t) => (
                  <tr key={t.id}>
                    <td className="py-3 px-4 font-semibold text-[#0F2744]">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar name={t.name} src={t.avatarUrl} size="sm" />
                        <span>{t.name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700">{t.email}</td>
                    <td className="py-3 px-3 text-slate-600">{t.title}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`font-semibold ${
                          t.isActive ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {t.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditTeacher(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit / Ubah Password
                        </button>
                        {t.id !== user.id && (
                          <button
                            type="button"
                            onClick={() => handleToggleTeacherActive(t)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border ${
                              t.isActive
                                ? 'border-amber-200 text-amber-800 hover:bg-amber-50'
                                : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'
                            }`}
                          >
                            {t.isActive ? (
                              <>
                                <UserMinus className="w-3.5 h-3.5" />
                                Nonaktifkan
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                Aktifkan Kembali
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: School, Classes, Privacy & Notifications */}
      {tab === 'school' && isTeacher && (
        <form
          onSubmit={handleSaveSchool}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
        >
          <h2 className="font-display font-bold text-base text-[#0F2744] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#0F2744]" />
            Identitas Sekolah, Data Kelas, Privasi & Notifikasi
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Sekolah / Lembaga PAUD
              </label>
              <input
                type="text"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NPSN</label>
              <input
                type="text"
                value={npsn}
                onChange={(e) => setNpsn(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kepala Sekolah
              </label>
              <input
                type="text"
                value={headmaster}
                onChange={(e) => setHeadmaster(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tahun Ajaran
              </label>
              <input
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Sekolah
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Daftar Kelas Kelompok B (pisahkan dengan koma)
              </label>
              <input
                type="text"
                value={classesInput}
                onChange={(e) => setClassesInput(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kebijakan Privasi Data Anak
              </label>
              <textarea
                rows={2}
                value={privacyNotice}
                onChange={(e) => setPrivacyNotice(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2 border-t border-slate-100 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyAssessment}
                onChange={(e) => setNotifyAssessment(e.target.checked)}
              />
              <span>Aktifkan notifikasi penilaian baru</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notifyFeedback}
                onChange={(e) => setNotifyFeedback(e.target.checked)}
              />
              <span>Aktifkan notifikasi saran & feedback orang tua</span>
            </label>
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
          >
            Simpan Pengaturan Sekolah
          </button>
        </form>
      )}

      {/* TAB 4: Parent Access Code Management */}
      {tab === 'access_codes' && isTeacher && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="font-display font-bold text-base text-[#0F2744] flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#0F2744]" />
              Pengaturan Kode Akses Orang Tua
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Setiap anak memiliki kode akses unik. Orang tua hanya dapat melihat data anak yang
              terhubung dengan kode tersebut.
            </p>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {data.children.map((c) => (
              <div
                key={c.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-[#0F2744]">
                    {c.name} (Kelas {c.className})
                  </div>
                  <div className="text-xs text-slate-500">
                    Orang Tua: {c.parentName} · Status Kode:{' '}
                    <strong>{c.accessCodeActive ? 'Aktif' : 'Nonaktif'}</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-3 py-1.5 rounded-lg bg-[#E8F2FC] text-[#0F2744] font-mono font-bold text-xs">
                    {c.accessCode}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/children/${c.id}/regenerate-code`, {
                        method: 'POST',
                      });
                      await onRefresh();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Perbarui Kode
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/children/${c.id}`, {
                        method: 'PUT',
                        body: JSON.stringify({
                          accessCodeActive: !c.accessCodeActive,
                        }),
                      });
                      await onRefresh();
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      c.accessCodeActive
                        ? 'border-amber-200 text-amber-800 hover:bg-amber-50'
                        : 'border-emerald-200 text-emerald-800 hover:bg-emerald-50'
                    }`}
                  >
                    {c.accessCodeActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TAB 5: Audit Logs */}
      {tab === 'audit' && isTeacher && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-[#0F2744]">
            <History className="w-4 h-4 text-[#0F2744]" />
            <span>Riwayat Perubahan Data Sistem</span>
          </div>
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
            {data.auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#0F2744]">{log.userName}</span>{' '}
                  <span className="text-slate-500 font-mono">[{log.action}]</span> —{' '}
                  <span className="text-slate-700">{log.summary}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  {formatIndonesianDateTime(log.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Add / Edit Teacher Modal */}
      {teacherModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F2744]">
                {editingTeacher ? `Edit Akun Guru: ${editingTeacher.name}` : 'Tambah Akun Guru Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setTeacherModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {err && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {err}
              </div>
            )}

            <form onSubmit={handleSaveTeacher} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={tName}
                  onChange={(e) => setTName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email (Unik)
                </label>
                <input
                  type="email"
                  required
                  value={tEmail}
                  onChange={(e) => setTEmail(e.target.value)}
                  placeholder="nama.guru@sipena.id"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jabatan
                </label>
                <input
                  type="text"
                  required
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {editingTeacher
                    ? 'Password Baru (Kosongkan jika tidak ingin mengubah)'
                    : 'Password Awal (Min. 6 Karakter)'}
                </label>
                <input
                  type="password"
                  required={!editingTeacher}
                  minLength={editingTeacher ? undefined : 6}
                  value={tPassword}
                  onChange={(e) => setTPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
                <Shield className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span>Password di-hash secara otomatis sebelum disimpan ke database.</span>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setTeacherModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                >
                  {editingTeacher ? 'Simpan Perubahan' : 'Simpan Akun Guru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
