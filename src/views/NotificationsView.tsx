import React, { useState } from 'react';
import {
  ArrowRight,
  Bell,
  CheckCheck,
  CheckCircle2,
  MessageSquare,
  Send,
} from 'lucide-react';
import type {
  AuthUser,
  NotificationItem,
  ParentMenu,
  TeacherMenu,
} from '../types/sipena.ts';
import {
  apiFetch,
  formatIndonesianDate,
  formatIndonesianDateTime,
  type SipenaWorkspaceData,
} from '../utils/api.ts';

interface NotificationsViewProps {
  user: AuthUser;
  data: SipenaWorkspaceData;
  notifications: NotificationItem[];
  onRefresh: () => Promise<void>;
  onNavigate: (menu: TeacherMenu | ParentMenu) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  user,
  data,
  notifications,
  onRefresh,
  onNavigate,
}) => {
  const isParent = user.role === 'parent';
  const [filter, setFilter] = useState<'ALL' | 'UNREAD' | 'FEEDBACK'>('ALL');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  // Quick parent feedback form directly inside Notifications
  const [fbChildId, setFbChildId] = useState(data.children[0]?.id || '');
  const [fbType, setFbType] = useState<'suggestion' | 'report_feedback'>(
    'report_feedback',
  );
  const [fbTitle, setFbTitle] = useState('');
  const [fbContent, setFbContent] = useState('');
  const [submittingFb, setSubmittingFb] = useState(false);
  const [fbSuccess, setFbSuccess] = useState('');

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isFeedbackNotif = (n: NotificationItem) =>
    n.type === 'feedback' || n.type === 'suggestion' || n.type === 'reply';

  const feedbackNotifCount = notifications.filter(isFeedbackNotif).length;

  const list = notifications.filter((n) => {
    if (filter === 'UNREAD') return !n.isRead;
    if (filter === 'FEEDBACK') return isFeedbackNotif(n);
    return true;
  });

  const handleMarkRead = async (n: NotificationItem, navigateAfter = false) => {
    if (!n.isRead) {
      await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PUT' });
      await onRefresh();
    }
    if (navigateAfter && n.linkMenu) {
      onNavigate(n.linkMenu as TeacherMenu | ParentMenu);
    }
  };

  const handleMarkAllRead = async () => {
    await apiFetch('/api/notifications/read-all', { method: 'PUT' });
    await onRefresh();
  };

  const handleSendReply = async (commId: string, notifId?: string) => {
    const content = (replyDrafts[commId] || '').trim();
    if (!content) return;
    setSendingReplyId(commId);
    try {
      await apiFetch(`/api/communications/${commId}/reply`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      if (notifId) {
        await apiFetch(`/api/notifications/${notifId}/read`, { method: 'PUT' });
      }
      setReplyDrafts((prev) => ({ ...prev, [commId]: '' }));
      await onRefresh();
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleQuickFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbChildId || !fbTitle.trim() || !fbContent.trim()) return;
    setSubmittingFb(true);
    setFbSuccess('');
    try {
      await apiFetch('/api/communications', {
        method: 'POST',
        body: JSON.stringify({
          childId: fbChildId,
          type: fbType,
          title: fbTitle,
          content: fbContent,
          date: new Date().toISOString().slice(0, 10),
        }),
      });
      setFbTitle('');
      setFbContent('');
      setFbSuccess('Feedback berhasil dikirim dan masuk ke notifikasi guru.');
      await onRefresh();
    } finally {
      setSubmittingFb(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#0F2744]">
            Pusat Notifikasi & Feedback
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {unreadCount} notifikasi belum dibaca · {data.communications.length} riwayat saran &
            feedback terintegrasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              filter === 'ALL'
                ? 'bg-[#0F2744] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Semua ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('UNREAD')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              filter === 'UNREAD'
                ? 'bg-[#0F2744] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Belum Dibaca ({unreadCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('FEEDBACK')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
              filter === 'FEEDBACK'
                ? 'bg-[#0F2744] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Feedback & Saran ({feedbackNotifCount})
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-[#0F2744] hover:bg-slate-50"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              Tandai Semua Dibaca
            </button>
          )}
        </div>
      </section>

      {/* Notifications List with Embedded Feedback Details */}
      <section className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
        {list.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 space-y-2">
            <Bell className="w-7 h-7 text-slate-300 mx-auto" />
            <p>Tidak ada notifikasi pada kategori ini.</p>
          </div>
        ) : (
          list.map((n) => {
            const linkedComms = isFeedbackNotif(n)
              ? data.communications.filter((c) =>
                  n.childId ? c.childId === n.childId : true,
                )
              : [];
            const latestComm = linkedComms[0];

            return (
              <div
                key={n.id}
                className={`p-4 sm:p-5 space-y-3 transition-colors ${
                  n.isRead ? 'bg-white' : 'bg-[#E8F2FC]/40'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        n.isRead ? 'text-slate-300' : 'text-[#EA580C]'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-bold text-[#0F2744]">{n.title}</div>
                      <p className="text-xs text-slate-700 mt-0.5">{n.message}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-start">
                    <span className="text-[11px] font-mono text-slate-500">
                      {formatIndonesianDateTime(n.createdAt)}
                    </span>
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n, false)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Tandai Dibaca
                      </button>
                    )}
                    {n.linkMenu && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(n, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0F2744] text-white text-[11px] font-semibold hover:bg-[#16325B]"
                      >
                        <span>Buka</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Feedback Content inside Feedback Notification */}
                {latestComm && (
                  <div className="ml-7 p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F2744] flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-[#EA580C]" />
                        {latestComm.authorName} · {latestComm.title} ({latestComm.childName})
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {formatIndonesianDate(latestComm.date)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {latestComm.content}
                    </p>

                    {latestComm.feedbackAnswers && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg bg-slate-50 text-[11px] text-slate-700">
                        <div>
                          <strong>Kesesuaian di rumah:</strong>{' '}
                          {latestComm.feedbackAnswers.matchesHomeObservation}
                        </div>
                        <div>
                          <strong>Kemudahan stimulasi:</strong>{' '}
                          {latestComm.feedbackAnswers.stimulationEasyToApply}
                        </div>
                        <div>
                          <strong>Perubahan kemandirian:</strong>{' '}
                          {latestComm.feedbackAnswers.independenceChangesSeen}
                        </div>
                        <div>
                          <strong>Kendala orang tua:</strong>{' '}
                          {latestComm.feedbackAnswers.parentObstacles}
                        </div>
                      </div>
                    )}

                    {latestComm.replies.map((rp) => (
                      <div
                        key={rp.id}
                        className="p-2.5 rounded-lg bg-[#E8F2FC]/60 border border-sky-200 text-xs"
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
                        value={replyDrafts[latestComm.id] || ''}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [latestComm.id]: e.target.value,
                          }))
                        }
                        placeholder={
                          isParent
                            ? 'Tulis balasan Anda untuk guru...'
                            : 'Tulis tanggapan atau balasan langsung untuk orang tua...'
                        }
                        className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
                      />
                      <button
                        type="button"
                        disabled={sendingReplyId === latestComm.id}
                        onClick={() => handleSendReply(latestComm.id, n.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B] disabled:opacity-60"
                      >
                        <Send className="w-3 h-3" />
                        Balas
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Integrated Feedback & Suggestion Box inside Notifications */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="font-display font-bold text-base text-[#0F2744] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#EA580C]" />
              Feedback & Saran Orang Tua Terkini ({data.communications.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isParent
                ? 'Kirim feedback atau saran langsung dari halaman notifikasi maupun pantau balasan guru.'
                : 'Baca dan balas saran serta feedback orang tua langsung dari pusat notifikasi.'}
            </p>
          </div>
          {isParent && (
            <button
              type="button"
              onClick={() => onNavigate('feedback')}
              className="text-xs font-semibold text-[#0F2744] hover:underline whitespace-nowrap"
            >
              Buka Formulir Feedback Lengkap
            </button>
          )}
        </div>

        {isParent && data.children.length > 0 && (
          <form
            onSubmit={handleQuickFeedbackSubmit}
            className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <div className="text-xs font-bold text-[#0F2744]">
              Kirim Feedback / Saran Cepat ke Guru
            </div>
            {fbSuccess && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                {fbSuccess}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={fbChildId}
                onChange={(e) => setFbChildId(e.target.value)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                {data.children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={fbType}
                onChange={(e) =>
                  setFbType(e.target.value as 'suggestion' | 'report_feedback')
                }
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              >
                <option value="report_feedback">Feedback Laporan</option>
                <option value="suggestion">Saran / Perkembangan di Rumah</option>
              </select>
              <input
                type="text"
                required
                value={fbTitle}
                onChange={(e) => setFbTitle(e.target.value)}
                placeholder="Judul feedback atau saran..."
                className="px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={fbContent}
                onChange={(e) => setFbContent(e.target.value)}
                placeholder="Tuliskan tanggapan atau saran Anda untuk guru..."
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-xl bg-white"
              />
              <button
                type="submit"
                disabled={submittingFb}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-semibold hover:bg-[#C2410C] whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                {submittingFb ? 'Mengirim...' : 'Kirim Feedback'}
              </button>
            </div>
          </form>
        )}

        {data.communications.length === 0 ? (
          <p className="text-xs text-slate-500">Belum ada feedback orang tua.</p>
        ) : (
          <div className="space-y-3">
            {data.communications.map((cm) => (
              <div
                key={cm.id}
                className="p-4 rounded-xl border border-slate-200 space-y-2.5"
              >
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-[11px] text-slate-700">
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
                    className="ml-4 p-2.5 rounded-lg bg-[#E8F2FC]/60 border border-sky-200 text-xs"
                  >
                    <span className="font-semibold text-[#0F2744]">
                      {rp.authorName}:{' '}
                    </span>
                    <span className="text-slate-700">{rp.content}</span>
                  </div>
                ))}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={replyDrafts[cm.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [cm.id]: e.target.value }))
                    }
                    placeholder="Tulis balasan langsung..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
                  />
                  <button
                    type="button"
                    disabled={sendingReplyId === cm.id}
                    onClick={() => handleSendReply(cm.id)}
                    className="px-3.5 py-1.5 rounded-xl bg-[#0F2744] text-white text-xs font-semibold hover:bg-[#16325B]"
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
