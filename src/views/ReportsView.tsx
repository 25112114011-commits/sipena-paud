import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  FilePlus2,
  MessageSquare,
  Printer,
  Save,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { NineIndicatorsBarChart } from '../components/InteractiveCharts.tsx';
import { UserAvatar } from '../components/SipenaLogo.tsx';
import { CATEGORY_DETAILS, OBSERVATION_ITEMS, PERIOD_OPTIONS } from '../data/instrument.ts';
import type { AuthUser, DevelopmentReport } from '../types/sipena.ts';
import { apiFetch, formatIndonesianDate, type SipenaWorkspaceData } from '../utils/api.ts';
import { downloadReportPdf } from '../utils/pdfExport.ts';

interface ReportsViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  user,
  data,
  onRefresh,
}) => {
  const isTeacher = user.role === 'teacher';
  const [selectedReportId, setSelectedReportId] = useState<string>(
    data.reports[0]?.id || '',
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingReport, setEditingReport] = useState<DevelopmentReport | null>(null);
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // Editor form state
  const [childId, setChildId] = useState(data.children[0]?.id || '');
  const [assessmentId, setAssessmentId] = useState('');
  const [period, setPeriod] = useState(
    data.schoolSettings.defaultPeriod || PERIOD_OPTIONS[2],
  );
  const [schoolName, setSchoolName] = useState(data.schoolSettings.schoolName);
  const [strengths, setStrengths] = useState('');
  const [needsStimulation, setNeedsStimulation] = useState('');
  const [homeRecommendation, setHomeRecommendation] = useState('');
  const [teacherNotes, setTeacherNotes] = useState('');

  const activeReport =
    data.reports.find((r) => r.id === selectedReportId) || data.reports[0];

  const reportChild = activeReport
    ? data.children.find((c) => c.id === activeReport.childId)
    : undefined;
  const reportAssessment = activeReport
    ? data.assessments.find((a) => a.id === activeReport.assessmentId) ||
      data.assessments.find(
        (a) => a.childId === activeReport.childId && a.status === 'completed',
      )
    : undefined;
  const reportNotes = activeReport
    ? data.anecdotes.filter((n) => n.childId === activeReport.childId)
    : [];
  const reportPhotos = activeReport
    ? data.photos.filter((p) => p.childId === activeReport.childId)
    : [];
  const childComms = activeReport
    ? data.communications.filter((cm) => cm.childId === activeReport.childId)
    : [];

  const handleOpenCreate = async (targetChildId = data.children[0]?.id || '') => {
    setEditingReport(null);
    setChildId(targetChildId);
    const targetPeriod = data.schoolSettings.defaultPeriod || PERIOD_OPTIONS[2];
    setPeriod(targetPeriod);
    setSchoolName(data.schoolSettings.schoolName);

    if (targetChildId) {
      const res = await apiFetch<{
        draft: {
          childId: string;
          assessmentId: string;
          period: string;
          schoolName: string;
          strengths: string;
          needsStimulation: string;
          homeRecommendation: string;
          teacherNotes: string;
        };
      }>('/api/reports/generate', {
        method: 'POST',
        body: JSON.stringify({ childId: targetChildId, period: targetPeriod }),
      });
      setAssessmentId(res.draft.assessmentId);
      setStrengths(res.draft.strengths);
      setNeedsStimulation(res.draft.needsStimulation);
      setHomeRecommendation(res.draft.homeRecommendation);
      setTeacherNotes(res.draft.teacherNotes);
    }
    setEditorOpen(true);
  };

  const handleAutoFillForChild = async (nextChildId: string, nextPeriod: string) => {
    const res = await apiFetch<{
      draft: {
        assessmentId: string;
        strengths: string;
        needsStimulation: string;
        homeRecommendation: string;
        teacherNotes: string;
      };
    }>('/api/reports/generate', {
      method: 'POST',
      body: JSON.stringify({ childId: nextChildId, period: nextPeriod }),
    });
    setAssessmentId(res.draft.assessmentId);
    setStrengths(res.draft.strengths);
    setNeedsStimulation(res.draft.needsStimulation);
    setHomeRecommendation(res.draft.homeRecommendation);
    setTeacherNotes(res.draft.teacherNotes);
  };

  const handleOpenEdit = (rep: DevelopmentReport) => {
    setEditingReport(rep);
    setChildId(rep.childId);
    setAssessmentId(rep.assessmentId);
    setPeriod(rep.period);
    setSchoolName(rep.schoolName);
    setStrengths(rep.strengths);
    setNeedsStimulation(rep.needsStimulation);
    setHomeRecommendation(rep.homeRecommendation);
    setTeacherNotes(rep.teacherNotes);
    setEditorOpen(true);
  };

  const handleSaveReport = async (status: 'draft' | 'saved' | 'sent') => {
    setSaving(true);
    try {
      const payload = {
        childId,
        assessmentId,
        period,
        schoolName,
        strengths,
        needsStimulation,
        homeRecommendation,
        teacherNotes,
        status,
      };
      if (editingReport) {
        await apiFetch(`/api/reports/${editingReport.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        const res = await apiFetch<{ id: string }>('/api/reports', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSelectedReportId(res.id);
      }
      await onRefresh();
      setEditorOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickSend = async (rep: DevelopmentReport) => {
    await apiFetch(`/api/reports/${rep.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'sent' }),
    });
    await onRefresh();
  };

  const handleDeleteReport = async (id: string) => {
    await apiFetch(`/api/reports/${id}`, { method: 'DELETE' });
    setSelectedReportId('');
    await onRefresh();
  };

  const handleSendReply = async (commId: string) => {
    const content = (replyText[commId] || '').trim();
    if (!content) return;
    await apiFetch(`/api/communications/${commId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ content }),
    });
    setReplyText((prev) => ({ ...prev, [commId]: '' }));
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <section className="no-print bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#0F2744]">
            Laporan Perkembangan Kemandirian Anak
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Laporan disusun otomatis per anak dengan bahasa positif yang mudah dipahami orang tua,
            dilengkapi unduhan PDF dan cetak.
          </p>
        </div>

        {isTeacher && (
          <button
            type="button"
            onClick={() => handleOpenCreate()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B] whitespace-nowrap"
          >
            <FilePlus2 className="w-4 h-4" />
            Buat Laporan Baru
          </button>
        )}
      </section>

      {data.reports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-sm text-slate-500">
          {isTeacher
            ? 'Belum ada laporan perkembangan. Klik "Buat Laporan Baru" untuk menyusun laporan otomatis.'
            : 'Belum ada laporan perkembangan yang dikirimkan guru untuk anak Anda.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Report Selector */}
          <div className="no-print xl:col-span-4 space-y-2.5">
            {data.reports.map((rep) => {
              const selected = activeReport?.id === rep.id;
              return (
                <button
                  key={rep.id}
                  type="button"
                  onClick={() => setSelectedReportId(rep.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                    selected
                      ? 'bg-[#0F2744] text-white border-[#0F2744]'
                      : 'bg-white text-slate-900 border-slate-200 hover:border-sky-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm">{rep.childName}</span>
                    <span
                      className={`text-[11px] font-semibold ${
                        selected
                          ? 'text-sky-200'
                          : rep.status === 'sent'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {rep.status === 'sent'
                        ? 'Terkirim'
                        : rep.status === 'saved'
                          ? 'Tersimpan'
                          : 'Draft'}
                    </span>
                  </div>
                  <div
                    className={`text-xs mt-1 ${
                      selected ? 'text-sky-100/90' : 'text-slate-600'
                    }`}
                  >
                    {rep.period}
                  </div>
                  <div
                    className={`text-[11px] mt-1 ${
                      selected ? 'text-sky-200/80' : 'text-slate-500'
                    }`}
                  >
                    Guru: {rep.teacherName}
                    {rep.isDemo ? ' · Demo' : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 15-Section Report Sheet */}
          {activeReport && (
            <div className="xl:col-span-8 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
                {/* Action Bar */}
                <div className="no-print flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
                  <div className="text-xs text-slate-500">
                    Status:{' '}
                    <strong className="text-[#0F2744]">
                      {activeReport.status === 'sent'
                        ? `Terkirim ke Orang Tua (${formatIndonesianDate(activeReport.sentAt)})`
                        : activeReport.status === 'saved'
                          ? 'Tersimpan (Siap Dikirim)'
                          : 'Draft'}
                    </strong>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isTeacher && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(activeReport)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit Laporan
                        </button>
                        {activeReport.status !== 'sent' && (
                          <button
                            type="button"
                            onClick={() => handleQuickSend(activeReport)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                          >
                            <Send className="w-3.5 h-3.5" />
                            Kirim ke Orang Tua
                          </button>
                        )}
                      </>
                    )}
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
                        downloadReportPdf(
                          activeReport,
                          reportChild,
                          reportAssessment,
                          reportNotes,
                          reportPhotos,
                          data.schoolSettings,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh PDF
                    </button>
                    {isTeacher && (
                      <button
                        type="button"
                        onClick={() => handleDeleteReport(activeReport.id)}
                        className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                        title="Hapus laporan"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* 1-4: School, Child, Teacher, Period Identity */}
                <div className="bg-[#0F2744] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    {reportChild && (
                      <UserAvatar
                        name={reportChild.name}
                        src={reportChild.photoUrl}
                        size="lg"
                      />
                    )}
                    <div>
                      <div className="text-[11px] text-sky-200 uppercase tracking-wide">
                        {activeReport.schoolName} · NPSN {data.schoolSettings.npsn}
                      </div>
                      <h2 className="font-display text-xl font-bold text-white mt-0.5">
                        Laporan Perkembangan: {activeReport.childName}
                      </h2>
                      <div className="text-xs text-sky-100 mt-1">
                        Kelompok {reportChild?.groupName || 'B'} · Kelas{' '}
                        {reportChild?.className || '-'} · Usia {reportChild?.ageLabel || '-'} ·
                        Orang Tua: {reportChild?.parentName || '-'}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-sky-100 sm:text-right">
                    <div className="font-semibold text-white">{activeReport.period}</div>
                    <div className="mt-0.5">Guru: {activeReport.teacherName}</div>
                    {activeReport.isDemo && (
                      <div className="text-amber-300 font-semibold mt-0.5">
                        Data Demonstrasi
                      </div>
                    )}
                  </div>
                </div>

                {/* 12-15: Strengths, Needs Stimulation, Home Recommendations, Teacher Notes */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                    <h3 className="font-display font-bold text-xs text-emerald-950">
                      Kemampuan yang Sudah Terlihat
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {activeReport.strengths}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1.5">
                    <h3 className="font-display font-bold text-xs text-amber-950">
                      Kemampuan yang Masih Perlu Distimulasi
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {activeReport.needsStimulation}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-[#E8F2FC]/60 border border-sky-200 space-y-1.5">
                    <h3 className="font-display font-bold text-xs text-[#0F2744]">
                      Rekomendasi Stimulasi di Rumah
                    </h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {activeReport.homeRecommendation}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <h3 className="font-display font-bold text-xs text-[#0F2744]">Catatan Guru</h3>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {activeReport.teacherNotes}
                    </p>
                  </div>
                </div>

                {/* 5-9: Assessment Recap, 9 Indicators, BB/MB/BSH/BSB, Chart, Assistance */}
                {reportAssessment && (
                  <div className="space-y-5 pt-2 border-t border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-sm text-[#0F2744]">
                        Rekapitulasi Hasil Penilaian & Sembilan Indikator
                      </h3>
                      <div className="text-xs text-slate-600 font-mono tabular-nums">
                        Tingkat Bantuan Dominan: <strong>{reportAssessment.dominantAssistance}</strong> ·
                        Skor Olah: <strong>{reportAssessment.totalScore}/{reportAssessment.maxScore}</strong>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2.5">
                      {(['BB', 'MB', 'BSH', 'BSB'] as const).map((code) => (
                        <div
                          key={code}
                          className={`p-3 rounded-xl border text-center ${CATEGORY_DETAILS[code].badgeBg}`}
                        >
                          <div className="text-xs font-mono font-bold">{code}</div>
                          <div className="font-display text-xl font-bold tabular-nums">
                            {reportAssessment.categoryCounts[code]}
                          </div>
                        </div>
                      ))}
                    </div>

                    <NineIndicatorsBarChart
                      assessments={[reportAssessment]}
                      title={`Grafik Perkembangan Sembilan Indikator — ${activeReport.childName}`}
                    />

                    <div className="overflow-x-auto border border-slate-200 rounded-xl">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th className="py-2 px-3">No</th>
                            <th className="py-2 px-3">Butir Pengamatan (18 Butir)</th>
                            <th className="py-2 px-3">Kategori</th>
                            <th className="py-2 px-3">Tingkat Bantuan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {reportAssessment.items.map((it) => {
                            const def = OBSERVATION_ITEMS.find(
                              (d) => d.itemNumber === it.itemNumber,
                            );
                            return (
                              <tr key={it.itemNumber}>
                                <td className="py-2 px-3 font-mono text-slate-500">
                                  {it.itemNumber}
                                </td>
                                <td className="py-2 px-3 text-slate-800">{def?.statement}</td>
                                <td className="py-2 px-3 font-mono font-bold text-[#0F2744]">
                                  {it.category}
                                </td>
                                <td className="py-2 px-3 text-slate-600">{it.assistanceLevel}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* 10 & 11: Anecdotal Notes & Photo Documentation */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-slate-200">
                  <div className="space-y-2.5">
                    <h3 className="font-display font-bold text-sm text-[#0F2744]">
                      Catatan Anekdot Terkait ({reportNotes.length})
                    </h3>
                    {reportNotes.length === 0 ? (
                      <p className="text-xs text-slate-500">Belum ada catatan anekdot.</p>
                    ) : (
                      reportNotes.slice(0, 3).map((n) => (
                        <div key={n.id} className="p-3 rounded-xl border border-slate-200 text-xs">
                          <div className="font-semibold text-[#0F2744]">
                            {n.activity} ({n.dateTime})
                          </div>
                          <p className="text-slate-600 mt-1">{n.observedBehavior}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="font-display font-bold text-sm text-[#0F2744]">
                      Dokumentasi Foto Kegiatan ({reportPhotos.length})
                    </h3>
                    {reportPhotos.length === 0 ? (
                      <p className="text-xs text-slate-500">Tidak ada foto yang ditampilkan.</p>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {reportPhotos.slice(0, 4).map((p) => (
                          <div
                            key={p.id}
                            className="rounded-xl border border-slate-200 overflow-hidden"
                          >
                            <img
                              src={p.imageUrl}
                              alt={p.activityName}
                              referrerPolicy="no-referrer"
                              className="w-full h-24 object-cover"
                            />
                            <div className="p-2 text-[11px] font-medium text-slate-800 truncate">
                              {p.activityName}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Teacher-Parent Feedback Thread linked to this child */}
              {isTeacher && (
                <div className="no-print bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <h3 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#EA580C]" />
                    Riwayat Saran & Feedback Orang Tua — {activeReport.childName}
                  </h3>
                  {childComms.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Belum ada saran atau feedback orang tua untuk anak ini.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {childComms.map((cm) => (
                        <div
                          key={cm.id}
                          className="p-4 rounded-xl border border-slate-200 space-y-3"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-[#0F2744]">
                              {cm.authorName} · {cm.title}
                            </span>
                            <span className="text-slate-500">
                              {formatIndonesianDate(cm.date)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700">{cm.content}</p>
                          {cm.feedbackAnswers && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-lg bg-slate-50 text-[11px] text-slate-700">
                              <div>
                                <strong>Kesesuaian di rumah:</strong>{' '}
                                {cm.feedbackAnswers.matchesHomeObservation}
                              </div>
                              <div>
                                <strong>Kemudahan stimulasi:</strong>{' '}
                                {cm.feedbackAnswers.stimulationEasyToApply}
                              </div>
                              <div>
                                <strong>Perubahan kemandirian:</strong>{' '}
                                {cm.feedbackAnswers.independenceChangesSeen}
                              </div>
                              <div>
                                <strong>Kendala orang tua:</strong>{' '}
                                {cm.feedbackAnswers.parentObstacles}
                              </div>
                            </div>
                          )}

                          {cm.replies.map((rp) => (
                            <div
                              key={rp.id}
                              className="ml-4 p-3 rounded-lg bg-[#E8F2FC]/60 border border-sky-200 text-xs"
                            >
                              <div className="font-semibold text-[#0F2744]">
                                {rp.authorName} ({rp.authorRole === 'teacher' ? 'Guru' : 'Orang Tua'})
                              </div>
                              <p className="text-slate-700 mt-0.5">{rp.content}</p>
                            </div>
                          ))}

                          <div className="flex items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={replyText[cm.id] || ''}
                              onChange={(e) =>
                                setReplyText((prev) => ({
                                  ...prev,
                                  [cm.id]: e.target.value,
                                }))
                              }
                              placeholder="Tulis tanggapan guru untuk orang tua..."
                              className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                            />
                            <button
                              type="button"
                              onClick={() => handleSendReply(cm.id)}
                              className="px-3.5 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                            >
                              Balas
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Report Create / Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-base text-[#0F2744]">
                {editingReport ? `Edit Laporan: ${editingReport.childName}` : 'Buat Laporan Perkembangan Otomatis'}
              </h3>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Pilih Anak
                </label>
                <select
                  value={childId}
                  disabled={Boolean(editingReport)}
                  onChange={(e) => {
                    setChildId(e.target.value);
                    handleAutoFillForChild(e.target.value, period);
                  }}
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
                  Periode Penilaian
                </label>
                <select
                  value={period}
                  onChange={(e) => {
                    setPeriod(e.target.value);
                    if (!editingReport) {
                      handleAutoFillForChild(childId, e.target.value);
                    }
                  }}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                >
                  {PERIOD_OPTIONS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kemampuan yang Sudah Terlihat (Bahasa positif)
                </label>
                <textarea
                  rows={3}
                  value={strengths}
                  onChange={(e) => setStrengths(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kemampuan yang Masih Perlu Distimulasi
                </label>
                <textarea
                  rows={2}
                  value={needsStimulation}
                  onChange={(e) => setNeedsStimulation(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Rekomendasi Stimulasi di Rumah
                </label>
                <textarea
                  rows={2}
                  value={homeRecommendation}
                  onChange={(e) => setHomeRecommendation(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Guru
                </label>
                <textarea
                  rows={2}
                  value={teacherNotes}
                  onChange={(e) => setTeacherNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveReport('saved')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#0F2744] text-[#0F2744] text-xs font-semibold hover:bg-slate-50"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Laporan
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveReport('sent')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Simpan & Kirim ke Orang Tua
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
