export type UserRole = 'teacher' | 'parent';

export type CategoryCode = 'BB' | 'MB' | 'BSH' | 'BSB';

export type AssistanceLevel =
  | 'Mandiri'
  | 'Petunjuk verbal'
  | 'Contoh atau demonstrasi'
  | 'Bantuan langsung';

export type TeacherMenu =
  | 'beranda'
  | 'data-anak'
  | 'penilaian'
  | 'hasil-penilaian'
  | 'grafik'
  | 'stimulasi'
  | 'anekdot'
  | 'dokumentasi'
  | 'laporan'
  | 'notifikasi'
  | 'pengaturan'
  | 'tentang';

export type ParentMenu =
  | 'beranda'
  | 'profil-anak'
  | 'hasil-penilaian'
  | 'grafik'
  | 'anekdot'
  | 'dokumentasi'
  | 'stimulasi'
  | 'laporan'
  | 'feedback'
  | 'notifikasi'
  | 'pengaturan'
  | 'tentang';

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  title: string;
  avatarUrl: string;
  phone?: string;
  isActive: boolean;
  linkedChildIds?: string[];
}

export interface SchoolSettings {
  schoolName: string;
  npsn: string;
  address: string;
  headmaster: string;
  academicYear: string;
  defaultPeriod: string;
  classes: string[];
  privacyNotice: string;
  notifyAssessment: boolean;
  notifyFeedback: boolean;
}

export interface ChildRecord {
  id: string;
  name: string;
  gender: 'Laki-laki' | 'Perempuan';
  birthPlace: string;
  birthDate: string;
  ageLabel: string;
  groupName: string;
  className: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string;
  accessCode: string;
  accessCodeActive: boolean;
  photoUrl: string;
  photoConsent: boolean;
  photoRestricted: boolean;
  isDemo: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  assessmentStatus?: 'Sudah Dinilai' | 'Draft' | 'Belum Dinilai';
  latestAssessmentDate?: string;
  latestPeriod?: string;
}

export interface AssessmentItemEntry {
  itemNumber: number;
  indicatorId: number;
  isNegative: boolean;
  category: CategoryCode;
  score: number;
  assistanceLevel: AssistanceLevel;
  situation: string;
  activity: string;
  teacherNote: string;
}

export interface IndicatorSummary {
  indicatorId: number;
  indicatorName: string;
  score: number;
  maxScore: number;
  positiveCategory: CategoryCode;
  negativeCategory: CategoryCode;
}

export interface AssessmentRecord {
  id: string;
  childId: string;
  childName?: string;
  childClass?: string;
  teacherId: string;
  teacherName: string;
  observedDate: string;
  period: string;
  status: 'draft' | 'completed';
  items: AssessmentItemEntry[];
  indicatorScores: IndicatorSummary[];
  totalScore: number;
  maxScore: number;
  categoryCounts: Record<CategoryCode, number>;
  dominantAssistance: AssistanceLevel;
  generalNotes: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AnecdotalNote {
  id: string;
  childId: string;
  childName?: string;
  teacherId: string;
  teacherName: string;
  dateTime: string;
  activity: string;
  situation: string;
  observedBehavior: string;
  assistanceLevel: AssistanceLevel;
  interpretation: string;
  followUp: string;
  isDemo: boolean;
  createdAt: string;
}

export interface PhotoDoc {
  id: string;
  childId: string;
  childName?: string;
  teacherId: string;
  teacherName: string;
  activityName: string;
  date: string;
  indicatorId: number;
  indicatorName: string;
  caption: string;
  imageUrl: string;
  isDemo: boolean;
  createdAt: string;
}

export interface StimulationActivity {
  id: string;
  indicatorId: number;
  indicatorName: string;
  title: string;
  goal: string;
  materials: string;
  steps: string[];
  teacherTips: string;
  parentTips: string;
  illustrationKey: string;
}

export interface ChildStimulationRecommendation {
  id: string;
  childId: string;
  childName?: string;
  activityId: string;
  activityTitle?: string;
  indicatorName?: string;
  teacherId: string;
  teacherName: string;
  note: string;
  assignedAt: string;
}

export interface DevelopmentReport {
  id: string;
  childId: string;
  childName?: string;
  assessmentId: string;
  teacherId: string;
  teacherName: string;
  period: string;
  schoolName: string;
  strengths: string;
  needsStimulation: string;
  homeRecommendation: string;
  teacherNotes: string;
  status: 'draft' | 'saved' | 'sent';
  sentAt: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommunicationReply {
  id: string;
  communicationId: string;
  authorId: string;
  authorRole: UserRole;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface FeedbackAnswers {
  matchesHomeObservation: string;
  stimulationEasyToApply: string;
  independenceChangesSeen: string;
  parentObstacles: string;
}

export interface CommunicationItem {
  id: string;
  childId: string;
  childName?: string;
  authorId: string;
  authorRole: UserRole;
  authorName: string;
  type: 'suggestion' | 'report_feedback';
  title: string;
  content: string;
  date: string;
  reportId: string | null;
  feedbackAnswers: FeedbackAnswers | null;
  replies: CommunicationReply[];
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  targetRole: UserRole;
  targetUserId: string | null;
  childId: string | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  linkMenu: string;
  createdAt: string;
}

export interface AuditLogItem {
  id: string;
  userId: string;
  userName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}
