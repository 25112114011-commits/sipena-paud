import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, Phone, ShieldCheck, User, ArrowLeft } from 'lucide-react';
import type { AuthUser, SchoolSettings, UserRole } from '../types/sipena.ts';
import { apiFetch, setAuthToken } from '../utils/api.ts';
import { SipenaLogo } from './SipenaLogo.tsx';

interface LoginViewProps {
  onSuccess: (user: AuthUser, schoolSettings: SchoolSettings) => void;
}

const DEMO_TEACHERS = [
  { name: 'Agni Pratistha Ramadhani', email: 'agni.pratistha@sipena.id', pass: 'GuruSIPENA01!' },
  { name: 'Marsya Nabila Syafiya', email: 'marsya.nabila@sipena.id', pass: 'GuruSIPENA02!' },
  { name: 'Nuraini Chandra Dewi', email: 'nuraini.chandra@sipena.id', pass: 'GuruSIPENA03!' },
];

export const LoginView: React.FC<LoginViewProps> = ({ onSuccess }) => {
  const [role, setRole] = useState<UserRole>('teacher');
  const [parentMode, setParentMode] = useState<'login' | 'activate'>('login');
  const [viewMode, setViewMode] = useState<'auth' | 'forgot'>('auth');

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);

  // Parent activation states
  const [accessCode, setAccessCode] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  // Forgot password states
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotStep, setForgotStep] = useState<'request' | 'verify'>('request');
  const [demoResetPreview, setDemoResetPreview] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        schoolSettings: SchoolSettings;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password, role }),
      });
      setAuthToken(res.token);
      onSuccess(res.user, res.schoolSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  const handleParentActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        schoolSettings: SchoolSettings;
      }>('/api/auth/parent-activate', {
        method: 'POST',
        body: JSON.stringify({
          accessCode,
          name: parentName,
          email,
          password,
          phone: parentPhone,
        }),
      });
      setAuthToken(res.token);
      onSuccess(res.user, res.schoolSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aktivasi kode gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoResetCode?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: forgotEmail }),
        },
      );
      setInfoMessage(res.message);
      if (res.demoResetCode) {
        setDemoResetPreview(res.demoResetCode);
      }
      setForgotStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses permintaan.');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: forgotEmail,
          code: resetCode,
          newPassword,
        }),
      });
      setInfoMessage(res.message);
      setViewMode('auth');
      setForgotStep('request');
      setEmail(forgotEmail);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm">
        {/* Left Institutional Showcase Panel */}
        <div className="lg:col-span-6 bg-[#0F2744] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <SipenaLogo light />
            <div className="space-y-3">
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug text-white [text-wrap:balance]">
                Sistem Informasi Pemantauan Kemandirian Anak Usia Dini
              </h1>
              <p className="text-sm text-sky-100/85 leading-relaxed">
                Platform terpadu bagi guru PAUD (TK B usia 5–6 tahun) dan orang tua untuk mengamati,
                menilai 9 indikator kemandirian, mendokumentasikan catatan anekdot serta foto
                kegiatan, dan menyusun laporan perkembangan secara kolaboratif.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl overflow-hidden border border-white/15 bg-[#16325B]">
              <img
                src="/src/assets/images/sipena_login_classroom_1796701053905.jpg"
                alt="Lingkungan belajar kelas PAUD TK B yang mendukung kemandirian anak"
                referrerPolicy="no-referrer"
                className="w-full h-52 sm:h-64 object-cover"
              />
            </div>
          </div>
        </div>

        {/* Right Authentication Form Panel */}
        <div className="lg:col-span-6 p-7 sm:p-10 flex flex-col justify-center">
          {viewMode === 'forgot' ? (
            <div className="space-y-5">
              <button
                type="button"
                onClick={() => {
                  setViewMode('auth');
                  setError('');
                  setInfoMessage('');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F2744] whitespace-nowrap"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali ke halaman masuk
              </button>

              <div>
                <h2 className="font-display text-xl font-bold text-[#0F2744]">Pemulihan Kata Sandi</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Masukkan email akun SIPENA Anda untuk menerima kode pemulihan 6 digit.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {error}
                </div>
              )}
              {infoMessage && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-1">
                  <p>{infoMessage}</p>
                  {demoResetPreview && (
                    <p className="font-mono font-semibold">
                      Simulasi Kotak Masuk Sekolah — Kode Pemulihan: {demoResetPreview}
                    </p>
                  )}
                </div>
              )}

              {forgotStep === 'request' ? (
                <form onSubmit={handleRequestReset} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Email Terdaftar
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="nama@sipena.id"
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0F2744] text-white text-sm font-semibold hover:bg-[#16325B] transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Memproses...' : 'Kirim Kode Pemulihan'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleConfirmReset} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Kode Pemulihan (6 Digit)
                    </label>
                    <input
                      type="text"
                      required
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full px-3 py-2.5 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Kata Sandi Baru
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimal 6 karakter"
                      className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0F2744] text-white text-sm font-semibold hover:bg-[#16325B] transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Menyimpan...' : 'Simpan Kata Sandi Baru'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0F2744]">Masuk ke SIPENA</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Pilih peran pengguna sesuai akses Anda untuk melanjutkan.
                </p>
              </div>

              {/* Role selector */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setRole('teacher');
                    setError('');
                    setInfoMessage('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    role === 'teacher'
                      ? 'bg-[#0F2744] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Akses Guru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRole('parent');
                    setError('');
                    setInfoMessage('');
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    role === 'parent'
                      ? 'bg-[#0F2744] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Akses Orang Tua
                </button>
              </div>

              {role === 'parent' && (
                <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setParentMode('login');
                      setError('');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      parentMode === 'login'
                        ? 'bg-[#E8F2FC] text-[#0F2744] border border-sky-200'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Masuk Akun Terdaftar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setParentMode('activate');
                      setError('');
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      parentMode === 'activate'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Aktivasi Kode Akses Anak
                  </button>
                </div>
              )}

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {error}
                </div>
              )}
              {infoMessage && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {infoMessage}
                </div>
              )}

              {role === 'parent' && parentMode === 'activate' ? (
                <form onSubmit={handleParentActivate} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Kode Akses Anak dari Guru
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={accessCode}
                        onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                        placeholder="Contoh: SIP-BIMA02"
                        className="w-full pl-9 pr-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nama Lengkap Orang Tua
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          placeholder="Contoh: Aprilia Nur Alifah"
                          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Nomor Telepon / WA
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={parentPhone}
                          onChange={(e) => setParentPhone(e.target.value)}
                          placeholder="0813-xxxx-xxxx"
                          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Email Orang Tua
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="orangtua@email.com"
                        className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Buat Kata Sandi Akun
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full pl-9 pr-10 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label={showPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#EA580C] text-white text-sm font-semibold hover:bg-[#C2410C] transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Mengaktifkan Akun...' : 'Aktifkan & Hubungkan Profil Anak'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={
                          role === 'teacher'
                            ? 'agni.pratistha@sipena.id'
                            : 'salsa.ortu@sipena.id'
                        }
                        className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-slate-700">
                        Kata Sandi
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode('forgot');
                          setForgotEmail(email);
                          setError('');
                          setInfoMessage('');
                        }}
                        className="text-xs font-medium text-[#0F2744] hover:underline"
                      >
                        Lupa password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan kata sandi"
                        className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-[#0F2744]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(!showPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label={showPass ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      >
                        {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-xl bg-[#0F2744] text-white text-sm font-semibold hover:bg-[#16325B] transition-colors disabled:opacity-60"
                  >
                    {loading
                      ? 'Memverifikasi...'
                      : role === 'teacher'
                        ? 'Masuk sebagai Guru'
                        : 'Masuk sebagai Orang Tua'}
                  </button>
                </form>
              )}

              {/* Quick Test Accounts Helper */}
              <div className="pt-4 border-t border-slate-200">
                <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 mb-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {role === 'teacher'
                      ? 'Pilih Cepat Akun Guru Terdaftar (Password Ter-hash):'
                      : 'Akses Cepat Demonstrasi Orang Tua:'}
                  </span>
                </div>
                {role === 'teacher' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {DEMO_TEACHERS.map((t) => (
                      <button
                        key={t.email}
                        type="button"
                        onClick={() => {
                          setEmail(t.email);
                          setPassword(t.pass);
                        }}
                        className="text-left p-2 rounded-lg border border-slate-200 hover:border-sky-300 hover:bg-[#E8F2FC]/60 transition-colors"
                      >
                        <div className="text-xs font-semibold text-[#0F2744] truncate">
                          {t.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{t.email}</div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setParentMode('login');
                        setEmail('salsa.ortu@sipena.id');
                        setPassword('OrtuSIPENA01!');
                      }}
                      className="text-left p-2.5 rounded-lg border border-slate-200 hover:border-sky-300 hover:bg-[#E8F2FC]/60 transition-colors"
                    >
                      <div className="text-xs font-semibold text-[#0F2744] truncate">
                        Salsa Dwi Aprilia Arum
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">Aisyah Putri</div>
                      <div className="text-[11px] font-mono font-semibold text-sky-700 mt-0.5">
                        Kode: SIP-AISYAH01
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setParentMode('activate');
                        setAccessCode('SIP-BIMA02');
                        setParentName('Aprilia Nur Alifah');
                        setEmail('aprilia.ortu@sipena.id');
                      }}
                      className="text-left p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 transition-colors"
                    >
                      <div className="text-xs font-semibold text-emerald-900 truncate">
                        Aprilia Nur Alifah
                      </div>
                      <div className="text-[11px] text-emerald-800/80 truncate">Bima Pratama</div>
                      <div className="text-[11px] font-mono font-semibold text-emerald-700 mt-0.5">
                        Kode: SIP-BIMA02
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setParentMode('activate');
                        setAccessCode('SIP-CITRA03');
                        setParentName('Resdia Bella Dwi Rahmawati');
                        setEmail('resdia.ortu@sipena.id');
                      }}
                      className="text-left p-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 transition-colors"
                    >
                      <div className="text-xs font-semibold text-emerald-900 truncate">
                        Resdia Bella Dwi Rahmawati
                      </div>
                      <div className="text-[11px] text-emerald-800/80 truncate">Citra Lestari</div>
                      <div className="text-[11px] font-mono font-semibold text-emerald-700 mt-0.5">
                        Kode: SIP-CITRA03
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
