import React, { useState } from 'react';
import { CheckCircle2, MessageSquare, Send } from 'lucide-react';
import type { AuthUser } from '../types/sipena.ts';
import { apiFetch, formatIndonesianDate, type SipenaWorkspaceData } from '../utils/api.ts';

interface FeedbackViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  onRefresh: () => Promise<void>;
}

export const FeedbackView: React.FC<FeedbackViewProps> = ({
  user,
  data,
  onRefresh,
}) => {
  const isParent = user.role === 'parent';
  const [activeTab, setActiveTab] = useState<'suggestion' | 'report_feedback'>(
    'suggestion',
  );
  const [childId, setChildId] = useState(data.children[0]?.id || '');

  // Suggestion form
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  // Report feedback form (4 exact questions)
  const [reportId, setReportId] = useState(data.reports[0]?.id || '');
  const [q1, setQ1] = useState('Ya, sesuai dengan pengamatan di rumah.');
  const [q2, setQ2] = useState('Mudah diterapkan bersama anak.');
  const [q3, setQ3] = useState('');
  const [q4, setQ4] = useState('');
  const [fbTitle, setFbTitle] = useState('Feedback Laporan Perkembangan');
  const [fbContent, setFbContent] = useState('');

  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmitSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!childId) return;
    setSaving(true);
    setSuccessMsg('');
    try {
      await apiFetch('/api/communications', {
        method: 'POST',
        body: JSON.stringify({
          childId,
          type: 'suggestion',
          title,
          content,
          date,
        }),
      });
      await onRefresh();
      setTitle('');
      setContent('');
      setSuccessMsg('Saran berhasil dikirim ke guru kelas.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitReportFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!childId) return;
    setSaving(true);
    setSuccessMsg('');
    try {
      await apiFetch('/api/communications', {
        method: 'POST',
        body: JSON.stringify({
          childId,
          type: 'report_feedback',
          title: fbTitle,
          content: fbContent || q3 || 'Feedback laporan perkembangan anak.',
          date,
          reportId: reportId || undefined,
          feedbackAnswers: {
            matchesHomeObservation: q1,
            stimulationEasyToApply: q2,
            independenceChangesSeen: q3 || '-',
            parentObstacles: q4 || '-',
          },
        }),
      });
      await onRefresh();
      setFbContent('');
      setQ3('');
      setQ4('');
      setSuccessMsg('Feedback laporan berhasil dikirim ke guru.');
    } finally {
      setSaving(false);
    }
  };

  const handleReply = async (commId: string) => {
    const txt = (replyText[commId] || '').trim();
    if (!txt) return;
    await apiFetch(`/api/communications/${commId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ content: txt }),
    });
    setReplyText((prev) => ({ ...prev, [commId]: '' }));
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-2xl p-5">
        <h1 className="font-display text-lg font-bold text-[#0F2744]">
          Saran & Feedback Orang Tua
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Komunikasi dua arah antara orang tua dan guru mengenai kebiasaan anak di rumah, kegiatan
          mandiri, kendala, serta evaluasi laporan perkembangan.
        </p>
      </section>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {isParent && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab('suggestion')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                activeTab === 'suggestion'
                  ? 'bg-[#0F2744] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Kirim Saran Orang Tua
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('report_feedback')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold ${
                activeTab === 'report_feedback'
                  ? 'bg-[#0F2744] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Isi Feedback Laporan
            </button>
          </div>

          {activeTab === 'suggestion' ? (
            <form onSubmit={handleSubmitSuggestion} className="space-y-4">
              <div className="text-xs text-slate-600">
                Topik saran dapat mencakup: kebiasaan anak di rumah, kegiatan mandiri yang dilakukan
                anak, kesulitan yang dialami, perkembangan di rumah, atau usulan kegiatan stimulasi.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Profil Anak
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
                    Judul Saran
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Kebiasaan memakai sepatu di rumah"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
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
                  Isi Saran / Pengamatan Orang Tua
                </label>
                <textarea
                  rows={3}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Tuliskan kebiasaan mandiri, perkembangan, kesulitan, atau usulan kegiatan stimulasi..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C]"
                >
                  <Send className="w-4 h-4" />
                  {saving ? 'Mengirim...' : 'Kirim Saran ke Guru'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmitReportFeedback} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pilih Laporan Terkait
                  </label>
                  <select
                    value={reportId}
                    onChange={(e) => setReportId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">Umum / Semua Laporan</option>
                    {data.reports.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.childName} — {r.period}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Judul Tanggapan
                  </label>
                  <input
                    type="text"
                    required
                    value={fbTitle}
                    onChange={(e) => setFbTitle(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    1. Apakah hasil perkembangan sesuai dengan pengamatan di rumah?
                  </label>
                  <select
                    value={q1}
                    onChange={(e) => setQ1(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Ya, sangat sesuai dengan pengamatan kami di rumah.">
                      Ya, sangat sesuai dengan pengamatan di rumah
                    </option>
                    <option value="Sebagian besar sesuai, ada beberapa perbedaan situasi.">
                      Sebagian besar sesuai
                    </option>
                    <option value="Berbeda dengan kebiasaan anak saat di rumah.">
                      Berbeda dengan pengamatan di rumah
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    2. Apakah stimulasi yang diberikan mudah diterapkan?
                  </label>
                  <select
                    value={q2}
                    onChange={(e) => setQ2(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="Mudah diterapkan bersama anak.">
                      Mudah diterapkan
                    </option>
                    <option value="Cukup mudah diterapkan dengan penyesuaian waktu.">
                      Cukup mudah diterapkan
                    </option>
                    <option value="Memerlukan panduan tambahan dari guru.">
                      Memerlukan panduan tambahan
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    3. Apakah ada perubahan kemandirian anak?
                  </label>
                  <input
                    type="text"
                    required
                    value={q3}
                    onChange={(e) => setQ3(e.target.value)}
                    placeholder="Contoh: Anak mulai mau merapikan tas sendiri"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    4. Apa kendala yang dialami orang tua?
                  </label>
                  <input
                    type="text"
                    value={q4}
                    onChange={(e) => setQ4(e.target.value)}
                    placeholder="Contoh: Keterbatasan waktu saat pagi hari"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Tambahan Orang Tua
                </label>
                <textarea
                  rows={2}
                  value={fbContent}
                  onChange={(e) => setFbContent(e.target.value)}
                  placeholder="Catatan tambahan untuk guru..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                >
                  <Send className="w-4 h-4" />
                  {saving ? 'Mengirim...' : 'Kirim Feedback Laporan'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* Communication History */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="font-display font-bold text-sm text-[#0F2744] flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#0F2744]" />
          Riwayat Komunikasi Orang Tua & Guru ({data.communications.length})
        </h2>

        {data.communications.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada riwayat komunikasi.</p>
        ) : (
          <div className="space-y-4">
            {data.communications.map((cm) => (
              <div key={cm.id} className="p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-[#0F2744]">{cm.title}</span>
                    <span className="text-slate-500 ml-2">
                      · {cm.childName} · Oleh {cm.authorName}
                    </span>
                  </div>
                  <span className="text-slate-500">
                    {cm.type === 'report_feedback' ? 'Feedback Laporan' : 'Saran'} ·{' '}
                    {formatIndonesianDate(cm.date)}
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">{cm.content}</p>

                {cm.feedbackAnswers && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px] text-slate-700">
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
                      <strong>Kendala orang tua:</strong> {cm.feedbackAnswers.parentObstacles}
                    </div>
                  </div>
                )}

                {cm.replies.map((rp) => (
                  <div
                    key={rp.id}
                    className="ml-4 p-3 rounded-xl bg-[#E8F2FC]/60 border border-sky-200 text-xs"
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
                      setReplyText((prev) => ({ ...prev, [cm.id]: e.target.value }))
                    }
                    placeholder="Tulis balasan..."
                    className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => handleReply(cm.id)}
                    className="px-3.5 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
                  >
                    Balas
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
