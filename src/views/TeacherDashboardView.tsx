import React, { useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  ClipboardCheck,
  Copy,
  FileText,
  KeyRound,
  MessageSquare,
  NotebookPen,
  Plus,
  Users,
} from 'lucide-react';
import {
  CategoryDistributionBarChart,
  NineIndicatorsBarChart,
} from '../components/InteractiveCharts.tsx';
import { UserAvatar } from '../components/SipenaLogo.tsx';
import type { AuthUser, CategoryCode, TeacherMenu } from '../types/sipena.ts';
import { formatIndonesianDate, type SipenaWorkspaceData } from '../utils/api.ts';

interface TeacherDashboardProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onNavigate: (menu: TeacherMenu) => void;
  onSelectChild: (childId: string) => void;
}

export const TeacherDashboardView: React.FC<TeacherDashboardProps> = ({
  user,
  data,
  onNavigate,
  onSelectChild,
}) => {
  const totalChildren = data.children.length;
  const assessedChildIds = new Set(
    data.assessments.filter((a) => a.status === 'completed').map((a) => a.childId),
  );
  const assessedCount = data.children.filter((c) => assessedChildIds.has(c.id)).length;
  const unassessedCount = Math.max(0, totalChildren - assessedCount);
  const reportsCount = data.reports.length;
  const parentFeedbackCount = data.communications.filter(
    (c) => c.authorRole === 'parent',
  ).length;

  // Latest completed assessment per child for aggregate overview
  const latestPerChild = data.children
    .map((child) =>
      data.assessments.find(
        (a) => a.childId === child.id && a.status === 'completed',
      ),
    )
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  const categoryTotals: Record<CategoryCode, number> = {
    BB: 0,
    MB: 0,
    BSH: 0,
    BSB: 0,
  };
  for (const a of latestPerChild) {
    categoryTotals.BB += a.categoryCounts.BB || 0;
    categoryTotals.MB += a.categoryCounts.MB || 0;
    categoryTotals.BSH += a.categoryCounts.BSH || 0;
    categoryTotals.BSB += a.categoryCounts.BSB || 0;
  }

  const [copiedCode, setCopiedCode] = useState('');

  const featuredAccessChildren = ['child-aisyah', 'child-bima', 'child-citra']
    .map((id) => data.children.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
  const accessList =
    featuredAccessChildren.length > 0
      ? featuredAccessChildren
      : data.children.slice(0, 3);

  const handleCopyAccessCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  const unreadNotif = data.notifications.filter((n) => !n.isRead).length;
  const latestAssessments = data.assessments.slice(0, 3);
  const latestAnecdotes = data.anecdotes.slice(0, 3);
  const latestPhotos = data.photos.slice(0, 3);
  const latestReports = data.reports.slice(0, 3);
  const latestFeedback = data.communications
    .filter((c) => c.authorRole === 'parent')
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar name={user.name} src={user.avatarUrl} size="lg" />
          <div>
            <p className="text-xs text-slate-500">
              {formatIndonesianDate(new Date().toISOString())} · {data.schoolSettings.schoolName}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F2744] mt-0.5">
              Selamat datang, {user.name}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              {user.title || 'Guru Kelompok B'} · Tahun Ajaran {data.schoolSettings.academicYear}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('notifikasi')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Bell className="w-4 h-4 text-[#0F2744]" />
            <span className="tabular-nums">{unreadNotif} Notifikasi</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('penilaian')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Mulai Penilaian</span>
          </button>
        </div>
      </section>

      {/* 5 Primary KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          {
            label: 'Jumlah Seluruh Anak',
            value: totalChildren,
            sub: 'Peserta didik terdaftar',
            icon: Users,
            tone: 'bg-[#E8F2FC] text-[#0F2744]',
            menu: 'data-anak' as TeacherMenu,
          },
          {
            label: 'Sudah Dinilai',
            value: assessedCount,
            sub: 'Memiliki penilaian selesai',
            icon: ClipboardCheck,
            tone: 'bg-emerald-50 text-emerald-700',
            menu: 'hasil-penilaian' as TeacherMenu,
          },
          {
            label: 'Belum Dinilai',
            value: unassessedCount,
            sub: 'Menunggu observasi selesai',
            icon: ClipboardCheck,
            tone: 'bg-amber-50 text-amber-700',
            menu: 'penilaian' as TeacherMenu,
          },
          {
            label: 'Laporan Dibuat',
            value: reportsCount,
            sub: 'Draft, tersimpan & terkirim',
            icon: FileText,
            tone: 'bg-sky-50 text-sky-700',
            menu: 'laporan' as TeacherMenu,
          },
          {
            label: 'Feedback Orang Tua',
            value: parentFeedbackCount,
            sub: 'Saran & tanggapan laporan',
            icon: MessageSquare,
            tone: 'bg-orange-50 text-[#EA580C]',
            menu: 'laporan' as TeacherMenu,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => onNavigate(kpi.menu)}
              className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-sky-300 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{kpi.label}</span>
                <span className={`p-2 rounded-xl ${kpi.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <div className="font-display text-2xl font-bold text-[#0F2744] mt-2 tabular-nums">
                {kpi.value}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">{kpi.sub}</div>
            </button>
          );
        })}
      </section>

      {/* Category Summary (BB, MB, BSH, BSB) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display font-bold text-base text-[#0F2744]">
              Ringkasan Perkembangan Anak Berdasarkan Kategori (Penilaian Terakhir)
            </h3>
            <p className="text-xs text-slate-500">
              Akumulasi hasil observasi 18 butir dari {latestPerChild.length} anak yang telah dinilai.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('grafik')}
            className="text-xs font-semibold text-[#0F2744] hover:underline whitespace-nowrap"
          >
            Buka Grafik Lengkap
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              code: 'BB',
              title: 'Belum Berkembang',
              count: categoryTotals.BB,
              style: 'bg-rose-50/70 border-rose-200 text-rose-800',
            },
            {
              code: 'MB',
              title: 'Mulai Berkembang',
              count: categoryTotals.MB,
              style: 'bg-amber-50/70 border-amber-200 text-amber-800',
            },
            {
              code: 'BSH',
              title: 'Berkembang Sesuai Harapan',
              count: categoryTotals.BSH,
              style: 'bg-sky-50/70 border-sky-200 text-sky-800',
            },
            {
              code: 'BSB',
              title: 'Berkembang Sangat Baik',
              count: categoryTotals.BSB,
              style: 'bg-emerald-50/70 border-emerald-200 text-emerald-800',
            },
          ].map((c) => (
            <div key={c.code} className={`p-4 rounded-xl border ${c.style}`}>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-sm">{c.code}</span>
                <span className="font-display text-2xl font-bold tabular-nums">
                  {c.count}
                </span>
              </div>
              <div className="text-xs font-medium mt-1">{c.title}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Parent Access Codes Summary */}
      {accessList.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-bold text-base text-[#0F2744] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#0F2744]" />
                Kode Akses Orang Tua
              </h3>
              <p className="text-xs text-slate-500">
                Kode unik aktivasi akun orang tua untuk memantau perkembangan masing-masing anak secara privat.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('data-anak')}
              className="text-xs font-semibold text-[#0F2744] hover:underline whitespace-nowrap self-start sm:self-auto"
            >
              Kelola Semua Kode Akses
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {accessList.map((child) => (
              <div
                key={child.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#0F2744] truncate">
                    {child.parentName}
                  </div>
                  <div className="text-[11px] text-slate-600 truncate mt-0.5">
                    Orang tua dari <span className="font-medium text-slate-800">{child.name}</span> · Kelas {child.className}
                  </div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5">
                    <span
                      className={`font-mono text-xs font-bold px-2 py-0.5 rounded-md border ${
                        child.accessCodeActive
                          ? 'bg-[#E8F2FC] text-[#0F2744] border-sky-200'
                          : 'bg-slate-100 text-slate-400 border-slate-200 line-through'
                      }`}
                    >
                      {child.accessCode}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {child.accessCodeActive ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyAccessCode(child.accessCode)}
                  className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0F2744] hover:border-sky-300 transition-colors shrink-0"
                  title="Salin kode akses"
                  aria-label={`Salin kode akses ${child.parentName}`}
                >
                  {copiedCode === child.accessCode ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Interactive Charts Overview */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
          <NineIndicatorsBarChart
            assessments={latestPerChild}
            title="Grafik Ringkasan 9 Indikator Seluruh Anak (Penilaian Terkini)"
          />
        </div>
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5">
          <CategoryDistributionBarChart
            assessments={latestPerChild}
            title="Proporsi Kategori Seluruh Anak"
          />
        </div>
      </section>

      {/* Recent Activities (5 real sections) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {/* 1. Penilaian Terbaru */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#0F2744]" />
              Penilaian Terbaru
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('hasil-penilaian')}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Semua
            </button>
          </div>
          {latestAssessments.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada penilaian.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {latestAssessments.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onSelectChild(a.childId)}
                  className="w-full text-left py-2.5 hover:bg-slate-50 rounded-lg px-1 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                    <span>{a.childName}</span>
                    <span className="font-mono tabular-nums text-[#0F2744]">
                      {a.totalScore}/{a.maxScore}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {a.teacherName} · {formatIndonesianDate(a.observedDate)} ·{' '}
                    {a.status === 'completed' ? 'Selesai' : 'Draft'}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. Catatan Anekdot Terbaru */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
              <NotebookPen className="w-4 h-4 text-emerald-700" />
              Catatan Anekdot Terbaru
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('anekdot')}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Semua
            </button>
          </div>
          {latestAnecdotes.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada catatan anekdot.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {latestAnecdotes.map((n) => (
                <div key={n.id} className="py-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                    <span>{n.childName}</span>
                    <span className="text-[11px] font-mono text-slate-500">{n.dateTime}</span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 mt-0.5">
                    {n.activity} — {n.observedBehavior}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Dokumentasi Foto Terbaru */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
              <Camera className="w-4 h-4 text-sky-700" />
              Dokumentasi Foto Terbaru
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('dokumentasi')}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Galeri
            </button>
          </div>
          {latestPhotos.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada dokumentasi foto.</p>
          ) : (
            <div className="space-y-2.5">
              {latestPhotos.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <img
                    src={p.imageUrl}
                    alt={p.activityName}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {p.activityName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {p.childName} · {formatIndonesianDate(p.date)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 4. Laporan Terbaru */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0F2744]" />
              Laporan Terbaru
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Kelola
            </button>
          </div>
          {latestReports.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada laporan.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {latestReports.map((r) => (
                <div key={r.id} className="py-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                    <span>{r.childName}</span>
                    <span
                      className={`text-[11px] font-medium ${
                        r.status === 'sent'
                          ? 'text-emerald-700'
                          : r.status === 'saved'
                            ? 'text-sky-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {r.status === 'sent'
                        ? 'Terkirim'
                        : r.status === 'saved'
                          ? 'Tersimpan'
                          : 'Draft'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {r.period} · {r.teacherName}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 5. Feedback Orang Tua Terbaru */}
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 md:col-span-2">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#EA580C]" />
              Saran & Feedback Orang Tua Terbaru
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('laporan')}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Tanggapi
            </button>
          </div>
          {latestFeedback.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada feedback dari orang tua.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {latestFeedback.map((fb) => (
                <div
                  key={fb.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0F2744]">
                    <span>
                      {fb.authorName} · {fb.childName}
                    </span>
                    <span className="text-[11px] text-slate-500 font-normal">
                      {formatIndonesianDate(fb.date)}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-slate-800 mt-1">{fb.title}</div>
                  <p className="text-xs text-slate-600 line-clamp-2 mt-1">{fb.content}</p>
                  <div className="text-[11px] text-slate-500 mt-2">
                    {fb.replies.length} balasan guru
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
