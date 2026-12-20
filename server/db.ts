import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  computeAssessmentSummary,
  INDICATORS,
  OBSERVATION_ITEMS,
} from '../src/data/instrument.ts';
import type {
  AssessmentItemEntry,
  AssistanceLevel,
  CategoryCode,
} from '../src/types/sipena.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'sipena.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHash] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHash, 'hex');
  if (derived.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derived, originalBuf);
}

export function initSchema(): void {
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT NOT NULL CHECK(role IN ('teacher', 'parent')),
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      avatar_url TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      reset_code_hash TEXT,
      reset_code_expires INTEGER,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS children (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      gender TEXT NOT NULL CHECK(gender IN ('Laki-laki', 'Perempuan')),
      birth_place TEXT NOT NULL DEFAULT '',
      birth_date TEXT NOT NULL DEFAULT '',
      age_label TEXT NOT NULL,
      group_name TEXT NOT NULL DEFAULT 'B',
      class_name TEXT NOT NULL DEFAULT 'B1',
      parent_name TEXT NOT NULL,
      parent_email TEXT NOT NULL DEFAULT '',
      parent_phone TEXT NOT NULL DEFAULT '',
      access_code TEXT NOT NULL UNIQUE,
      access_code_active INTEGER NOT NULL DEFAULT 1,
      photo_url TEXT NOT NULL DEFAULT '',
      photo_consent INTEGER NOT NULL DEFAULT 1,
      photo_restricted INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_by TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS parent_child_links (
      id TEXT PRIMARY KEY,
      parent_user_id TEXT NOT NULL,
      child_id TEXT NOT NULL,
      linked_at TEXT NOT NULL,
      UNIQUE(parent_user_id, child_id)
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      observed_date TEXT NOT NULL,
      period TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('draft', 'completed')),
      items_json TEXT NOT NULL,
      indicator_scores_json TEXT NOT NULL,
      total_score INTEGER NOT NULL,
      max_score INTEGER NOT NULL,
      category_counts_json TEXT NOT NULL,
      dominant_assistance TEXT NOT NULL,
      general_notes TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS anecdotal_notes (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      date_time TEXT NOT NULL,
      activity TEXT NOT NULL,
      situation TEXT NOT NULL,
      observed_behavior TEXT NOT NULL,
      assistance_level TEXT NOT NULL,
      interpretation TEXT NOT NULL,
      follow_up TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS photo_docs (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      activity_name TEXT NOT NULL,
      date TEXT NOT NULL,
      indicator_id INTEGER NOT NULL,
      indicator_name TEXT NOT NULL,
      caption TEXT NOT NULL,
      image_url TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stimulation_activities (
      id TEXT PRIMARY KEY,
      indicator_id INTEGER NOT NULL,
      indicator_name TEXT NOT NULL,
      title TEXT NOT NULL,
      goal TEXT NOT NULL,
      materials TEXT NOT NULL,
      steps_json TEXT NOT NULL,
      teacher_tips TEXT NOT NULL,
      parent_tips TEXT NOT NULL,
      illustration_key TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS child_stimulations (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      activity_id TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      assigned_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      assessment_id TEXT NOT NULL DEFAULT '',
      teacher_id TEXT NOT NULL,
      teacher_name TEXT NOT NULL,
      period TEXT NOT NULL,
      school_name TEXT NOT NULL,
      strengths TEXT NOT NULL,
      needs_stimulation TEXT NOT NULL,
      home_recommendation TEXT NOT NULL,
      teacher_notes TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('draft', 'saved', 'sent')),
      sent_at TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS communications (
      id TEXT PRIMARY KEY,
      child_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_role TEXT NOT NULL CHECK(author_role IN ('parent', 'teacher')),
      author_name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('suggestion', 'report_feedback')),
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      date TEXT NOT NULL,
      report_id TEXT,
      feedback_answers_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS communication_replies (
      id TEXT PRIMARY KEY,
      communication_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      author_role TEXT NOT NULL CHECK(author_role IN ('parent', 'teacher')),
      author_name TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      target_role TEXT NOT NULL CHECK(target_role IN ('teacher', 'parent')),
      target_user_id TEXT,
      child_id TEXT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      link_menu TEXT NOT NULL DEFAULT 'beranda',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

function buildItemsFromCategories(
  categories: CategoryCode[],
  assistances: AssistanceLevel[],
  situations: string[],
  activities: string[],
  notes: string[],
): AssessmentItemEntry[] {
  return OBSERVATION_ITEMS.map((def, idx) => ({
    itemNumber: def.itemNumber,
    indicatorId: def.indicatorId,
    isNegative: def.isNegative,
    category: categories[idx] ?? 'MB',
    score: 0,
    assistanceLevel: assistances[idx] ?? 'Petunjuk verbal',
    situation: situations[idx] ?? 'Kegiatan rutin kelas pagi',
    activity: activities[idx] ?? 'Aktivitas bermain dan belajar kelompok B1',
    teacherNote: notes[idx] ?? '',
  }));
}

export function seedInitialData(): void {
  const existingTeachers = db
    .prepare(`SELECT COUNT(*) as cnt FROM users WHERE role = 'teacher'`)
    .get() as { cnt: number };

  if (existingTeachers.cnt > 0) {
    return;
  }

  const now = '2026-12-07T08:00:00.000Z';

  // 1. School settings
  const defaultSchoolSettings = {
    schoolName: 'TK Negeri Pembina Harapan Bangsa',
    npsn: '20561842',
    address: 'Jl. Pendidikan No. 18, Surabaya, Jawa Timur',
    headmaster: 'Dra. Hj. Ratna Kusuma, M.Pd.',
    academicYear: '2026/2027',
    defaultPeriod: 'Semester 1 — Akhir (November–Desember)',
    classes: ['B1', 'B2', 'B3'],
    privacyNotice:
      'Data perkembangan anak, catatan anekdot, dan dokumentasi foto hanya dapat diakses oleh guru berwenang dan orang tua yang terhubung dengan kode akses unik anak.',
    notifyAssessment: true,
    notifyFeedback: true,
  };

  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`).run(
    'school_settings',
    JSON.stringify(defaultSchoolSettings),
  );

  // 2. Seed 3 Teacher accounts
  const teachers = [
    {
      id: 'teacher-1',
      name: 'Agni Pratistha Ramadhani',
      email: 'agni.pratistha@sipena.id',
      pass: 'GuruSIPENA01!',
      title: 'Guru Kelompok B',
      phone: '0812-3001-1101',
    },
    {
      id: 'teacher-2',
      name: 'Marsya Nabila Syafiya',
      email: 'marsya.nabila@sipena.id',
      pass: 'GuruSIPENA02!',
      title: 'Guru Kelompok B',
      phone: '0812-3002-1102',
    },
    {
      id: 'teacher-3',
      name: 'Nuraini Chandra Dewi',
      email: 'nuraini.chandra@sipena.id',
      pass: 'GuruSIPENA03!',
      title: 'Guru Kelompok B',
      phone: '0812-3003-1103',
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (id, role, name, email, password_hash, title, avatar_url, phone, is_active, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const t of teachers) {
    insertUser.run(
      t.id,
      'teacher',
      t.name,
      t.email,
      hashPassword(t.pass),
      t.title,
      '',
      t.phone,
      now,
      now,
    );
  }

  // Seed Demo Parent account for Aisyah Putri (Bima & Citra can be activated using SIP-BIMA02 / SIP-CITRA03)
  insertUser.run(
    'parent-1',
    'parent',
    'Salsa Dwi Aprilia Arum',
    'salsa.ortu@sipena.id',
    hashPassword('OrtuSIPENA01!'),
    'Orang Tua / Wali Murid',
    '',
    '0812-3456-7801',
    now,
    now,
  );

  // 3. Seed 2 Demo Children: Aisyah Putri & Bima Pratama
  const insertChild = db.prepare(`
    INSERT INTO children (
      id, name, gender, birth_place, birth_date, age_label, group_name, class_name,
      parent_name, parent_email, parent_phone, access_code, access_code_active,
      photo_url, photo_consent, photo_restricted, is_demo, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, 0, 1, ?, ?, ?)
  `);

  insertChild.run(
    'child-aisyah',
    'Aisyah Putri',
    'Perempuan',
    'Surabaya',
    '2021-04-14',
    '5 tahun 8 bulan',
    'B',
    'B1',
    'Salsa Dwi Aprilia Arum',
    'salsa.ortu@sipena.id',
    '0812-3456-7801',
    'SIP-AISYAH01',
    '/src/assets/images/demo_avatar_aisyah_1796701055140.jpg',
    'Agni Pratistha Ramadhani',
    now,
    now,
  );

  insertChild.run(
    'child-bima',
    'Bima Pratama',
    'Laki-laki',
    'Surabaya',
    '2020-12-02',
    '6 tahun',
    'B',
    'B1',
    'Aprilia Nur Alifah',
    'aprilia.ortu@sipena.id',
    '0813-9876-5402',
    'SIP-BIMA02',
    '/src/assets/images/demo_avatar_bima_1796701054637.jpg',
    'Marsya Nabila Syafiya',
    now,
    now,
  );

  db.prepare(`
    INSERT INTO parent_child_links (id, parent_user_id, child_id, linked_at)
    VALUES (?, ?, ?, ?)
  `).run('link-1', 'parent-1', 'child-aisyah', now);

  // 4. Seed exact assessments (Current period + Prior period for comparison charts)
  const insertAssessment = db.prepare(`
    INSERT INTO assessments (
      id, child_id, teacher_id, teacher_name, observed_date, period, status,
      items_json, indicator_scores_json, total_score, max_score, category_counts_json,
      dominant_assistance, general_notes, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  // Aisyah prior period (Tengah Semester)
  const aisyahPriorCats: CategoryCode[] = [
    'MB', 'MB', 'MB', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH',
    'MB', 'MB', 'MB', 'MB', 'BB', 'BSH', 'BB', 'MB', 'BB',
  ];
  const aisyahPriorAssist: AssistanceLevel[] = Array(18).fill('Contoh atau demonstrasi');
  const aisyahPriorItems = buildItemsFromCategories(
    aisyahPriorCats,
    aisyahPriorAssist,
    Array(18).fill('Observasi awal kegiatan sentra'),
    Array(18).fill('Latihan kemandirian rutin harian'),
    Array(18).fill('Mulai menunjukkan respons positif saat didampingi.'),
  );
  const aisyahPriorSummary = computeAssessmentSummary(aisyahPriorItems);
  insertAssessment.run(
    'assess-aisyah-1',
    'child-aisyah',
    'teacher-1',
    'Agni Pratistha Ramadhani',
    '2026-09-24',
    'Semester 1 — Tengah (September–Oktober)',
    'completed',
    JSON.stringify(aisyahPriorSummary.normalizedItems),
    JSON.stringify(aisyahPriorSummary.indicatorScores),
    aisyahPriorSummary.totalScore,
    aisyahPriorSummary.maxScore,
    JSON.stringify(aisyahPriorSummary.categoryCounts),
    aisyahPriorSummary.dominantAssistance,
    'Data demonstrasi periode awal: Aisyah mulai terbiasa mengikuti petunjuk guru namun masih perlu pendampingan langsung saat memulai kegiatan baru.',
    '2026-09-24T10:00:00.000Z',
    '2026-09-24T10:00:00.000Z',
  );

  // Aisyah main/latest assessment (EXACT TABLE FROM SECTION 9)
  const aisyahMainCats: CategoryCode[] = [
    'BSH', // 1. Memakai sepatu sendiri
    'MB',  // 2. Menunggu bantuan guru (N)
    'BSH', // 3. Menyelesaikan tugas
    'MB',  // 4. Meninggalkan tugas (N)
    'BSB', // 5. Memulai kegiatan setelah petunjuk
    'MB',  // 6. Tidak mencoba memulai kegiatan (N)
    'BSH', // 7. Mencuci tangan sesuai urutan
    'MB',  // 8. Menunggu bantuan aktivitas (N)
    'BSB', // 9. Mengembalikan mainan
    'MB',  // 10. Meninggalkan mainan berserakan (N)
    'BSH', // 11. Mengikuti aturan kegiatan
    'MB',  // 12. Mengabaikan aturan (N)
    'MB',  // 13. Memulai kegiatan secara mandiri
    'MB',  // 14. Menunggu perintah langsung (N)
    'BSB', // 15. Mencoba kegiatan baru
    'MB',  // 16. Menghindari kegiatan baru (N)
    'BSH', // 17. Memilih kegiatan
    'MB',  // 18. Menyerahkan pilihan kepada guru (N)
  ];
  const aisyahMainAssist: AssistanceLevel[] = [
    'Mandiri', 'Petunjuk verbal', 'Mandiri', 'Petunjuk verbal',
    'Mandiri', 'Petunjuk verbal', 'Mandiri', 'Contoh atau demonstrasi',
    'Mandiri', 'Petunjuk verbal', 'Mandiri', 'Petunjuk verbal',
    'Petunjuk verbal', 'Contoh atau demonstrasi', 'Mandiri', 'Petunjuk verbal',
    'Petunjuk verbal', 'Petunjuk verbal',
  ];
  const aisyahMainSituations = [
    'Kedatangan pagi di rak sepatu kelas B1',
    'Transisi sebelum kegiatan berbaris',
    'Kegiatan menyusun balok pola di meja sentra',
    'Penyelesaian lembar aktivitas menggunting',
    'Pembukaan sentra persiapan',
    'Transisi tugas kelompok kecil',
    'Waktu makan bekal bersama',
    'Kebiasaan merapikan serbet dan botol minum',
    'Akhir sesi bermain bebas di sudut balok',
    'Pemberesan area bermain peran',
    'Permainan lingkaran bersama teman sekelas',
    'Antrean mencuci tangan sebelum makan',
    'Waktu memilih aktivitas pagi',
    'Kegiatan mewarnai bebas',
    'Pengenalan alat musik angklung mini',
    'Percobaan sains sederhana mencampur warna',
    'Pemilihan sudut main favorit',
    'Pemilihan buku cerita sebelum pulang',
  ];
  const aisyahMainNotes = [
    'Memakai sepatu ber-perekat secara mandiri dengan rapi.',
    'Sesekali menoleh ke guru saat melepas jaket.',
    'Menyelesaikan rangkaian tugas kolase hingga tuntas.',
    'Perlu pengingat verbal agar menyelesaikan bagian akhir.',
    'Langsung mengambil alat kerja begitu petunjuk selesai.',
    'Tampak ragu pada tugas baru sebelum mendapat dorongan.',
    'Mengikuti 5 langkah cuci tangan berurutan.',
    'Masih menunggu arahan saat membuka tutup kotak bekal.',
    'Mengembalikan wadah balok ke rak sesuai label gambar.',
    'Kadang lupa membereskan potongan kertas di dekat kursi.',
    'Mengikuti giliran bermain dengan tertib.',
    'Sesekali diingatkan untuk menjaga jarak antrean.',
    'Membutuhkan pertanyaan pemantik untuk mulai beraktivitas.',
    'Menunggu isyarat guru sebelum mengambil krayon.',
    'Antusias mencoba alat baru bersama teman.',
    'Masih berhati-hati bila kegiatan tampak asing.',
    'Dapat memilih sudut main saat diberi dua opsi konkret.',
    'Sering berkata "terserah Bu Guru" bila pilihan terlalu banyak.',
  ];
  const aisyahMainItems = buildItemsFromCategories(
    aisyahMainCats,
    aisyahMainAssist,
    aisyahMainSituations,
    Array(18).fill('Observasi Kemandirian Kelompok B1'),
    aisyahMainNotes,
  );
  const aisyahMainSummary = computeAssessmentSummary(aisyahMainItems);
  insertAssessment.run(
    'assess-aisyah-2',
    'child-aisyah',
    'teacher-1',
    'Agni Pratistha Ramadhani',
    '2026-12-03',
    'Semester 1 — Akhir (November–Desember)',
    'completed',
    JSON.stringify(aisyahMainSummary.normalizedItems),
    JSON.stringify(aisyahMainSummary.indicatorScores),
    aisyahMainSummary.totalScore,
    aisyahMainSummary.maxScore,
    JSON.stringify(aisyahMainSummary.categoryCounts),
    aisyahMainSummary.dominantAssistance,
    'Aisyah sudah menunjukkan kemampuan mandiri pada beberapa kegiatan. Ia mampu mengikuti petunjuk, menyelesaikan tugas, mengembalikan mainan, dan mencoba kegiatan baru. Namun, ia masih membutuhkan dorongan dalam memulai kegiatan secara mandiri, membangun kebiasaan, serta menentukan pilihan tanpa terlalu bergantung pada arahan guru.',
    '2026-12-03T11:30:00.000Z',
    '2026-12-03T11:30:00.000Z',
  );

  // Bima prior period (Tengah Semester)
  const bimaPriorCats: CategoryCode[] = [
    'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB',
    'BB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB',
  ];
  const bimaPriorAssist: AssistanceLevel[] = Array(18).fill('Petunjuk verbal');
  const bimaPriorItems = buildItemsFromCategories(
    bimaPriorCats,
    bimaPriorAssist,
    Array(18).fill('Observasi rutin sentra balok & bermain'),
    Array(18).fill('Aktivitas harian kelompok B1'),
    Array(18).fill('Menunjukkan keaktifan fisik yang baik, perlu pembiasaan merapikan alat.'),
  );
  const bimaPriorSummary = computeAssessmentSummary(bimaPriorItems);
  insertAssessment.run(
    'assess-bima-1',
    'child-bima',
    'teacher-2',
    'Marsya Nabila Syafiya',
    '2026-09-25',
    'Semester 1 — Tengah (September–Oktober)',
    'completed',
    JSON.stringify(bimaPriorSummary.normalizedItems),
    JSON.stringify(bimaPriorSummary.indicatorScores),
    bimaPriorSummary.totalScore,
    bimaPriorSummary.maxScore,
    JSON.stringify(bimaPriorSummary.categoryCounts),
    bimaPriorSummary.dominantAssistance,
    'Data demonstrasi periode awal: Bima aktif dalam kegiatan motorik dan tugas individu, masih perlu penguatan dalam merapikan mainan dan keberanian mencoba kegiatan baru.',
    '2026-09-25T10:15:00.000Z',
    '2026-09-25T10:15:00.000Z',
  );

  // Bima main/latest assessment (EXACT TABLE FROM SECTION 9)
  const bimaMainCats: CategoryCode[] = [
    'BSB', // 1. Memakai sepatu sendiri
    'BSH', // 2. Menunggu bantuan guru (N)
    'BSB', // 3. Menyelesaikan tugas
    'BSH', // 4. Meninggalkan tugas (N)
    'BSH', // 5. Memulai kegiatan setelah petunjuk
    'BSH', // 6. Tidak mencoba memulai kegiatan (N)
    'BSB', // 7. Mencuci tangan sesuai urutan
    'BSH', // 8. Menunggu bantuan aktivitas (N)
    'BSH', // 9. Mengembalikan mainan
    'MB',  // 10. Meninggalkan mainan berserakan (N)
    'BSB', // 11. Mengikuti aturan kegiatan
    'BSH', // 12. Mengabaikan aturan (N)
    'BSB', // 13. Memulai kegiatan secara mandiri
    'BSH', // 14. Menunggu perintah langsung (N)
    'BSH', // 15. Mencoba kegiatan baru
    'MB',  // 16. Menghindari kegiatan baru (N)
    'BSB', // 17. Memilih kegiatan
    'BSH', // 18. Menyerahkan pilihan kepada guru (N)
  ];
  const bimaMainAssist: AssistanceLevel[] = [
    'Mandiri', 'Mandiri', 'Mandiri', 'Mandiri',
    'Mandiri', 'Mandiri', 'Mandiri', 'Mandiri',
    'Petunjuk verbal', 'Petunjuk verbal', 'Mandiri', 'Mandiri',
    'Mandiri', 'Mandiri', 'Petunjuk verbal', 'Contoh atau demonstrasi',
    'Mandiri', 'Mandiri',
  ];
  const bimaMainSituations = [
    'Kedatangan pagi di teras kelas B1',
    'Persiapan kegiatan olahraga pagi',
    'Menyelesaikan puzzle kayu 16 keping',
    'Menyelesaikan gambar bertema keluarga',
    'Instruksi awal sentra seni',
    'Transisi ke meja kegiatan berhitung',
    'Sebelum makan snack pagi',
    'Menata perlengkapan botol dan tas sendiri',
    'Akhir waktu bermain di area konstruksi',
    'Selesai bermain mobil-mobilan di karpet',
    'Permainan estafet kelompok kecil',
    'Diskusi aturan kelas pagi hari',
    'Membuka kegiatan pagi dengan kartu tugas',
    'Pengambilan alat tulis di loker masing-masing',
    'Eksperimen melipat origami bentuk perahu',
    'Tantangan kegiatan melukis dengan kuas besar',
    'Memilih sentra bermain utama',
    'Memilih peran dalam drama kelompok',
  ];
  const bimaMainNotes = [
    'Memakai sepatu bertali dan merapikan ke rak secara konsisten.',
    'Langsung melakukan aktivitas rutin tanpa menunggu dibantu.',
    'Fokus menyelesaikan puzzle hingga keping terakhir.',
    'Menuntaskan pekerjaan sebelum berpindah tempat.',
    'Cepat memahami petunjuk satu hingga dua tahap.',
    'Segera memulai tugas setelah mendengarkan arahan.',
    'Mencuci tangan dengan sabun dan mengeringkannya dengan tertib.',
    'Mandiri menyiapkan perlengkapan makan sendiri.',
    'Merapikan sebagian besar balok saat diingatkan waktu beres-beres.',
    'Kadang meninggalkan beberapa balok di karpet saat terburu-buru berpindah.',
    'Konsisten mematuhi aturan giliran permainan.',
    'Mengingatkan teman untuk antre dengan sopan.',
    'Berinisiatif mengambil bahan kegiatan yang sudah dikenalnya.',
    'Tidak bergantung pada perintah berulang.',
    'Bersedia mencoba origami setelah melihat contoh teman.',
    'Tampak ragu dan memilih mengamati dulu saat ada kegiatan seni yang benar-benar baru.',
    'Menentukan pilihan sentra dengan tegas dan percaya diri.',
    'Mampu menyampaikan pilihan sendiri tanpa bergantung pada guru.',
  ];
  const bimaMainItems = buildItemsFromCategories(
    bimaMainCats,
    bimaMainAssist,
    bimaMainSituations,
    Array(18).fill('Observasi Kemandirian Kelompok B1'),
    bimaMainNotes,
  );
  const bimaMainSummary = computeAssessmentSummary(bimaMainItems);
  insertAssessment.run(
    'assess-bima-2',
    'child-bima',
    'teacher-2',
    'Marsya Nabila Syafiya',
    '2026-12-04',
    'Semester 1 — Akhir (November–Desember)',
    'completed',
    JSON.stringify(bimaMainSummary.normalizedItems),
    JSON.stringify(bimaMainSummary.indicatorScores),
    bimaMainSummary.totalScore,
    bimaMainSummary.maxScore,
    JSON.stringify(bimaMainSummary.categoryCounts),
    bimaMainSummary.dominantAssistance,
    'Bima telah menunjukkan kemampuan mandiri yang baik dalam menggunakan perlengkapan pribadi, menyelesaikan tugas, mencuci tangan, mengikuti aturan, dan memulai kegiatan. Namun, Bima masih perlu mendapatkan stimulasi dalam merapikan mainan secara konsisten serta meningkatkan keberanian untuk mencoba kegiatan baru.',
    '2026-12-04T11:45:00.000Z',
    '2026-12-04T11:45:00.000Z',
  );

  // 5. Seed Stimulation Activities (covering all 9 indicators + all prompt examples)
  const stimulations = [
    {
      id: 'stim-1',
      indicatorId: 1,
      title: 'Memakai Sepatu Sendiri dengan Teknik Tanda Kanan-Kiri',
      goal: 'Melatih anak memakai dan melepas sepatu secara mandiri serta mengenali posisi kanan dan kiri.',
      materials: 'Sepatu anak (bertali/perekat), stiker penanda setengah gambar di bagian dalam sol, bangku kecil.',
      steps: [
        'Siapkan bangku pendek di dekat rak sepatu yang mudah dijangkau anak.',
        'Ajak anak mencocokkan stiker kanan dan kiri sebelum memasukkan kaki.',
        'Dampingi anak mengencangkan perekat atau tali sepatu langkah demi langkah.',
        'Beri apresiasi konkret atas usaha anak meletakkan kembali sandal/sepatu di rak.',
      ],
      teacherTips: 'Gunakan panduan visual di dinding dekat rak sepatu dan berikan waktu tunggu 1–2 menit sebelum menawarkan petunjuk verbal.',
      parentTips: 'Berikan kesempatan anak memakai sepatu sendiri 5 menit lebih awal sebelum berangkat sekolah tanpa terburu-buru.',
      illustrationKey: 'shoes',
    },
    {
      id: 'stim-2',
      indicatorId: 1,
      title: 'Merapikan Perlengkapan Pribadi di Loker dan Tas',
      goal: 'Membiasakan anak mengenali barang milik pribadi dan menatanya dengan rapi.',
      materials: 'Tas sekolah, kotak bekal, botol minum, label nama bergambar.',
      steps: [
        'Beri label nama dan ikon kecil yang dikenali anak pada tas dan kotak makan.',
        'Minta anak mengeluarkan kotak makan dan botol minum secara berurutan.',
        'Setelah digunakan, ajak anak memasukkan kembali barang ke kompartemen tas.',
        'Lakukan pengecekan singkat bersama anak sebelum pulang.',
      ],
      teacherTips: 'Gunakan lagu transisi singkat saat anak menata loker agar suasana tetap menyenangkan.',
      parentTips: 'Ajak anak menyiapkan isi tas sekolahnya sendiri pada malam hari dengan daftar gambar sederhana.',
      illustrationKey: 'bag',
    },
    {
      id: 'stim-3',
      indicatorId: 2,
      title: 'Menyelesaikan Puzzle Bertahap 12–20 Keping',
      goal: 'Melatih ketekunan, konsentrasi, dan kebiasaan menuntaskan tugas dari awal hingga selesai.',
      materials: 'Puzzle kayu/karton 12–20 keping sesuai minat anak, nampan kerja.',
      steps: [
        'Minta anak memilih satu papan puzzle dan meletakkannya di atas nampan kerja.',
        'Arahkan anak mencari keping bagian tepi terlebih dahulu.',
        'Jika anak mulai jenuh, beri petunjuk verbal ringan pada satu keping pengait.',
        'Rayakan penyelesaian puzzle dengan mengembalikannya utuh ke rak.',
      ],
      teacherTips: 'Sesuaikan jumlah keping agar berada dalam Zone of Proximal Development anak—menantang namun tetap dapat dicapai.',
      parentTips: 'Sediakan waktu bermain puzzle 10 menit tanpa distraksi gawai di rumah dan puji usaha anak bertahan hingga selesai.',
      illustrationKey: 'puzzle',
    },
    {
      id: 'stim-4',
      indicatorId: 2,
      title: 'Menyelesaikan Tugas Sederhana Berbasis Kartu Langkah',
      goal: 'Membantu anak menyelesaikan tugas prakarya sederhana secara terstruktur tanpa meninggalkan meja.',
      materials: 'Kartu 3 langkah (ambil alat, kerjakan, rapikan), kertas lipat, lem, gunting anak.',
      steps: [
        'Tunjukkan kartu 3 langkah bergambar di meja kegiatan.',
        'Minta anak menyebutkan langkah pertama dan mengerjakannya.',
        'Ingatkan anak melihat kartu langkah saat beralih ke tahap berikutnya.',
        'Pastikan anak menuntaskan hingga tahap merapikan sisa kertas.',
      ],
      teacherTips: 'Kurangi bantuan demonstrasi secara bertahap seiring anak mulai hafal alur tugas.',
      parentTips: 'Terapkan kartu langkah sederhana untuk tugas rumah seperti membereskan meja belajar.',
      illustrationKey: 'task',
    },
    {
      id: 'stim-5',
      indicatorId: 3,
      title: 'Permainan Mengikuti Instruksi Berantai "Kata Ibu Guru"',
      goal: 'Meningkatkan kemampuan anak menyimak dan menjalankan 2–3 arahan berurutan.',
      materials: 'Kartu aksi bergambar, keranjang kecil, bola warna.',
      steps: [
        'Sampaikan dua instruksi sederhana dengan suara tenang dan kontak mata.',
        'Minta anak mengulang singkat instruksi sebelum bergerak.',
        'Anak melaksanakan arahan secara berurutan.',
        'Tingkatkan menjadi tiga arahan bila anak sudah konsisten pada dua arahan.',
      ],
      teacherTips: 'Gunakan kalimat pendek, positif, dan jelas tanpa menyertakan terlalu banyak perintah sekaligus.',
      parentTips: 'Latih di rumah dengan permintaan berantai ringan, misalnya "Ambil sendok lalu letakkan di meja makan".',
      illustrationKey: 'instruction',
    },
    {
      id: 'stim-6',
      indicatorId: 4,
      title: 'Mencuci Tangan 5 Langkah Sebelum Makan',
      goal: 'Membangun kebiasaan bersih dan sehat secara mandiri dan berurutan.',
      materials: 'Wastafel anak, sabun cair, tisu/handuk pribadi, poster 5 langkah cuci tangan.',
      steps: [
        'Tempel poster visual 5 langkah cuci tangan setinggi pandangan mata anak.',
        'Ajak anak membasahi tangan dan mengambil sabun secukupnya.',
        'Nyanyikan lagu pendek 20 detik sambil menggosok telapak, punggung tangan, dan sela jari.',
        'Bilas bersih dan keringkan tangan dengan handuk pribadi.',
      ],
      teacherTips: 'Lakukan pengamatan tanpa langsung mengambil alih keran air kecuali anak mengalami kesulitan mekanis.',
      parentTips: 'Tempel poster serupa di kamar mandi rumah dan biarkan anak mencuci tangan sendiri sebelum makan.',
      illustrationKey: 'handwash',
    },
    {
      id: 'stim-7',
      indicatorId: 5,
      title: 'Merapikan Mainan dengan Zona Label Bergambar',
      goal: 'Menumbuhkan tanggung jawab anak mengembalikan mainan ke tempat semula setelah bermain.',
      materials: 'Kotak penyimpanan berlabel foto/gambar mainan, pengatur waktu pasir 3 menit.',
      steps: [
        'Tunjukkan pengatur waktu 3 menit sebagai tanda waktu beres-beres dimulai.',
        'Ajak anak mencocokkan jenis mainan dengan gambar pada kotak rak.',
        'Berikan peran "kapten rak balok" secara bergilir untuk menumbuhkan rasa tanggung jawab.',
        'Periksa bersama area karpet hingga bersih sebelum pindah kegiatan.',
      ],
      teacherTips: 'Hindari membereskan mainan menggantikan anak; ajak beres-beres bersama dengan pembagian area yang jelas.',
      parentTips: 'Sediakan wadah khusus di rumah dengan label gambar agar anak tahu tempat mengembalikan mainannya.',
      illustrationKey: 'toys',
    },
    {
      id: 'stim-8',
      indicatorId: 6,
      title: 'Mengikuti Aturan Permainan Ular Tangga Lantai',
      goal: 'Melatih kedisiplinan menunggu giliran, mematuhi aturan main, dan menerima hasil permainan.',
      materials: 'Matras ular tangga besar, dadu busa, bidak warna.',
      steps: [
        'Sepakati aturan main bersama sebelum permainan dimulai (antre, lempar dadu sekali, hitung langkah).',
        'Arahkan anak menunggu giliran dengan posisi duduk di garis batas.',
        'Berikan pengingat tenang bila ada anak yang melompati giliran.',
        'Tutup permainan dengan refleksi singkat tentang menaati aturan bersama.',
      ],
      teacherTips: 'Libatkan anak merumuskan aturan main agar mereka merasa memiliki kesepakatan tersebut.',
      parentTips: 'Mainkan permainan papan keluarga di akhir pekan untuk melatih kesabaran menunggu giliran.',
      illustrationKey: 'rules',
    },
    {
      id: 'stim-9',
      indicatorId: 7,
      title: 'Memulai Kegiatan Pagi melalui Papan Pilihan Mandiri',
      goal: 'Mendorong anak berinisiatif memulai aktivitas kelas yang sudah dikenal tanpa menunggu perintah langsung.',
      materials: 'Papan magnet aktivitas pagi (menggambar, menyusun huruf, membaca buku, meronce), kartu nama anak.',
      steps: [
        'Sediakan 4 sudut kegiatan pagi yang sudah dikenal anak.',
        'Saat tiba di kelas, anak menempelkan kartu namanya pada kegiatan yang ingin dimulai.',
        'Anak mengambil sendiri nampan kegiatan sesuai pilihannya.',
        'Guru memberi penguatan positif kepada anak yang langsung memulai aktivitas.',
      ],
      teacherTips: 'Kurangi instruksi lisan berulang di pagi hari; biarkan papan visual menjadi pemicu inisiatif anak.',
      parentTips: 'Beri anak rutinitas pagi tetap di rumah (minum air, taruh piring, pakai kaus kaki) tanpa harus selalu diingatkan.',
      illustrationKey: 'initiative',
    },
    {
      id: 'stim-10',
      indicatorId: 8,
      title: 'Mencoba Permainan dan Eksperimen Baru "Kotak Kejutan Sentra"',
      goal: 'Menumbuhkan rasa ingin tahu dan keberanian mencoba kegiatan baru dengan dukungan bertahap.',
      materials: 'Kotak tertutup berisi alat/bahan baru (misal: pipet warna, cetakan tanah liat, alat musik sederhana).',
      steps: [
        'Perkenalkan satu bahan baru dengan demonstrasi singkat berdurasi 1 menit.',
        'Berikan kesempatan anak menyentuh dan mengamati bahan terlebih dahulu tanpa paksaan.',
        'Tawarkan langkah awal yang paling mudah dilakukan anak.',
        'Apresiasi keberanian anak mencoba meskipun hasilnya belum sempurna.',
      ],
      teacherTips: 'Berikan scaffolding hangat: izinkan anak mengamati teman sebaya dulu bila masih ragu, lalu undang mencoba 1 bagian kecil.',
      parentTips: 'Perkenalkan aktivitas baru di rumah (misal membantu mencampur adonan kue atau menanam biji) dengan suasana santai tanpa kritik.',
      illustrationKey: 'explore',
    },
    {
      id: 'stim-11',
      indicatorId: 9,
      title: 'Memilih Kegiatan Sendiri dari Menu Sentra Dua Opsi',
      goal: 'Melatih anak mengambil keputusan sederhana dan bertanggung jawab atas pilihannya.',
      materials: 'Kartu pilihan dua kegiatan bergambar, papan nama anak.',
      steps: [
        'Tawarkan dua pilihan kegiatan konkret secara visual dan verbal.',
        'Beri waktu jeda 10 detik bagi anak untuk menimbang pilihannya.',
        'Minta anak menunjuk atau mengambil kartu kegiatan pilihannya sendiri.',
        'Ajak anak menyelesaikan pilihan tersebut selama durasi sentra.',
      ],
      teacherTips: 'Mulai dengan 2 pilihan yang jelas agar anak tidak kewalahan, lalu tingkatkan menjadi 3–4 pilihan.',
      parentTips: 'Libatkan anak memilih hal sederhana di rumah, seperti memilih baju sendiri atau memilih dua menu buah.',
      illustrationKey: 'choice',
    },
  ];

  const insertStim = db.prepare(`
    INSERT INTO stimulation_activities (
      id, indicator_id, indicator_name, title, goal, materials,
      steps_json, teacher_tips, parent_tips, illustration_key
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const s of stimulations) {
    const indName = INDICATORS.find((i) => i.id === s.indicatorId)?.name ?? '';
    insertStim.run(
      s.id,
      s.indicatorId,
      indName,
      s.title,
      s.goal,
      s.materials,
      JSON.stringify(s.steps),
      s.teacherTips,
      s.parentTips,
      s.illustrationKey,
    );
  }

  // Assign tailored recommendations for Aisyah and Bima
  const insertRec = db.prepare(`
    INSERT INTO child_stimulations (id, child_id, activity_id, teacher_id, teacher_name, note, assigned_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  insertRec.run(
    'rec-1',
    'child-aisyah',
    'stim-9',
    'teacher-1',
    'Agni Pratistha Ramadhani',
    'Membantu Aisyah memulai aktivitas pagi dengan kartu pilihannya tanpa menunggu instruksi langsung.',
    '2026-12-03T12:00:00.000Z',
  );
  insertRec.run(
    'rec-2',
    'child-aisyah',
    'stim-11',
    'teacher-1',
    'Agni Pratistha Ramadhani',
    'Latih memilih antara 2 pilihan aktivitas sederhana di rumah maupun di sekolah.',
    '2026-12-03T12:05:00.000Z',
  );
  insertRec.run(
    'rec-3',
    'child-bima',
    'stim-7',
    'teacher-2',
    'Marsya Nabila Syafiya',
    'Membiasakan Bima merapikan kembali seluruh mainan balok dan puzzle hingga tuntas setelah bermain.',
    '2026-12-04T12:00:00.000Z',
  );
  insertRec.run(
    'rec-4',
    'child-bima',
    'stim-10',
    'teacher-2',
    'Marsya Nabila Syafiya',
    'Memberi kesempatan eksplorasi kegiatan seni dan sains baru secara bertahap.',
    '2026-12-04T12:05:00.000Z',
  );

  // 6. Seed Anecdotal Notes
  const insertNote = db.prepare(`
    INSERT INTO anecdotal_notes (
      id, child_id, teacher_id, teacher_name, date_time, activity,
      situation, observed_behavior, assistance_level, interpretation, follow_up, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  insertNote.run(
    'note-aisyah-1',
    'child-aisyah',
    'teacher-1',
    'Agni Pratistha Ramadhani',
    '2026-12-02 08:15',
    'Kedatangan pagi dan persiapan masuk kelas',
    'Area rak sepatu kelas B1 saat kedatangan pagi bersama 6 teman lain.',
    'Aisyah melepas kedua sepatunya sendiri, menaruhnya sejajar di rak bertuliskan namanya, lalu menoleh ke arah guru sebelum mengambil kotak bekal dari tas.',
    'Petunjuk verbal',
    'Aisyah sudah terampil melakukan aktivitas mengenakan/melepas sepatu secara mandiri, namun masih mencari kepastian dari guru untuk memulai langkah berikutnya.',
    'Berikan kartu urutan aktivitas pagi di loker agar Aisyah dapat memulai langkah berikutnya secara mandiri.',
    '2026-12-02T09:00:00.000Z',
  );

  insertNote.run(
    'note-bima-1',
    'child-bima',
    'teacher-2',
    'Marsya Nabila Syafiya',
    '2026-12-04 10:10',
    'Transisi selesai bermain di sentra balok',
    'Karpet sentra balok menjelang waktu makan snack pagi.',
    'Bima segera menuntaskan bangunan menara baloknya dan langsung antre cuci tangan, tetapi menyisakan empat balok kayu di karpet sampai guru mengingatkan area beres-beres.',
    'Petunjuk verbal',
    'Bima memiliki inisiatif tinggi dalam menyelesaikan tugas dan menjaga kebersihan diri, namun kesadaran menuntaskan perapian alat bermain masih perlu dibiasakan.',
    'Gunakan pengatur waktu pasir 3 menit dan ajak Bima memeriksa karpet bersama sebelum berpindah ke kegiatan makan.',
    '2026-12-04T10:40:00.000Z',
  );

  // 7. Seed Photo Docs (illustrative demo assets)
  ensureDemoPhotoDocs();

  // 8. Seed Reports for Aisyah and Bima
  ensureDemoReports();

  // 9. Ensure 15 Demo Children & Two-way Communication & Notifications
  ensureFifteenDemoChildren();
  ensureDemoChildFeedback();

  // 11. Audit Log seed
  db.prepare(`
    INSERT INTO audit_logs (id, user_id, user_name, action, entity_type, entity_id, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    'audit-1',
    'teacher-1',
    'Agni Pratistha Ramadhani',
    'SEED',
    'system',
    'sipena',
    'Inisialisasi sistem SIPENA dengan 3 akun guru dan 2 data anak demonstrasi (Aisyah Putri & Bima Pratama).',
    now,
  );
}

export function syncSeededTeacherNames(): void {
  const teacherUpdates: Array<{
    id: string;
    oldName: string;
    oldEmail: string;
    newName: string;
    newEmail: string;
  }> = [
    {
      id: 'teacher-1',
      oldName: 'Siti Rahmawati',
      oldEmail: 'siti.rahmawati@sipena.id',
      newName: 'Agni Pratistha Ramadhani',
      newEmail: 'agni.pratistha@sipena.id',
    },
    {
      id: 'teacher-2',
      oldName: 'Dewi Anggraini',
      oldEmail: 'dewi.anggraini@sipena.id',
      newName: 'Marsya Nabila Syafiya',
      newEmail: 'marsya.nabila@sipena.id',
    },
    {
      id: 'teacher-3',
      oldName: 'Nurul Fitriani',
      oldEmail: 'nurul.fitriani@sipena.id',
      newName: 'Nuraini Chandra Dewi',
      newEmail: 'nuraini.chandra@sipena.id',
    },
  ];

  for (const t of teacherUpdates) {
    const existing = db
      .prepare(`SELECT id, name, email FROM users WHERE id = ?`)
      .get(t.id) as { id: string; name: string; email: string } | undefined;

    if (existing && (existing.email === t.oldEmail || existing.name === t.oldName)) {
      const emailTaken = db
        .prepare(`SELECT id FROM users WHERE LOWER(email) = ? AND id != ?`)
        .get(t.newEmail, t.id);
      if (!emailTaken) {
        db.prepare(`UPDATE users SET name = ?, email = ? WHERE id = ?`).run(
          t.newName,
          t.newEmail,
          t.id,
        );
      } else {
        db.prepare(`UPDATE users SET name = ? WHERE id = ?`).run(t.newName, t.id);
      }
    }

    db.prepare(`UPDATE children SET created_by = ? WHERE created_by = ?`).run(t.newName, t.oldName);
    db.prepare(`UPDATE assessments SET teacher_name = ? WHERE teacher_id = ? AND teacher_name = ?`).run(t.newName, t.id, t.oldName);
    db.prepare(`UPDATE child_stimulations SET teacher_name = ? WHERE teacher_id = ? AND teacher_name = ?`).run(t.newName, t.id, t.oldName);
    db.prepare(`UPDATE anecdotal_notes SET teacher_name = ? WHERE teacher_id = ? AND teacher_name = ?`).run(t.newName, t.id, t.oldName);
    db.prepare(`UPDATE photo_docs SET teacher_name = ? WHERE teacher_id = ? AND teacher_name = ?`).run(t.newName, t.id, t.oldName);
    db.prepare(`UPDATE reports SET teacher_name = ? WHERE teacher_id = ? AND teacher_name = ?`).run(t.newName, t.id, t.oldName);
    db.prepare(`UPDATE communication_replies SET author_name = ? WHERE author_id = ? AND author_name = ?`).run(t.newName, t.id, t.oldName);
    db.prepare(`UPDATE audit_logs SET user_name = ? WHERE user_id = ? AND user_name = ?`).run(t.newName, t.id, t.oldName);
  }

  db.prepare(`
    UPDATE communications
    SET content = REPLACE(content, 'Bu Siti', 'Bu Agni')
    WHERE content LIKE '%Bu Siti%'
  `).run();
  db.prepare(`
    UPDATE communications
    SET content = REPLACE(content, 'Bu Dewi', 'Bu Marsya')
    WHERE content LIKE '%Bu Dewi%'
  `).run();
  db.prepare(`
    UPDATE notifications
    SET message = REPLACE(REPLACE(message, 'Siti Rahmawati', 'Agni Pratistha Ramadhani'), 'Dewi Anggraini', 'Marsya Nabila Syafiya')
    WHERE message LIKE '%Siti Rahmawati%' OR message LIKE '%Dewi Anggraini%'
  `).run();
}

export function ensureDemoReports(): void {
  const aisyahExists = db
    .prepare(`SELECT id FROM children WHERE id = 'child-aisyah'`)
    .get();
  const bimaExists = db
    .prepare(`SELECT id FROM children WHERE id = 'child-bima'`)
    .get();

  const schoolRow = db
    .prepare(`SELECT value FROM settings WHERE key = 'school_settings'`)
    .get() as { value: string } | undefined;
  let schoolName = 'TK Negeri Pembina Harapan Bangsa';
  if (schoolRow?.value) {
    try {
      const parsed = JSON.parse(schoolRow.value) as { schoolName?: string };
      if (parsed.schoolName) schoolName = parsed.schoolName;
    } catch {
      // use fallback
    }
  }

  const insertReport = db.prepare(`
    INSERT OR IGNORE INTO reports (
      id, child_id, assessment_id, teacher_id, teacher_name, period, school_name,
      strengths, needs_stimulation, home_recommendation, teacher_notes,
      status, sent_at, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  if (aisyahExists) {
    insertReport.run(
      'report-aisyah-1',
      'child-aisyah',
      'assess-aisyah-2',
      'teacher-1',
      'Agni Pratistha Ramadhani',
      'Semester 1 — Akhir (November–Desember)',
      schoolName,
      'Aisyah sudah menunjukkan kemampuan mandiri pada beberapa kegiatan. Ia mampu mengikuti petunjuk sederhana, menyelesaikan tugas dengan baik, mengembalikan mainan ke tempatnya, serta antusias mencoba kegiatan baru yang sesuai kemampuannya.',
      'Aisyah masih membutuhkan dorongan lembut dalam memulai kegiatan secara mandiri tanpa menunggu perintah langsung, membangun konsistensi kebiasaan harian, serta menentukan pilihan aktivitas sendiri tanpa terlalu bergantung pada arahan guru.',
      'Di rumah, Ibu/Bapak dapat mengajak Aisyah memilih dua opsi kegiatan atau pakaian setiap pagi dan membiasakan urutan rutin sebelum makan dengan kartu gambar sederhana.',
      'Perkembangan Aisyah sangat positif dibandingkan awal semester. Kolaborasi orang tua memberi penguatan pilihan sederhana di rumah akan semakin menumbuhkan rasa percaya dirinya.',
      'sent',
      '2026-12-04T13:00:00.000Z',
      '2026-12-04T12:30:00.000Z',
      '2026-12-04T13:00:00.000Z',
    );
  }

  if (bimaExists) {
    insertReport.run(
      'report-bima-1',
      'child-bima',
      'assess-bima-2',
      'teacher-2',
      'Marsya Nabila Syafiya',
      'Semester 1 — Akhir (November–Desember)',
      schoolName,
      'Bima telah menunjukkan kemampuan mandiri yang baik dalam menggunakan perlengkapan pribadi seperti memakai sepatu, menyelesaikan tugas dengan fokus, mencuci tangan sesuai urutan, mengikuti aturan kelas, serta berinisiatif memulai kegiatan.',
      'Bima masih perlu mendapatkan stimulasi dalam merapikan mainan secara konsisten hingga tuntas serta meningkatkan keberanian untuk mencoba kegiatan baru yang belum dikenalnya.',
      'Di rumah, Bapak/Ibu dapat membiasakan waktu beres-beres 3 menit setelah bermain sebelum berpindah aktivitas dan mengajak Bima mencoba satu permainan atau keterampilan baru setiap akhir pekan tanpa tekanan hasil.',
      'Bima menunjukkan kemajuan pesat pada kedisiplinan dan kemampuan menentukan pilihan. Pendampingan bertahap saat mengenal kegiatan baru akan mendukung kesiapan belajarnya.',
      'saved',
      null,
      '2026-12-04T14:00:00.000Z',
      '2026-12-04T14:00:00.000Z',
    );
  }
}

export function ensureDemoPhotoDocs(): void {
  const aisyahExists = db
    .prepare(`SELECT id FROM children WHERE id = 'child-aisyah'`)
    .get();
  const bimaExists = db
    .prepare(`SELECT id FROM children WHERE id = 'child-bima'`)
    .get();

  const insertPhoto = db.prepare(`
    INSERT OR IGNORE INTO photo_docs (
      id, child_id, teacher_id, teacher_name, activity_name, date,
      indicator_id, indicator_name, caption, image_url, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  if (aisyahExists) {
    insertPhoto.run(
      'photo-aisyah-1',
      'child-aisyah',
      'teacher-1',
      'Agni Pratistha Ramadhani',
      'Memakai Sepatu Secara Mandiri',
      '2026-12-02',
      1,
      'Kemampuan melakukan kegiatan sendiri',
      '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi latihan memakai sepatu mandiri di bangku dekat loker kelas B1.',
      '/src/assets/images/demo_doc_sepatu_1796701054541.jpg',
      '2026-12-02T09:15:00.000Z',
    );
    insertPhoto.run(
      'photo-aisyah-2',
      'child-aisyah',
      'teacher-1',
      'Agni Pratistha Ramadhani',
      'Mencuci Tangan Sebelum Makan',
      '2026-12-03',
      4,
      'Kebiasaan melakukan aktivitas mandiri',
      '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi mengikuti urutan 5 langkah mencuci tangan di wastafel anak.',
      '/src/assets/images/demo_doc_cucitangan_1796701056108.jpg',
      '2026-12-03T10:30:00.000Z',
    );
    insertPhoto.run(
      'photo-aisyah-3',
      'child-aisyah',
      'teacher-1',
      'Agni Pratistha Ramadhani',
      'Menyelesaikan Puzzle Hewan Secara Tuntas',
      '2026-12-04',
      2,
      'Kemampuan menyelesaikan tugas',
      '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi ketekunan menyelesaikan papan puzzle bertahap hingga seluruh keping terpasang rapi.',
      '/src/assets/images/demo_doc_puzzle_1796702334246.jpg',
      '2026-12-04T09:30:00.000Z',
    );
    insertPhoto.run(
      'photo-aisyah-4',
      'child-aisyah',
      'teacher-1',
      'Agni Pratistha Ramadhani',
      'Memilih Kegiatan Pagi di Papan Pilihan',
      '2026-12-05',
      9,
      'Kemampuan menentukan pilihan',
      '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi latihan menentukan pilihan kegiatan dari dua opsi pada papan pilihan pagi kelas B1.',
      '/src/assets/images/demo_doc_pilihan_1796702335183.jpg',
      '2026-12-05T08:45:00.000Z',
    );
  }

  if (bimaExists) {
    insertPhoto.run(
      'photo-bima-1',
      'child-bima',
      'teacher-2',
      'Marsya Nabila Syafiya',
      'Merapikan Balok dan Puzzle ke Rak',
      '2026-12-04',
      5,
      'Tanggung jawab',
      '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi kegiatan mengembalikan puzzle dan balok kayu ke rak berlabel gambar.',
      '/src/assets/images/demo_doc_mainan_1796701055793.jpg',
      '2026-12-04T11:00:00.000Z',
    );
    insertPhoto.run(
      'photo-bima-2',
      'child-bima',
      'teacher-2',
      'Marsya Nabila Syafiya',
      'Mengikuti Aturan Permainan Kelompok',
      '2026-12-05',
      6,
      'Kedisiplinan',
      '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi permainan papan kelompok melatih antre giliran dan menaati kesepakatan aturan kelas.',
      '/src/assets/images/demo_doc_aturan_1796702334550.jpg',
      '2026-12-05T10:15:00.000Z',
    );
    insertPhoto.run(
      'photo-bima-3',
      'child-bima',
      'teacher-2',
      'Marsya Nabila Syafiya',
      'Mencoba Kegiatan Melukis Cat Air Baru',
      '2026-12-06',
      8,
      'Keberanian mencoba',
      '[Ilustrasi Demonstrasi — bukan dokumentasi nyata anak] Simulasi pendampingan bertahap saat mencoba media lukis cat air baru di sentra seni.',
      '/src/assets/images/demo_doc_eksplorasi_1796702336088.jpg',
      '2026-12-06T10:30:00.000Z',
    );
  }
}

export function ensureDemoChildFeedback(): void {
  const aisyahExists = db
    .prepare(`SELECT id FROM children WHERE id = 'child-aisyah'`)
    .get();
  const bimaExists = db
    .prepare(`SELECT id FROM children WHERE id = 'child-bima'`)
    .get();

  const insertComm = db.prepare(`
    INSERT OR IGNORE INTO communications (
      id, child_id, author_id, author_role, author_name, type, title, content, date, report_id, feedback_answers_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertReply = db.prepare(`
    INSERT OR IGNORE INTO communication_replies (
      id, communication_id, author_id, author_role, author_name, content, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertNotif = db.prepare(`
    INSERT OR IGNORE INTO notifications (
      id, target_role, target_user_id, child_id, type, title, message, is_read, link_menu, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `);

  if (aisyahExists) {
    insertComm.run(
      'comm-1',
      'child-aisyah',
      'parent-1',
      'parent',
      'Salsa Dwi Aprilia Arum',
      'report_feedback',
      'Feedback Perkembangan Kemandirian Aisyah Putri',
      'Terima kasih Bu Agni atas laporannya. Di rumah Aisyah sudah sangat lancar memakai sepatu sendiri dan mencuci tangan 5 langkah sebelum makan. Untuk kebiasaan inisiatif pagi dan memilih sendiri, kami mulai membiasakan Aisyah memilih dua opsi baju dan tas sebelum tidur agar tidak ragu saat pagi hari.',
      '2026-12-05',
      'report-aisyah-1',
      JSON.stringify({
        matchesHomeObservation: 'Ya, sangat sesuai dengan pengamatan kami di rumah.',
        stimulationEasyToApply: 'Cukup mudah diterapkan, terutama memberi dua pilihan konkret.',
        independenceChangesSeen: 'Aisyah mulai berani merapikan tas, kotak bekal, dan botol minumnya sendiri sepulang sekolah.',
        parentObstacles: 'Saat pagi terburu-buru, kadang kami masih tergoda langsung memilihkan agar lebih cepat.',
      }),
      '2026-12-05T09:15:00.000Z',
    );

    insertComm.run(
      'comm-2',
      'child-aisyah',
      'parent-1',
      'parent',
      'Salsa Dwi Aprilia Arum',
      'suggestion',
      'Perkembangan Inisiatif Aisyah di Rumah Pekan Ini',
      'Bu Agni, pekan ini Aisyah sudah mulai mengambil inisiatif menyiapkan botol minumnya sendiri tanpa diingatkan dan memilih buku cerita sebelum tidur. Mohon dukungan di sekolah agar Aisyah juga semakin percaya diri memilih kegiatan sentra tanpa menunggu arahan berulang.',
      '2026-12-06',
      null,
      null,
      '2026-12-06T08:30:00.000Z',
    );

    insertReply.run(
      'reply-1',
      'comm-1',
      'teacher-1',
      'teacher',
      'Agni Pratistha Ramadhani',
      'Terima kasih kembali Ibu Salsa Dwi Aprilia Arum. Perkembangan Aisyah sangat menggembirakan. Di sekolah kami juga menggunakan papan dua pilihan aktivitas pagi agar Aisyah terbiasa mengambil keputusan mandiri dengan tenang.',
      '2026-12-05T10:30:00.000Z',
    );

    insertNotif.run(
      'notif-t-1',
      'teacher',
      null,
      'child-aisyah',
      'feedback',
      'Feedback Orang Tua tentang Aisyah Putri',
      'Salsa Dwi Aprilia Arum mengirim tanggapan laporan & perkembangan Aisyah di rumah: sudah mandiri memakai sepatu dan cuci tangan, sedang dilatih memilih dua opsi kegiatan.',
      'notifikasi',
      '2026-12-05T09:15:00.000Z',
    );

    insertNotif.run(
      'notif-p-1',
      'parent',
      null,
      'child-aisyah',
      'report',
      'Laporan Perkembangan Terbaru Aisyah Putri',
      'Laporan Semester 1 — Akhir Aisyah Putri telah dikirim oleh Guru Agni Pratistha Ramadhani.',
      'laporan',
      '2026-12-04T13:00:00.000Z',
    );

    insertNotif.run(
      'notif-p-2',
      'parent',
      null,
      'child-aisyah',
      'reply',
      'Balasan Guru tentang Aisyah Putri',
      'Agni Pratistha Ramadhani menanggapi feedback Anda mengenai pembiasaan memilih opsi dan inisiatif Aisyah di rumah.',
      'notifikasi',
      '2026-12-05T10:30:00.000Z',
    );
  }

  if (bimaExists) {
    insertComm.run(
      'comm-3',
      'child-bima',
      'parent-bima-demo',
      'parent',
      'Aprilia Nur Alifah',
      'report_feedback',
      'Feedback Kemandirian Bima Pratama di Rumah',
      'Selamat pagi Bu Marsya. Hasil pengamatan di sekolah sangat sejalan dengan kebiasaan Bima di rumah. Bima sudah sangat mandiri memakai sepatu bertali, mengikuti aturan permainan, dan fokus menyelesaikan puzzle. Di rumah kami sedang membiasakan timer 3 menit agar Bima konsisten merapikan mainan baloknya hingga selesai dan mendampinginya mencoba kegiatan melukis baru.',
      '2026-12-06',
      'report-bima-1',
      JSON.stringify({
        matchesHomeObservation: 'Ya, sangat sesuai dengan pengamatan kami di rumah.',
        stimulationEasyToApply: 'Mudah diterapkan, Bima antusias menggunakan pengatur waktu 3 menit saat beres-beres.',
        independenceChangesSeen: 'Bima lebih tertib mengembalikan puzzle ke kotak dan bersedia mencoba melipat origami baru bersama di rumah.',
        parentObstacles: 'Sesekali Bima masih terburu-buru berpindah mainan sebelum seluruh balok kembali ke wadahnya.',
      }),
      '2026-12-06T11:20:00.000Z',
    );

    insertReply.run(
      'reply-2',
      'comm-3',
      'teacher-2',
      'teacher',
      'Marsya Nabila Syafiya',
      'Terima kasih Ibu Aprilia Nur Alifah atas dukungan konsisten di rumah. Penggunaan timer 3 menit sangat efektif untuk Bima; di kelas kami juga mengajak Bima menjadi kapten rak balok secara bergilir dan memberinya kesempatan mengamati sebelum mencoba kegiatan seni baru.',
      '2026-12-06T13:10:00.000Z',
    );

    insertNotif.run(
      'notif-t-2',
      'teacher',
      null,
      'child-bima',
      'report_ready',
      'Laporan Bima Pratama Siap Dikirim',
      'Laporan Semester 1 Bima Pratama sudah disimpan dan siap dikirim ke orang tua.',
      'laporan',
      '2026-12-04T14:00:00.000Z',
    );

    insertNotif.run(
      'notif-t-3',
      'teacher',
      null,
      'child-bima',
      'feedback',
      'Feedback Orang Tua tentang Bima Pratama',
      'Aprilia Nur Alifah mengirim feedback perkembangan Bima: sudah tertib mengikuti aturan & puzzle, sedang dibiasakan timer 3 menit merapikan mainan dan mencoba kegiatan baru.',
      'notifikasi',
      '2026-12-06T11:20:00.000Z',
    );

    insertNotif.run(
      'notif-p-3',
      'parent',
      null,
      'child-bima',
      'reply',
      'Balasan Guru tentang Bima Pratama',
      'Marsya Nabila Syafiya menanggapi feedback Anda tentang pembiasaan merapikan mainan dan keberanian Bima mencoba kegiatan baru.',
      'notifikasi',
      '2026-12-06T13:10:00.000Z',
    );
  }
}

export function ensureFifteenDemoChildren(): void {
  const flag = db
    .prepare(`SELECT value FROM settings WHERE key = 'demo_children_15_seeded'`)
    .get() as { value: string } | undefined;
  if (flag?.value === 'true') {
    return;
  }

  const now = '2026-12-07T08:00:00.000Z';

  interface ExtraChildDef {
    id: string;
    name: string;
    gender: 'Laki-laki' | 'Perempuan';
    birthPlace: string;
    birthDate: string;
    ageLabel: string;
    className: 'B1' | 'B2' | 'B3';
    parentName: string;
    parentEmail: string;
    parentPhone: string;
    accessCode: string;
    teacherId: 'teacher-1' | 'teacher-2' | 'teacher-3';
    teacherName: string;
    assessed: boolean;
    observedDate?: string;
    cats?: CategoryCode[];
    assist?: AssistanceLevel[];
    generalNotes?: string;
  }

  const extraChildren: ExtraChildDef[] = [
    {
      id: 'child-citra',
      name: 'Citra Lestari',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-03-11',
      ageLabel: '5 tahun 9 bulan',
      className: 'B1',
      parentName: 'Resdia Bella Dwi Rahmawati',
      parentEmail: 'resdia.ortu@sipena.id',
      parentPhone: '0812-3100-0003',
      accessCode: 'SIP-CITRA03',
      teacherId: 'teacher-1',
      teacherName: 'Agni Pratistha Ramadhani',
      assessed: true,
      observedDate: '2026-12-02',
      cats: ['BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'BSB', 'BSH'],
      assist: Array(18).fill('Mandiri'),
      generalNotes: 'Citra menunjukkan kemandirian yang sangat baik dalam rutinitas pagi, mengikuti aturan permainan, serta menyelesaikan tugas secara tuntas.',
    },
    {
      id: 'child-dafa',
      name: 'Dafa Mahendra',
      gender: 'Laki-laki',
      birthPlace: 'Sidoarjo',
      birthDate: '2021-02-18',
      ageLabel: '5 tahun 10 bulan',
      className: 'B1',
      parentName: 'Bapak Hendra Wijaya',
      parentEmail: 'hendra.ortu@sipena.id',
      parentPhone: '0812-3100-0004',
      accessCode: 'SIP-DAFA04',
      teacherId: 'teacher-1',
      teacherName: 'Agni Pratistha Ramadhani',
      assessed: true,
      observedDate: '2026-12-02',
      cats: ['BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB'],
      assist: Array(18).fill('Petunjuk verbal'),
      generalNotes: 'Dafa antusias mengikuti kegiatan sentra dan mulai terbiasa merapikan peralatan setelah mendapatkan pengingat verbal ringan.',
    },
    {
      id: 'child-elena',
      name: 'Elena Kusuma',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-06-05',
      ageLabel: '5 tahun 6 bulan',
      className: 'B1',
      parentName: 'Ibu Maya Kusuma',
      parentEmail: 'maya.ortu@sipena.id',
      parentPhone: '0812-3100-0005',
      accessCode: 'SIP-ELENA05',
      teacherId: 'teacher-1',
      teacherName: 'Agni Pratistha Ramadhani',
      assessed: true,
      observedDate: '2026-12-03',
      cats: ['BSH', 'MB', 'MB', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'BB', 'MB', 'BB', 'MB', 'MB'],
      assist: Array(18).fill('Contoh atau demonstrasi'),
      generalNotes: 'Elena sudah mampu melakukan aktivitas dasar secara berurutan dan terus didampingi agar lebih percaya diri mencoba aktivitas baru.',
    },
    {
      id: 'child-farhan',
      name: 'Farhan Pratama',
      gender: 'Laki-laki',
      birthPlace: 'Gresik',
      birthDate: '2021-05-14',
      ageLabel: '5 tahun 7 bulan',
      className: 'B2',
      parentName: 'Bapak Budi Santoso',
      parentEmail: 'budi.ortu@sipena.id',
      parentPhone: '0812-3100-0006',
      accessCode: 'SIP-FARHAN06',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila Syafiya',
      assessed: true,
      observedDate: '2026-12-03',
      cats: ['BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'BSH'],
      assist: Array(18).fill('Mandiri'),
      generalNotes: 'Farhan cepat memahami instruksi dan berani mengeksplorasi permainan edukatif baru bersama teman kelompoknya.',
    },
    {
      id: 'child-gita',
      name: 'Gita Permata',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-01-22',
      ageLabel: '5 tahun 11 bulan',
      className: 'B2',
      parentName: 'Ibu Ratna Dewi',
      parentEmail: 'ratna.ortu@sipena.id',
      parentPhone: '0812-3100-0007',
      accessCode: 'SIP-GITA07',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila Syafiya',
      assessed: true,
      observedDate: '2026-12-03',
      cats: ['BSB', 'BSB', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'BSH', 'BSH', 'MB', 'BSB', 'BSH'],
      assist: Array(18).fill('Mandiri'),
      generalNotes: 'Gita sangat konsisten menjalankan rutinitas kelas secara mandiri dan menjadi contoh positif bagi teman sebaya saat merapikan mainan.',
    },
    {
      id: 'child-hafiz',
      name: 'Hafiz Ramadhan',
      gender: 'Laki-laki',
      birthPlace: 'Surabaya',
      birthDate: '2021-07-08',
      ageLabel: '5 tahun 5 bulan',
      className: 'B2',
      parentName: 'Bapak Rizal Hakim',
      parentEmail: 'rizal.ortu@sipena.id',
      parentPhone: '0812-3100-0008',
      accessCode: 'SIP-HAFIZ08',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila Syafiya',
      assessed: true,
      observedDate: '2026-12-04',
      cats: ['MB', 'MB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB', 'MB', 'BB', 'BSH', 'MB', 'MB', 'BB', 'MB', 'MB', 'MB', 'BB'],
      assist: Array(18).fill('Contoh atau demonstrasi'),
      generalNotes: 'Hafiz mulai terbiasa mencuci tangan dan mengikuti aktivitas kelompok, masih membutuhkan dukungan bertahap untuk memulai kegiatan mandiri.',
    },
    {
      id: 'child-intan',
      name: 'Intan Maharani',
      gender: 'Perempuan',
      birthPlace: 'Malang',
      birthDate: '2021-04-27',
      ageLabel: '5 tahun 8 bulan',
      className: 'B2',
      parentName: 'Ibu Dian Kartika',
      parentEmail: 'dian.ortu@sipena.id',
      parentPhone: '0812-3100-0009',
      accessCode: 'SIP-INTAN09',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila Syafiya',
      assessed: true,
      observedDate: '2026-12-04',
      cats: ['BSH', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'BSB', 'BSH', 'BSH', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB'],
      assist: Array(18).fill('Petunjuk verbal'),
      generalNotes: 'Intan tertib mengikuti urutan kegiatan harian serta mampu menentukan pilihan sentra bermainnya sendiri.',
    },
    {
      id: 'child-kenzie',
      name: 'Kenzie Alfarezi',
      gender: 'Laki-laki',
      birthPlace: 'Surabaya',
      birthDate: '2021-03-30',
      ageLabel: '5 tahun 9 bulan',
      className: 'B2',
      parentName: 'Bapak Yoga Pratama',
      parentEmail: 'yoga.ortu@sipena.id',
      parentPhone: '0812-3100-0010',
      accessCode: 'SIP-KENZIE10',
      teacherId: 'teacher-2',
      teacherName: 'Marsya Nabila Syafiya',
      assessed: true,
      observedDate: '2026-12-05',
      cats: ['BSH', 'BSH', 'BSB', 'BSH', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'MB', 'BSH', 'MB', 'BSH', 'BSH', 'BSB', 'BSH', 'BSH', 'MB'],
      assist: Array(18).fill('Mandiri'),
      generalNotes: 'Kenzie tekun menyelesaikan tugas konstruksi balok dan berani mencoba aktivitas seni yang baru diperkenalkan.',
    },
    {
      id: 'child-laila',
      name: 'Laila Azzahra',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-08-12',
      ageLabel: '5 tahun 4 bulan',
      className: 'B3',
      parentName: 'Ibu Nadia Rahma',
      parentEmail: 'nadia.ortu@sipena.id',
      parentPhone: '0812-3100-0011',
      accessCode: 'SIP-LAILA11',
      teacherId: 'teacher-3',
      teacherName: 'Nuraini Chandra Dewi',
      assessed: true,
      observedDate: '2026-12-05',
      cats: ['BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'BSH', 'MB', 'MB', 'MB', 'BSH', 'MB', 'BSH', 'MB'],
      assist: Array(18).fill('Petunjuk verbal'),
      generalNotes: 'Laila kooperatif dalam permainan kelompok dan menunjukkan kemajuan baik saat memilih kegiatan pagi.',
    },
    {
      id: 'child-naufal',
      name: 'Naufal Hakim',
      gender: 'Laki-laki',
      birthPlace: 'Sidoarjo',
      birthDate: '2020-12-19',
      ageLabel: '6 tahun',
      className: 'B3',
      parentName: 'Bapak Arif Nugroho',
      parentEmail: 'arif.ortu@sipena.id',
      parentPhone: '0812-3100-0012',
      accessCode: 'SIP-NAUFAL12',
      teacherId: 'teacher-3',
      teacherName: 'Nuraini Chandra Dewi',
      assessed: true,
      observedDate: '2026-12-05',
      cats: ['BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'BSH', 'BSB', 'BSH', 'BSB', 'BSH', 'BSH', 'MB', 'BSB', 'BSH'],
      assist: Array(18).fill('Mandiri'),
      generalNotes: 'Naufal sudah sangat siap dalam berbagai aspek kemandirian, disiplin menaati kesepakatan kelas, dan aktif membantu teman.',
    },
    {
      id: 'child-olivia',
      name: 'Olivia Santoso',
      gender: 'Perempuan',
      birthPlace: 'Surabaya',
      birthDate: '2021-05-03',
      ageLabel: '5 tahun 7 bulan',
      className: 'B3',
      parentName: 'Ibu Lina Santoso',
      parentEmail: 'lina.ortu@sipena.id',
      parentPhone: '0812-3100-0013',
      accessCode: 'SIP-OLIVIA13',
      teacherId: 'teacher-3',
      teacherName: 'Nuraini Chandra Dewi',
      assessed: false,
    },
    {
      id: 'child-rafi',
      name: 'Rafi Kurniawan',
      gender: 'Laki-laki',
      birthPlace: 'Surabaya',
      birthDate: '2021-06-21',
      ageLabel: '5 tahun 6 bulan',
      className: 'B3',
      parentName: 'Bapak Teguh Kurniawan',
      parentEmail: 'teguh.ortu@sipena.id',
      parentPhone: '0812-3100-0014',
      accessCode: 'SIP-RAFI14',
      teacherId: 'teacher-3',
      teacherName: 'Nuraini Chandra Dewi',
      assessed: false,
    },
    {
      id: 'child-zahra',
      name: 'Zahra Salsabila',
      gender: 'Perempuan',
      birthPlace: 'Gresik',
      birthDate: '2021-02-09',
      ageLabel: '5 tahun 10 bulan',
      className: 'B3',
      parentName: 'Ibu Putri Salsabila',
      parentEmail: 'putri.ortu@sipena.id',
      parentPhone: '0812-3100-0015',
      accessCode: 'SIP-ZAHRA15',
      teacherId: 'teacher-3',
      teacherName: 'Nuraini Chandra Dewi',
      assessed: false,
    },
  ];

  const insertChild = db.prepare(`
    INSERT OR IGNORE INTO children (
      id, name, gender, birth_place, birth_date, age_label, group_name, class_name,
      parent_name, parent_email, parent_phone, access_code, access_code_active,
      photo_url, photo_consent, photo_restricted, is_demo, created_by, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'B', ?, ?, ?, ?, ?, 1, '', 1, 0, 1, ?, ?, ?)
  `);

  const insertAssessment = db.prepare(`
    INSERT OR IGNORE INTO assessments (
      id, child_id, teacher_id, teacher_name, observed_date, period, status,
      items_json, indicator_scores_json, total_score, max_score, category_counts_json,
      dominant_assistance, general_notes, is_demo, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `);

  for (const c of extraChildren) {
    const countRow = db.prepare(`SELECT COUNT(*) as cnt FROM children`).get() as { cnt: number };
    if (countRow.cnt >= 15) break;

    insertChild.run(
      c.id,
      c.name,
      c.gender,
      c.birthPlace,
      c.birthDate,
      c.ageLabel,
      c.className,
      c.parentName,
      c.parentEmail,
      c.parentPhone,
      c.accessCode,
      c.teacherName,
      now,
      now,
    );

    if (c.assessed && c.cats && c.assist) {
      const items = buildItemsFromCategories(
        c.cats,
        c.assist,
        Array(18).fill(`Observasi aktivitas harian kelas ${c.className}`),
        Array(18).fill(`Kegiatan kemandirian kelompok ${c.className}`),
        Array(18).fill('Observasi terstruktur periode akhir semester.'),
      );
      const summary = computeAssessmentSummary(items);
      const obsIso = `${c.observedDate || '2026-12-04'}T10:00:00.000Z`;
      insertAssessment.run(
        `assess-${c.id}-1`,
        c.id,
        c.teacherId,
        c.teacherName,
        c.observedDate || '2026-12-04',
        'Semester 1 — Akhir (November–Desember)',
        JSON.stringify(summary.normalizedItems),
        JSON.stringify(summary.indicatorScores),
        summary.totalScore,
        summary.maxScore,
        JSON.stringify(summary.categoryCounts),
        summary.dominantAssistance,
        c.generalNotes || '',
        obsIso,
        obsIso,
      );
    }
  }

  db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('demo_children_15_seeded', 'true')`).run();
}

export function syncSeededParentNames(): void {
  const parentOne = db
    .prepare(`SELECT id, name, email FROM users WHERE id = 'parent-1'`)
    .get() as { id: string; name: string; email: string } | undefined;

  if (parentOne && (parentOne.name === 'Ibu Rina' || parentOne.email === 'rina.ortu@sipena.id')) {
    const emailTaken = db
      .prepare(`SELECT id FROM users WHERE LOWER(email) = ? AND id != 'parent-1'`)
      .get('salsa.ortu@sipena.id');
    if (!emailTaken) {
      db.prepare(`UPDATE users SET name = ?, email = ? WHERE id = 'parent-1'`).run(
        'Salsa Dwi Aprilia Arum',
        'salsa.ortu@sipena.id',
      );
    } else {
      db.prepare(`UPDATE users SET name = ? WHERE id = 'parent-1'`).run('Salsa Dwi Aprilia Arum');
    }
  }

  db.prepare(`
    UPDATE children SET parent_name = ?, parent_email = ?
    WHERE id = 'child-aisyah' AND (parent_name = 'Ibu Rina' OR parent_email = 'rina.ortu@sipena.id')
  `).run('Salsa Dwi Aprilia Arum', 'salsa.ortu@sipena.id');

  db.prepare(`
    UPDATE children SET parent_name = ?, parent_email = ?
    WHERE id = 'child-bima' AND (parent_name = 'Bapak Andi' OR parent_email = 'andi.ortu@sipena.id')
  `).run('Aprilia Nur Alifah', 'aprilia.ortu@sipena.id');

  db.prepare(`
    UPDATE children SET parent_name = ?, parent_email = ?
    WHERE id = 'child-citra' AND (parent_name = 'Ibu Sari Wulandari' OR parent_email = 'sari.ortu@sipena.id')
  `).run('Resdia Bella Dwi Rahmawati', 'resdia.ortu@sipena.id');

  db.prepare(`
    UPDATE communications SET author_name = 'Salsa Dwi Aprilia Arum'
    WHERE child_id = 'child-aisyah' AND author_name = 'Ibu Rina'
  `).run();
  db.prepare(`
    UPDATE communications SET author_name = 'Aprilia Nur Alifah'
    WHERE child_id = 'child-bima' AND author_name = 'Bapak Andi'
  `).run();
  db.prepare(`
    UPDATE communication_replies
    SET content = REPLACE(REPLACE(content, 'Ibu Rina', 'Ibu Salsa Dwi Aprilia Arum'), 'Bapak Andi', 'Ibu Aprilia Nur Alifah')
    WHERE content LIKE '%Ibu Rina%' OR content LIKE '%Bapak Andi%'
  `).run();
  db.prepare(`
    UPDATE notifications
    SET message = REPLACE(REPLACE(message, 'Ibu Rina', 'Salsa Dwi Aprilia Arum'), 'Bapak Andi', 'Aprilia Nur Alifah')
    WHERE message LIKE '%Ibu Rina%' OR message LIKE '%Bapak Andi%'
  `).run();
}

