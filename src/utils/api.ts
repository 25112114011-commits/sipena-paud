import type {
  AnecdotalNote,
  AssessmentRecord,
  AuditLogItem,
  AuthUser,
  ChildRecord,
  ChildStimulationRecommendation,
  CommunicationItem,
  DevelopmentReport,
  NotificationItem,
  PhotoDoc,
  SchoolSettings,
  StimulationActivity,
} from '../types/sipena.ts';

let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status}).`);
  }
  return data;
}

export function formatIndonesianDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatIndonesianDateTime(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Ukuran berkas foto maksimal 4 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

export interface SipenaWorkspaceData {
  children: ChildRecord[];
  assessments: AssessmentRecord[];
  anecdotes: AnecdotalNote[];
  photos: PhotoDoc[];
  activities: StimulationActivity[];
  recommendations: ChildStimulationRecommendation[];
  reports: DevelopmentReport[];
  communications: CommunicationItem[];
  notifications: NotificationItem[];
  teachers: AuthUser[];
  auditLogs: AuditLogItem[];
  schoolSettings: SchoolSettings;
}
