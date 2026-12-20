import React from 'react';
import {
  Camera,
  FileCheck2,
  FileText,
  MessageSquare,
  NotebookPen,
  Sparkles,
} from 'lucide-react';
import { NineIndicatorsBarChart } from '../components/InteractiveCharts.tsx';
import { UserAvatar } from '../components/SipenaLogo.tsx';
import type { AuthUser, ParentMenu } from '../types/sipena.ts';
import { formatIndonesianDate, type SipenaWorkspaceData } from '../utils/api.ts';

interface ParentDashboardProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onNavigate: (menu: ParentMenu) => void;
}

export const ParentDashboardView: React.FC<ParentDashboardProps> = ({
  user,
  data,
  onNavigate,
}) => {
  const child = data.children[0];
  const latestAssessment = child
    ? data.assessments.find((a) => a.childId === child.id)
    : undefined;
  const childNotes = child
    ? data.anecdotes.filter((n) => n.childId === child.id)
    : [];
  const childReports = child
    ? data.reports.filter((r) => r.childId === child.id)
    : [];
  const childRecs = child
    ? data.recommendations.filter((r) => r.childId === child.id)
    : [];
  const childPhotos = child
    ? data.photos.filter((p) => p.childId === child.id)
    : [];

  if (!child) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
        <h2 className="font-display text-lg font-bold text-[#0F2744]">
          Belum Ada Profil Anak Terhubung
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Silakan masukkan kode akses unik dari guru melalui menu Profil Anak atau Pengaturan untuk
          menghubungkan akun Anda dengan anak Anda.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('profil-anak')}
          className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold"
        >
          Hubungkan Kode Akses Anak
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <UserAvatar name={child.name} src={child.photoUrl} size="lg" />
          <div>
            <p className="text-xs text-slate-500">
              {formatIndonesianDate(new Date().toISOString())} · Akun Orang Tua: {user.name}
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F2744] mt-0.5">
              Pantauan Kemandirian: {child.name}
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Kelompok {child.groupName} · Kelas {child.className} · Usia {child.ageLabel}
              {child.isDemo && ' · Data Demonstrasi'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('laporan')}
            className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
          >
            Lihat Laporan
          </button>
          <button
            type="button"
            onClick={() => onNavigate('feedback')}
            className="px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C]"
          >
            Kirim Saran / Feedback
          </button>
        </div>
      </section>

      {/* Quick KPI summary for parent */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('hasil-penilaian')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-sky-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Penilaian Terakhir</span>
            <FileCheck2 className="w-4 h-4 text-[#0F2744]" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0F2744] mt-2 tabular-nums">
            {latestAssessment ? `${latestAssessment.totalScore}/${latestAssessment.maxScore}` : '-'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 truncate">
            {latestAssessment ? latestAssessment.period : 'Belum tersedia'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('anekdot')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-sky-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Catatan Anekdot</span>
            <NotebookPen className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0F2744] mt-2 tabular-nums">
            {childNotes.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Observasi kejadian nyata</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dokumentasi')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-sky-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Dokumentasi Foto</span>
            <Camera className="w-4 h-4 text-sky-700" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0F2744] mt-2 tabular-nums">
            {child.photoRestricted || !child.photoConsent ? 'Dibatasi' : childPhotos.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {child.photoConsent ? 'Persetujuan aktif' : 'Persetujuan nonaktif'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('stimulasi')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-4 hover:border-sky-300"
        >
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Rekomendasi Stimulasi</span>
            <Sparkles className="w-4 h-4 text-[#EA580C]" />
          </div>
          <div className="font-display text-2xl font-bold text-[#0F2744] mt-2 tabular-nums">
            {childRecs.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Kegiatan dianjurkan guru</div>
        </button>
      </section>

      {/* Chart + Latest Report Preview */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-2xl p-5">
          <NineIndicatorsBarChart
            assessments={latestAssessment ? [latestAssessment] : []}
            title={`Profil 9 Indikator Kemandirian ${child.name}`}
          />
        </div>

        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0F2744]" />
                Ringkasan Laporan Perkembangan
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="text-xs font-medium text-sky-700 hover:underline"
              >
                Buka Laporan
              </button>
            </div>
            {childReports[0] ? (
              <div className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div className="text-slate-500">
                  {childReports[0].period} · Guru: {childReports[0].teacherName}
                </div>
                <div>
                  <div className="font-semibold text-[#0F2744] mb-0.5">
                    Kemampuan yang Sudah Terlihat:
                  </div>
                  <p>{childReports[0].strengths}</p>
                </div>
                <div>
                  <div className="font-semibold text-[#0F2744] mb-0.5">
                    Rekomendasi Stimulasi di Rumah:
                  </div>
                  <p>{childReports[0].homeRecommendation}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Belum ada laporan yang dikirimkan guru untuk periode ini.
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('feedback')}
            className="w-full py-2.5 px-4 rounded-xl bg-[#E8F2FC] text-[#0F2744] text-xs font-semibold hover:bg-sky-100 transition-colors flex items-center justify-center gap-2"
          >
            <MessageSquare className="w-4 h-4" />
            Berikan Tanggapan / Feedback Laporan
          </button>
        </div>
      </section>

      {/* Recommendations & Latest Anecdotal Note */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#0F2744]">
              Rekomendasi Kegiatan Stimulasi Khusus
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('stimulasi')}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Lihat Panduan
            </button>
          </div>
          {childRecs.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada rekomendasi khusus.</p>
          ) : (
            <div className="space-y-2.5">
              {childRecs.map((rec) => (
                <div key={rec.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                  <div className="text-xs font-semibold text-[#0F2744]">{rec.activityTitle}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {rec.indicatorName} · Disarankan oleh {rec.teacherName}
                  </div>
                  {rec.note && <p className="text-xs text-slate-700 mt-1.5">{rec.note}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="font-display font-bold text-sm text-[#0F2744]">
              Catatan Anekdot Terbaru di Sekolah
            </h4>
            <button
              type="button"
              onClick={() => onNavigate('anekdot')}
              className="text-xs font-medium text-sky-700 hover:underline"
            >
              Semua Catatan
            </button>
          </div>
          {childNotes.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada catatan anekdot.</p>
          ) : (
            <div className="space-y-2.5">
              {childNotes.slice(0, 2).map((n) => (
                <div key={n.id} className="p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                    <span>{n.activity}</span>
                    <span className="font-mono text-[11px] text-slate-500">{n.dateTime}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{n.observedBehavior}</p>
                  <div className="text-[11px] text-emerald-700 mt-1.5 font-medium">
                    Tindak Lanjut: {n.followUp}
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
