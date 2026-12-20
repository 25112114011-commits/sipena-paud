import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  db,
  ensureDemoChildFeedback,
  ensureDemoPhotoDocs,
  ensureDemoReports,
  ensureFifteenDemoChildren,
  hashPassword,
  initSchema,
  seedInitialData,
  syncSeededParentNames,
  syncSeededTeacherNames,
  UPLOAD_DIR,
  verifyPassword,
} from './server/db.ts';
import {
  computeAssessmentSummary,
  INDICATORS,
} from './src/data/instrument.ts';
import type {
  AssessmentItemEntry,
  CategoryCode,
  UserRole,
} from './src/types/sipena.ts';

dotenv.config();

initSchema();
seedInitialData();
syncSeededTeacherNames();
ensureFifteenDemoChildren();
syncSeededParentNames();
ensureDemoChildFeedback();
ensureDemoPhotoDocs();
ensureDemoReports();

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  userId: string;
  role: UserRole;
  exp: number;
}

interface AuthedUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  title: string;
  avatarUrl: string;
  phone: string;
  isActive: boolean;
  linkedChildIds: string[];
}

interface AuthedRequest extends Request {
  user?: AuthedUser;
}

function signToken(payload: TokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.userId || !parsed.role || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function getLinkedChildIds(userId: string): string[] {
  const rows = db
    .prepare(`SELECT child_id FROM parent_child_links WHERE parent_user_id = ?`)
    .all(userId) as Array<{ child_id: string }>;
  return rows.map((r) => r.child_id);
}

function getUserById(userId: string): AuthedUser | null {
  const row = db
    .prepare(`SELECT id, role, name, email, title, avatar_url, phone, is_active FROM users WHERE id = ?`)
    .get(userId) as
    | {
        id: string;
        role: UserRole;
        name: string;
        email: string;
        title: string;
        avatar_url: string;
        phone: string;
        is_active: number;
      }
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    email: row.email,
    title: row.title,
    avatarUrl: row.avatar_url,
    phone: row.phone,
    isActive: row.is_active === 1,
    linkedChildIds: row.role === 'parent' ? getLinkedChildIds(row.id) : [],
  };
}

function logAudit(
  userId: string,
  userName: string,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
): void {
  db.prepare(`
    INSERT INTO audit_logs (id, user_id, user_name, action, entity_type, entity_id, summary, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    `audit-${crypto.randomUUID()}`,
    userId,
    userName,
    action,
    entityType,
    entityId,
    summary,
    new Date().toISOString(),
  );
}

function createNotification(
  targetRole: UserRole,
  childId: string | null,
  type: string,
  title: string,
  message: string,
  linkMenu: string,
  targetUserId: string | null = null,
): void {
  db.prepare(`
    INSERT INTO notifications (id, target_role, target_user_id, child_id, type, title, message, is_read, link_menu, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
  `).run(
    `notif-${crypto.randomUUID()}`,
    targetRole,
    targetUserId,
    childId,
    type,
    title,
    message,
    linkMenu,
    new Date().toISOString(),
  );
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi Anda telah berakhir atau tidak valid. Silakan masuk kembali.' });
    return;
  }
  const user = getUserById(payload.userId);
  if (!user || !user.isActive) {
    res.status(403).json({ error: 'Akun Anda tidak aktif atau telah dinonaktifkan.' });
    return;
  }
  req.user = user;
  next();
}

function requireTeacher(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'teacher') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini hanya tersedia untuk akun Guru.' });
    return;
  }
  next();
}

function canAccessChild(user: AuthedUser, childId: string): boolean {
  if (user.role === 'teacher') return true;
  return user.linkedChildIds.includes(childId);
}

function getSchoolSettings(): Record<string, unknown> {
  const row = db
    .prepare(`SELECT value FROM settings WHERE key = 'school_settings'`)
    .get() as { value: string } | undefined;
  if (!row) {
    return {
      schoolName: 'TK Negeri Pembina Harapan Bangsa',
      npsn: '20561842',
      address: 'Jl. Pendidikan No. 18, Surabaya',
      headmaster: 'Dra. Hj. Ratna Kusuma, M.Pd.',
      academicYear: '2026/2027',
      defaultPeriod: 'Semester 1 — Akhir (November–Desember)',
      classes: ['B1', 'B2', 'B3'],
      privacyNotice: 'Data anak terlindungi oleh akses berbasis peran.',
      notifyAssessment: true,
      notifyFeedback: true,
    };
  }
  return JSON.parse(row.value) as Record<string, unknown>;
}

function formatChildRow(row: Record<string, unknown>): Record<string, unknown> {
  const childId = String(row.id);
  const latestAssess = db
    .prepare(
      `SELECT status, observed_date, period FROM assessments WHERE child_id = ? ORDER BY observed_date DESC, created_at DESC LIMIT 1`,
    )
    .get(childId) as { status: string; observed_date: string; period: string } | undefined;

  let assessmentStatus: 'Sudah Dinilai' | 'Draft' | 'Belum Dinilai' = 'Belum Dinilai';
  if (latestAssess) {
    assessmentStatus = latestAssess.status === 'completed' ? 'Sudah Dinilai' : 'Draft';
  }

  return {
    id: row.id,
    name: row.name,
    gender: row.gender,
    birthPlace: row.birth_place,
    birthDate: row.birth_date,
    ageLabel: row.age_label,
    groupName: row.group_name,
    className: row.class_name,
    parentName: row.parent_name,
    parentEmail: row.parent_email,
    parentPhone: row.parent_phone,
    accessCode: row.access_code,
    accessCodeActive: row.access_code_active === 1,
    photoUrl: row.photo_url,
    photoConsent: row.photo_consent === 1,
    photoRestricted: row.photo_restricted === 1,
    isDemo: row.is_demo === 1,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    assessmentStatus,
    latestAssessmentDate: latestAssess?.observed_date ?? '',
    latestPeriod: latestAssess?.period ?? '',
  };
}

function generateAccessCode(name: string): string {
  const clean = name
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 6) || 'ANAK';
  const suffix = crypto.randomInt(100, 999);
  return `SIP-${clean}${suffix}`;
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Serve uploaded files safely with boundary validation
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = path.basename(req.params.filename || '');
    if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
      res.status(400).json({ error: 'Nama berkas tidak valid.' });
      return;
    }
    const resolved = path.resolve(UPLOAD_DIR, filename);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }
    res.sendFile(resolved);
  });

  // ================= AUTH ROUTES =================
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password, role } = req.body as {
      email?: string;
      password?: string;
      role?: UserRole;
    };
    if (!email || !password || (role !== 'teacher' && role !== 'parent')) {
      res.status(400).json({ error: 'Email, password, dan jenis akun wajib diisi.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userRow = db
      .prepare(`SELECT * FROM users WHERE LOWER(email) = ?`)
      .get(normalizedEmail) as
      | {
          id: string;
          role: UserRole;
          name: string;
          email: string;
          password_hash: string;
          title: string;
          avatar_url: string;
          phone: string;
          is_active: number;
        }
      | undefined;

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Email atau kata sandi tidak sesuai.' });
      return;
    }

    if (userRow.role !== role) {
      res.status(403).json({
        error:
          userRow.role === 'teacher'
            ? 'Email ini terdaftar sebagai akun Guru. Silakan pilih tab Masuk Guru.'
            : 'Email ini terdaftar sebagai akun Orang Tua. Silakan pilih tab Masuk Orang Tua.',
      });
      return;
    }

    if (userRow.is_active !== 1) {
      res.status(403).json({
        error: 'Akun Anda saat ini dinonaktifkan. Hubungi administrator sekolah atau guru pengelola.',
      });
      return;
    }

    const user = getUserById(userRow.id)!;
    const token = signToken({
      userId: user.id,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({
      token,
      user,
      schoolSettings: getSchoolSettings(),
    });
  });

  app.post('/api/auth/parent-activate', (req: Request, res: Response) => {
    const { accessCode, name, email, password, phone } = req.body as {
      accessCode?: string;
      name?: string;
      email?: string;
      password?: string;
      phone?: string;
    };

    if (!accessCode || !email || !password || !name) {
      res.status(400).json({
        error: 'Kode akses anak, nama lengkap, email, dan kata sandi wajib diisi.',
      });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
      return;
    }

    const cleanCode = accessCode.trim().toUpperCase();
    const childRow = db
      .prepare(`SELECT id, name, access_code_active FROM children WHERE UPPER(access_code) = ?`)
      .get(cleanCode) as { id: string; name: string; access_code_active: number } | undefined;

    if (!childRow) {
      res.status(404).json({ error: 'Kode akses tidak ditemukan. Periksa kembali kode dari guru.' });
      return;
    }
    if (childRow.access_code_active !== 1) {
      res.status(403).json({
        error: 'Kode akses ini sedang dinonaktifkan oleh guru. Silakan minta pembaruan kode.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = db
      .prepare(`SELECT id, role, password_hash, is_active FROM users WHERE LOWER(email) = ?`)
      .get(normalizedEmail) as
      | { id: string; role: UserRole; password_hash: string; is_active: number }
      | undefined;

    const now = new Date().toISOString();
    let parentId: string;

    if (existing) {
      if (existing.role !== 'parent') {
        res.status(409).json({ error: 'Email tersebut sudah terdaftar sebagai akun Guru.' });
        return;
      }
      if (!verifyPassword(password, existing.password_hash)) {
        res.status(401).json({
          error: 'Email sudah terdaftar. Masukkan kata sandi akun Anda yang benar untuk menautkan kode anak.',
        });
        return;
      }
      if (existing.is_active !== 1) {
        res.status(403).json({ error: 'Akun orang tua sedang dinonaktifkan.' });
        return;
      }
      parentId = existing.id;
    } else {
      parentId = `parent-${crypto.randomUUID()}`;
      db.prepare(`
        INSERT INTO users (id, role, name, email, password_hash, title, avatar_url, phone, is_active, created_at, updated_at)
        VALUES (?, 'parent', ?, ?, ?, 'Orang Tua / Wali Murid', '', ?, 1, ?, ?)
      `).run(parentId, name.trim(), normalizedEmail, hashPassword(password), (phone || '').trim(), now, now);
    }

    db.prepare(`
      INSERT OR IGNORE INTO parent_child_links (id, parent_user_id, child_id, linked_at)
      VALUES (?, ?, ?, ?)
    `).run(`link-${crypto.randomUUID()}`, parentId, childRow.id, now);

    logAudit(
      parentId,
      name.trim(),
      'ACTIVATE_PARENT',
      'child',
      childRow.id,
      `Aktivasi akun orang tua dan penautan ke profil anak ${childRow.name}`,
    );

    const user = getUserById(parentId)!;
    const token = signToken({
      userId: user.id,
      role: user.role,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
    });

    res.json({
      token,
      user,
      schoolSettings: getSchoolSettings(),
      linkedChildName: childRow.name,
    });
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { email } = req.body as { email?: string };
    if (!email) {
      res.status(400).json({ error: 'Masukkan alamat email akun Anda.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const userRow = db
      .prepare(`SELECT id, name, is_active FROM users WHERE LOWER(email) = ?`)
      .get(normalizedEmail) as { id: string; name: string; is_active: number } | undefined;

    if (!userRow || userRow.is_active !== 1) {
      res.json({
        message: 'Jika email terdaftar dan aktif, kode pemulihan 6 digit telah dibuat.',
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 999999));
    const expires = Date.now() + 15 * 60 * 1000;
    db.prepare(`UPDATE users SET reset_code_hash = ?, reset_code_expires = ? WHERE id = ?`).run(
      hashPassword(code),
      expires,
      userRow.id,
    );

    const isProd = process.env.NODE_ENV === 'production';
    res.json({
      message: 'Kode pemulihan 6 digit berlaku selama 15 menit telah diterbitkan.',
      ...(isProd ? {} : { demoResetCode: code }),
    });
  });

  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    const { email, code, newPassword } = req.body as {
      email?: string;
      code?: string;
      newPassword?: string;
    };
    if (!email || !code || !newPassword || newPassword.length < 6) {
      res.status(400).json({
        error: 'Email, kode pemulihan, dan kata sandi baru (minimal 6 karakter) wajib diisi.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const userRow = db
      .prepare(`SELECT id, name, reset_code_hash, reset_code_expires FROM users WHERE LOWER(email) = ?`)
      .get(normalizedEmail) as
      | {
          id: string;
          name: string;
          reset_code_hash: string | null;
          reset_code_expires: number | null;
        }
      | undefined;

    if (
      !userRow ||
      !userRow.reset_code_hash ||
      !userRow.reset_code_expires ||
      Date.now() > userRow.reset_code_expires ||
      !verifyPassword(code.trim(), userRow.reset_code_hash)
    ) {
      res.status(400).json({ error: 'Kode pemulihan tidak valid atau telah kedaluwarsa.' });
      return;
    }

    db.prepare(`
      UPDATE users
      SET password_hash = ?, reset_code_hash = NULL, reset_code_expires = NULL, updated_at = ?
      WHERE id = ?
    `).run(hashPassword(newPassword), new Date().toISOString(), userRow.id);

    logAudit(userRow.id, userRow.name, 'RESET_PASSWORD', 'user', userRow.id, 'Reset kata sandi akun');
    res.json({ message: 'Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru.' });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({
      user: req.user,
      schoolSettings: getSchoolSettings(),
    });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const { name, title, phone, avatarUrl } = req.body as {
      name?: string;
      title?: string;
      phone?: string;
      avatarUrl?: string;
    };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi.' });
      return;
    }
    const safeAvatar =
      avatarUrl && (avatarUrl.startsWith('/uploads/') || avatarUrl.startsWith('/src/assets/'))
        ? avatarUrl
        : req.user!.avatarUrl;

    db.prepare(`
      UPDATE users SET name = ?, title = ?, phone = ?, avatar_url = ?, updated_at = ? WHERE id = ?
    `).run(
      name.trim(),
      (title ?? req.user!.title).trim(),
      (phone ?? req.user!.phone).trim(),
      safeAvatar,
      new Date().toISOString(),
      req.user!.id,
    );

    logAudit(req.user!.id, name.trim(), 'UPDATE_PROFILE', 'user', req.user!.id, 'Memperbarui profil pengguna');
    res.json({ user: getUserById(req.user!.id) });
  });

  app.put('/api/auth/password', requireAuth, (req: AuthedRequest, res: Response) => {
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      res.status(400).json({ error: 'Kata sandi saat ini dan kata sandi baru (min. 6 karakter) wajib diisi.' });
      return;
    }

    const row = db
      .prepare(`SELECT password_hash FROM users WHERE id = ?`)
      .get(req.user!.id) as { password_hash: string } | undefined;
    if (!row || !verifyPassword(currentPassword, row.password_hash)) {
      res.status(400).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }

    db.prepare(`UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`).run(
      hashPassword(newPassword),
      new Date().toISOString(),
      req.user!.id,
    );
    logAudit(req.user!.id, req.user!.name, 'CHANGE_PASSWORD', 'user', req.user!.id, 'Mengubah kata sandi pribadi');
    res.json({ message: 'Kata sandi berhasil diubah.' });
  });

  // ================= SAFE IMAGE UPLOAD =================
  app.post('/api/upload', requireAuth, (req: AuthedRequest, res: Response) => {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Berkas gambar tidak valid.' });
      return;
    }
    const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      res.status(400).json({ error: 'Format gambar harus JPG, PNG, atau WEBP.' });
      return;
    }
    const mime = match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 4 * 1024 * 1024) {
      res.status(400).json({ error: 'Ukuran gambar maksimal 4 MB.' });
      return;
    }
    const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
    const filename = `${crypto.randomUUID()}.${ext}`;
    const target = path.resolve(UPLOAD_DIR, filename);
    if (!target.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'Lokasi penyimpanan tidak valid.' });
      return;
    }
    fs.writeFileSync(target, buffer);
    res.json({ url: `/uploads/${filename}` });
  });

  // ================= SETTINGS & TEACHER MANAGEMENT =================
  app.get('/api/settings', requireAuth, (_req: AuthedRequest, res: Response) => {
    res.json({ schoolSettings: getSchoolSettings() });
  });

  app.put('/api/settings', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const current = getSchoolSettings();
    const updated = {
      ...current,
      ...req.body,
      classes: Array.isArray(req.body.classes) ? req.body.classes : current.classes,
    };
    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('school_settings', ?)`).run(
      JSON.stringify(updated),
    );
    logAudit(req.user!.id, req.user!.name, 'UPDATE_SETTINGS', 'settings', 'school_settings', 'Memperbarui pengaturan sekolah & sistem');
    res.json({ schoolSettings: updated });
  });

  app.get('/api/teachers', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const search = String(req.query.q || '').trim().toLowerCase();
    const rows = db
      .prepare(`SELECT id, role, name, email, title, avatar_url, phone, is_active, created_at FROM users WHERE role = 'teacher' ORDER BY created_at ASC`)
      .all() as Array<Record<string, unknown>>;

    const teachers = rows
      .filter((r) => {
        if (!search) return true;
        return (
          String(r.name).toLowerCase().includes(search) ||
          String(r.email).toLowerCase().includes(search) ||
          String(r.title).toLowerCase().includes(search)
        );
      })
      .map((r) => ({
        id: r.id,
        role: r.role,
        name: r.name,
        email: r.email,
        title: r.title,
        avatarUrl: r.avatar_url,
        phone: r.phone,
        isActive: r.is_active === 1,
        createdAt: r.created_at,
      }));

    res.json({ teachers });
  });

  app.post('/api/teachers', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const { name, email, title, password, phone } = req.body as {
      name?: string;
      email?: string;
      title?: string;
      password?: string;
      phone?: string;
    };
    if (!name || !email || !title || !password) {
      res.status(400).json({ error: 'Nama lengkap, email, jabatan, dan password awal wajib diisi.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password awal minimal 6 karakter.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const dup = db
      .prepare(`SELECT id FROM users WHERE LOWER(email) = ?`)
      .get(normalizedEmail);
    if (dup) {
      res.status(409).json({ error: 'Email sudah terdaftar. Email guru harus unik dan tidak boleh duplikat.' });
      return;
    }

    const id = `teacher-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO users (id, role, name, email, password_hash, title, avatar_url, phone, is_active, created_at, updated_at)
      VALUES (?, 'teacher', ?, ?, ?, ?, '', ?, 1, ?, ?)
    `).run(id, name.trim(), normalizedEmail, hashPassword(password), title.trim(), (phone || '').trim(), now, now);

    logAudit(req.user!.id, req.user!.name, 'CREATE_TEACHER', 'user', id, `Menambahkan akun guru baru: ${name.trim()} (${normalizedEmail})`);
    res.status(201).json({ teacher: getUserById(id) });
  });

  app.put('/api/teachers/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const targetId = req.params.id;
    const existing = db
      .prepare(`SELECT * FROM users WHERE id = ? AND role = 'teacher'`)
      .get(targetId) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Akun guru tidak ditemukan.' });
      return;
    }

    const { name, email, title, phone, isActive, newPassword } = req.body as {
      name?: string;
      email?: string;
      title?: string;
      phone?: string;
      isActive?: boolean;
      newPassword?: string;
    };

    if (typeof isActive === 'boolean' && !isActive && targetId === req.user!.id) {
      res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang digunakan.' });
      return;
    }

    const normalizedEmail = (email ?? String(existing.email)).trim().toLowerCase();
    if (normalizedEmail !== String(existing.email).toLowerCase()) {
      const dup = db
        .prepare(`SELECT id FROM users WHERE LOWER(email) = ? AND id != ?`)
        .get(normalizedEmail, targetId);
      if (dup) {
        res.status(409).json({ error: 'Email sudah digunakan oleh akun lain.' });
        return;
      }
    }

    const nextActive = typeof isActive === 'boolean' ? (isActive ? 1 : 0) : Number(existing.is_active);
    const nextHash =
      newPassword && newPassword.trim().length >= 6
        ? hashPassword(newPassword.trim())
        : String(existing.password_hash);

    db.prepare(`
      UPDATE users SET name = ?, email = ?, title = ?, phone = ?, is_active = ?, password_hash = ?, updated_at = ?
      WHERE id = ?
    `).run(
      (name ?? String(existing.name)).trim(),
      normalizedEmail,
      (title ?? String(existing.title)).trim(),
      (phone ?? String(existing.phone)).trim(),
      nextActive,
      nextHash,
      new Date().toISOString(),
      targetId,
    );

    logAudit(
      req.user!.id,
      req.user!.name,
      'UPDATE_TEACHER',
      'user',
      targetId,
      `Memperbarui data akun guru ${(name ?? String(existing.name)).trim()} (Aktif: ${nextActive === 1 ? 'Ya' : 'Tidak'})`,
    );

    res.json({ teacher: getUserById(targetId) });
  });

  // ================= CHILDREN ROUTES =================
  app.get('/api/children', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rows = db
      .prepare(`SELECT * FROM children ORDER BY is_demo DESC, name ASC`)
      .all() as Array<Record<string, unknown>>;

    const filtered = rows
      .filter((r) => user.role === 'teacher' || user.linkedChildIds.includes(String(r.id)))
      .map(formatChildRow);

    res.json({ children: filtered });
  });

  app.post('/api/children', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const body = req.body as Record<string, unknown>;
    const name = String(body.name || '').trim();
    const gender = body.gender === 'Laki-laki' ? 'Laki-laki' : 'Perempuan';
    const parentName = String(body.parentName || '').trim();
    if (!name || !parentName) {
      res.status(400).json({ error: 'Nama lengkap anak dan nama orang tua wajib diisi.' });
      return;
    }

    let accessCode = String(body.accessCode || '').trim().toUpperCase();
    if (!accessCode) {
      accessCode = generateAccessCode(name);
    }
    const dupCode = db
      .prepare(`SELECT id FROM children WHERE UPPER(access_code) = ?`)
      .get(accessCode);
    if (dupCode) {
      res.status(409).json({ error: 'Kode akses sudah digunakan anak lain. Gunakan kode lain.' });
      return;
    }

    const id = `child-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const photoUrl = String(body.photoUrl || '');

    db.prepare(`
      INSERT INTO children (
        id, name, gender, birth_place, birth_date, age_label, group_name, class_name,
        parent_name, parent_email, parent_phone, access_code, access_code_active,
        photo_url, photo_consent, photo_restricted, is_demo, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 1, 0, 0, ?, ?, ?)
    `).run(
      id,
      name,
      gender,
      String(body.birthPlace || '').trim(),
      String(body.birthDate || '').trim(),
      String(body.ageLabel || '5 tahun 6 bulan').trim(),
      String(body.groupName || 'B').trim(),
      String(body.className || 'B1').trim(),
      parentName,
      String(body.parentEmail || '').trim(),
      String(body.parentPhone || '').trim(),
      accessCode,
      photoUrl,
      req.user!.name,
      now,
      now,
    );

    logAudit(req.user!.id, req.user!.name, 'CREATE_CHILD', 'child', id, `Menambahkan data anak: ${name}`);
    const row = db.prepare(`SELECT * FROM children WHERE id = ?`).get(id) as Record<string, unknown>;
    res.status(201).json({ child: formatChildRow(row) });
  });

  app.put('/api/children/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const childId = req.params.id;
    const existing = db
      .prepare(`SELECT * FROM children WHERE id = ?`)
      .get(childId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Data anak tidak ditemukan.' });
      return;
    }

    const user = req.user!;
    if (!canAccessChild(user, childId)) {
      res.status(403).json({ error: 'Anda tidak memiliki izin mengakses data anak ini.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const now = new Date().toISOString();

    if (user.role === 'parent') {
      const nextConsent =
        typeof body.photoConsent === 'boolean' ? (body.photoConsent ? 1 : 0) : Number(existing.photo_consent);
      const nextRestricted =
        typeof body.photoRestricted === 'boolean'
          ? body.photoRestricted
            ? 1
            : 0
          : Number(existing.photo_restricted);
      db.prepare(`UPDATE children SET photo_consent = ?, photo_restricted = ?, updated_at = ? WHERE id = ?`).run(
        nextConsent,
        nextRestricted,
        now,
        childId,
      );
      logAudit(user.id, user.name, 'UPDATE_PHOTO_CONSENT', 'child', childId, `Memperbarui persetujuan foto anak ${String(existing.name)}`);
      const updated = db.prepare(`SELECT * FROM children WHERE id = ?`).get(childId) as Record<string, unknown>;
      res.json({ child: formatChildRow(updated) });
      return;
    }

    const nextCode = String(body.accessCode ?? existing.access_code).trim().toUpperCase();
    if (nextCode !== String(existing.access_code).toUpperCase()) {
      const dup = db
        .prepare(`SELECT id FROM children WHERE UPPER(access_code) = ? AND id != ?`)
        .get(nextCode, childId);
      if (dup) {
        res.status(409).json({ error: 'Kode akses sudah digunakan oleh anak lain.' });
        return;
      }
    }

    db.prepare(`
      UPDATE children SET
        name = ?, gender = ?, birth_place = ?, birth_date = ?, age_label = ?,
        group_name = ?, class_name = ?, parent_name = ?, parent_email = ?, parent_phone = ?,
        access_code = ?, access_code_active = ?, photo_url = ?, photo_consent = ?, photo_restricted = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      String(body.name ?? existing.name).trim(),
      body.gender === 'Laki-laki' || body.gender === 'Perempuan'
        ? body.gender
        : String(existing.gender),
      String(body.birthPlace ?? existing.birth_place).trim(),
      String(body.birthDate ?? existing.birth_date).trim(),
      String(body.ageLabel ?? existing.age_label).trim(),
      String(body.groupName ?? existing.group_name).trim(),
      String(body.className ?? existing.class_name).trim(),
      String(body.parentName ?? existing.parent_name).trim(),
      String(body.parentEmail ?? existing.parent_email).trim(),
      String(body.parentPhone ?? existing.parent_phone).trim(),
      nextCode,
      typeof body.accessCodeActive === 'boolean'
        ? body.accessCodeActive
          ? 1
          : 0
        : Number(existing.access_code_active),
      String(body.photoUrl ?? existing.photo_url),
      typeof body.photoConsent === 'boolean'
        ? body.photoConsent
          ? 1
          : 0
        : Number(existing.photo_consent),
      typeof body.photoRestricted === 'boolean'
        ? body.photoRestricted
          ? 1
          : 0
        : Number(existing.photo_restricted),
      now,
      childId,
    );

    logAudit(user.id, user.name, 'UPDATE_CHILD', 'child', childId, `Memperbarui data anak: ${String(body.name ?? existing.name)}`);
    const updated = db.prepare(`SELECT * FROM children WHERE id = ?`).get(childId) as Record<string, unknown>;
    res.json({ child: formatChildRow(updated) });
  });

  app.post('/api/children/:id/regenerate-code', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const childId = req.params.id;
    const existing = db
      .prepare(`SELECT id, name FROM children WHERE id = ?`)
      .get(childId) as { id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Data anak tidak ditemukan.' });
      return;
    }

    let newCode = generateAccessCode(existing.name);
    while (db.prepare(`SELECT id FROM children WHERE UPPER(access_code) = ?`).get(newCode)) {
      newCode = generateAccessCode(existing.name);
    }

    db.prepare(`UPDATE children SET access_code = ?, access_code_active = 1, updated_at = ? WHERE id = ?`).run(
      newCode,
      new Date().toISOString(),
      childId,
    );

    logAudit(req.user!.id, req.user!.name, 'REGENERATE_CODE', 'child', childId, `Memperbarui kode akses untuk ${existing.name}`);
    const updated = db.prepare(`SELECT * FROM children WHERE id = ?`).get(childId) as Record<string, unknown>;
    res.json({ child: formatChildRow(updated) });
  });

  app.delete('/api/children/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const childId = req.params.id;
    const existing = db
      .prepare(`SELECT id, name FROM children WHERE id = ?`)
      .get(childId) as { id: string; name: string } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Data anak tidak ditemukan.' });
      return;
    }

    db.prepare(`DELETE FROM parent_child_links WHERE child_id = ?`).run(childId);
    db.prepare(`DELETE FROM assessments WHERE child_id = ?`).run(childId);
    db.prepare(`DELETE FROM anecdotal_notes WHERE child_id = ?`).run(childId);
    db.prepare(`DELETE FROM photo_docs WHERE child_id = ?`).run(childId);
    db.prepare(`DELETE FROM child_stimulations WHERE child_id = ?`).run(childId);
    db.prepare(`DELETE FROM reports WHERE child_id = ?`).run(childId);
    db.prepare(`DELETE FROM children WHERE id = ?`).run(childId);

    logAudit(req.user!.id, req.user!.name, 'DELETE_CHILD', 'child', childId, `Menghapus data anak: ${existing.name}`);
    res.json({ success: true });
  });

  app.post('/api/parent/link-child', requireAuth, (req: AuthedRequest, res: Response) => {
    if (req.user!.role !== 'parent') {
      res.status(403).json({ error: 'Hanya untuk akun orang tua.' });
      return;
    }
    const cleanCode = String(req.body.accessCode || '').trim().toUpperCase();
    const childRow = db
      .prepare(`SELECT id, name, access_code_active FROM children WHERE UPPER(access_code) = ?`)
      .get(cleanCode) as { id: string; name: string; access_code_active: number } | undefined;

    if (!childRow || childRow.access_code_active !== 1) {
      res.status(404).json({ error: 'Kode akses tidak ditemukan atau sedang nonaktif.' });
      return;
    }

    db.prepare(`
      INSERT OR IGNORE INTO parent_child_links (id, parent_user_id, child_id, linked_at)
      VALUES (?, ?, ?, ?)
    `).run(`link-${crypto.randomUUID()}`, req.user!.id, childRow.id, new Date().toISOString());

    res.json({ user: getUserById(req.user!.id), linkedChildName: childRow.name });
  });

  // ================= ASSESSMENTS ROUTES =================
  app.get('/api/assessments', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rows = db
      .prepare(`
        SELECT a.*, c.name as child_name, c.class_name as child_class
        FROM assessments a
        JOIN children c ON c.id = a.child_id
        ORDER BY a.observed_date DESC, a.created_at DESC
      `)
      .all() as Array<Record<string, unknown>>;

    const assessments = rows
      .filter((r) => {
        if (user.role === 'teacher') return true;
        return user.linkedChildIds.includes(String(r.child_id)) && r.status === 'completed';
      })
      .map((r) => ({
        id: r.id,
        childId: r.child_id,
        childName: r.child_name,
        childClass: r.child_class,
        teacherId: r.teacher_id,
        teacherName: r.teacher_name,
        observedDate: r.observed_date,
        period: r.period,
        status: r.status,
        items: JSON.parse(String(r.items_json)),
        indicatorScores: JSON.parse(String(r.indicator_scores_json)),
        totalScore: r.total_score,
        maxScore: r.max_score,
        categoryCounts: JSON.parse(String(r.category_counts_json)),
        dominantAssistance: r.dominant_assistance,
        generalNotes: r.general_notes,
        isDemo: r.is_demo === 1,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));

    res.json({ assessments });
  });

  app.post('/api/assessments', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const { childId, observedDate, period, status, items, generalNotes } = req.body as {
      childId?: string;
      observedDate?: string;
      period?: string;
      status?: 'draft' | 'completed';
      items?: AssessmentItemEntry[];
      generalNotes?: string;
    };

    if (!childId || !observedDate || !period || !Array.isArray(items)) {
      res.status(400).json({ error: 'Data anak, tanggal pengamatan, periode, dan butir penilaian wajib diisi.' });
      return;
    }

    const child = db.prepare(`SELECT id, name FROM children WHERE id = ?`).get(childId) as
      | { id: string; name: string }
      | undefined;
    if (!child) {
      res.status(404).json({ error: 'Data anak tidak ditemukan.' });
      return;
    }

    const summary = computeAssessmentSummary(items);
    const id = `assess-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const safeStatus = status === 'completed' ? 'completed' : 'draft';

    db.prepare(`
      INSERT INTO assessments (
        id, child_id, teacher_id, teacher_name, observed_date, period, status,
        items_json, indicator_scores_json, total_score, max_score, category_counts_json,
        dominant_assistance, general_notes, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      childId,
      req.user!.id,
      req.user!.name,
      observedDate,
      period,
      safeStatus,
      JSON.stringify(summary.normalizedItems),
      JSON.stringify(summary.indicatorScores),
      summary.totalScore,
      summary.maxScore,
      JSON.stringify(summary.categoryCounts),
      summary.dominantAssistance,
      String(generalNotes || '').trim(),
      now,
      now,
    );

    if (safeStatus === 'completed') {
      createNotification(
        'teacher',
        childId,
        'assessment_new',
        'Penilaian Baru Disimpan',
        `${req.user!.name} menyelesaikan penilaian ${child.name} (${period}).`,
        'hasil-penilaian',
      );
      createNotification(
        'parent',
        childId,
        'assessment_new',
        'Hasil Penilaian Terbaru',
        `Penilaian kemandirian ${child.name} untuk periode ${period} telah tersedia.`,
        'hasil-penilaian',
      );
    } else {
      createNotification(
        'teacher',
        childId,
        'assessment_draft',
        'Draft Penilaian Belum Selesai',
        `Draft penilaian ${child.name} disimpan oleh ${req.user!.name} dan perlu diselesaikan.`,
        'penilaian',
      );
    }

    logAudit(
      req.user!.id,
      req.user!.name,
      safeStatus === 'completed' ? 'COMPLETE_ASSESSMENT' : 'SAVE_DRAFT_ASSESSMENT',
      'assessment',
      id,
      `${safeStatus === 'completed' ? 'Menyelesaikan' : 'Menyimpan draft'} penilaian ${child.name} (${period})`,
    );

    res.status(201).json({ id, summary });
  });

  app.put('/api/assessments/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const id = req.params.id;
    const existing = db.prepare(`SELECT * FROM assessments WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Data penilaian tidak ditemukan.' });
      return;
    }

    const { observedDate, period, status, items, generalNotes } = req.body as {
      observedDate?: string;
      period?: string;
      status?: 'draft' | 'completed';
      items?: AssessmentItemEntry[];
      generalNotes?: string;
    };

    const summary = computeAssessmentSummary(
      Array.isArray(items) ? items : JSON.parse(String(existing.items_json)),
    );
    const safeStatus = status === 'completed' ? 'completed' : 'draft';
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE assessments SET
        observed_date = ?, period = ?, status = ?,
        items_json = ?, indicator_scores_json = ?, total_score = ?, max_score = ?,
        category_counts_json = ?, dominant_assistance = ?, general_notes = ?, updated_at = ?
      WHERE id = ?
    `).run(
      observedDate ?? String(existing.observed_date),
      period ?? String(existing.period),
      safeStatus,
      JSON.stringify(summary.normalizedItems),
      JSON.stringify(summary.indicatorScores),
      summary.totalScore,
      summary.maxScore,
      JSON.stringify(summary.categoryCounts),
      summary.dominantAssistance,
      String(generalNotes ?? existing.general_notes).trim(),
      now,
      id,
    );

    logAudit(req.user!.id, req.user!.name, 'UPDATE_ASSESSMENT', 'assessment', id, `Memperbarui penilaian periode ${period ?? existing.period}`);
    res.json({ id, summary });
  });

  app.delete('/api/assessments/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const id = req.params.id;
    db.prepare(`DELETE FROM assessments WHERE id = ?`).run(id);
    logAudit(req.user!.id, req.user!.name, 'DELETE_ASSESSMENT', 'assessment', id, `Menghapus data penilaian`);
    res.json({ success: true });
  });

  // ================= ANECDOTAL NOTES =================
  app.get('/api/anecdotal-notes', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rows = db
      .prepare(`
        SELECT n.*, c.name as child_name
        FROM anecdotal_notes n
        JOIN children c ON c.id = n.child_id
        ORDER BY n.date_time DESC, n.created_at DESC
      `)
      .all() as Array<Record<string, unknown>>;

    const notes = rows
      .filter((r) => canAccessChild(user, String(r.child_id)))
      .map((r) => ({
        id: r.id,
        childId: r.child_id,
        childName: r.child_name,
        teacherId: r.teacher_id,
        teacherName: r.teacher_name,
        dateTime: r.date_time,
        activity: r.activity,
        situation: r.situation,
        observedBehavior: r.observed_behavior,
        assistanceLevel: r.assistance_level,
        interpretation: r.interpretation,
        followUp: r.follow_up,
        isDemo: r.is_demo === 1,
        createdAt: r.created_at,
      }));

    res.json({ notes });
  });

  app.post('/api/anecdotal-notes', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const {
      childId,
      dateTime,
      activity,
      situation,
      observedBehavior,
      assistanceLevel,
      interpretation,
      followUp,
    } = req.body as Record<string, string>;

    if (!childId || !dateTime || !activity || !observedBehavior) {
      res.status(400).json({ error: 'Nama anak, tanggal/waktu, kegiatan, dan perilaku terlihat wajib diisi.' });
      return;
    }
    const child = db.prepare(`SELECT id, name FROM children WHERE id = ?`).get(childId) as
      | { id: string; name: string }
      | undefined;
    if (!child) {
      res.status(404).json({ error: 'Anak tidak ditemukan.' });
      return;
    }

    const id = `note-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO anecdotal_notes (
        id, child_id, teacher_id, teacher_name, date_time, activity,
        situation, observed_behavior, assistance_level, interpretation, follow_up, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      id,
      childId,
      req.user!.id,
      req.user!.name,
      dateTime,
      activity.trim(),
      (situation || '').trim(),
      observedBehavior.trim(),
      assistanceLevel || 'Petunjuk verbal',
      (interpretation || '').trim(),
      (followUp || '').trim(),
      now,
    );

    createNotification(
      'parent',
      childId,
      'anecdotal_new',
      'Catatan Anekdot Baru',
      `${req.user!.name} menambahkan catatan anekdot baru untuk ${child.name}.`,
      'anekdot',
    );
    logAudit(req.user!.id, req.user!.name, 'CREATE_ANECDOTE', 'anecdotal_note', id, `Menambahkan catatan anekdot untuk ${child.name}`);
    res.status(201).json({ id });
  });

  app.delete('/api/anecdotal-notes/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    db.prepare(`DELETE FROM anecdotal_notes WHERE id = ?`).run(req.params.id);
    logAudit(req.user!.id, req.user!.name, 'DELETE_ANECDOTE', 'anecdotal_note', req.params.id, 'Menghapus catatan anekdot');
    res.json({ success: true });
  });

  // ================= PHOTO DOCUMENTATION =================
  app.get('/api/photos', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rows = db
      .prepare(`
        SELECT p.*, c.name as child_name, c.photo_consent, c.photo_restricted
        FROM photo_docs p
        JOIN children c ON c.id = p.child_id
        ORDER BY p.date DESC, p.created_at DESC
      `)
      .all() as Array<Record<string, unknown>>;

    const photos = rows
      .filter((r) => {
        if (user.role === 'teacher') return true;
        if (!user.linkedChildIds.includes(String(r.child_id))) return false;
        // Respect parent photo consent / access restriction
        if (r.photo_restricted === 1 || r.photo_consent === 0) return false;
        return true;
      })
      .map((r) => ({
        id: r.id,
        childId: r.child_id,
        childName: r.child_name,
        teacherId: r.teacher_id,
        teacherName: r.teacher_name,
        activityName: r.activity_name,
        date: r.date,
        indicatorId: r.indicator_id,
        indicatorName: r.indicator_name,
        caption: r.caption,
        imageUrl: r.image_url,
        isDemo: r.is_demo === 1,
        createdAt: r.created_at,
      }));

    res.json({ photos });
  });

  app.post('/api/photos', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const { childId, activityName, date, indicatorId, caption, imageUrl } = req.body as {
      childId?: string;
      activityName?: string;
      date?: string;
      indicatorId?: number;
      caption?: string;
      imageUrl?: string;
    };

    if (!childId || !activityName || !date || !indicatorId || !imageUrl) {
      res.status(400).json({ error: 'Data anak, nama kegiatan, tanggal, indikator, dan gambar wajib diisi.' });
      return;
    }

    const child = db
      .prepare(`SELECT id, name, photo_consent FROM children WHERE id = ?`)
      .get(childId) as { id: string; name: string; photo_consent: number } | undefined;
    if (!child) {
      res.status(404).json({ error: 'Anak tidak ditemukan.' });
      return;
    }
    if (child.photo_consent !== 1) {
      res.status(403).json({
        error: `Orang tua ${child.name} belum mengaktifkan persetujuan dokumentasi foto.`,
      });
      return;
    }

    const indName = INDICATORS.find((i) => i.id === Number(indicatorId))?.name ?? 'Kemandirian';
    const id = `photo-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO photo_docs (
        id, child_id, teacher_id, teacher_name, activity_name, date,
        indicator_id, indicator_name, caption, image_url, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      id,
      childId,
      req.user!.id,
      req.user!.name,
      activityName.trim(),
      date,
      Number(indicatorId),
      indName,
      (caption || '').trim(),
      imageUrl,
      now,
    );

    createNotification(
      'teacher',
      childId,
      'photo_new',
      'Dokumentasi Foto Baru',
      `${req.user!.name} mengunggah foto kegiatan "${activityName.trim()}" untuk ${child.name}.`,
      'dokumentasi',
    );
    createNotification(
      'parent',
      childId,
      'photo_new',
      'Dokumentasi Foto Baru',
      `Dokumentasi foto kegiatan "${activityName.trim()}" untuk ${child.name} telah diunggah.`,
      'dokumentasi',
    );
    logAudit(req.user!.id, req.user!.name, 'UPLOAD_PHOTO', 'photo_doc', id, `Mengunggah dokumentasi foto untuk ${child.name}`);
    res.status(201).json({ id });
  });

  app.delete('/api/photos/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    db.prepare(`DELETE FROM photo_docs WHERE id = ?`).run(req.params.id);
    logAudit(req.user!.id, req.user!.name, 'DELETE_PHOTO', 'photo_doc', req.params.id, 'Menghapus dokumentasi foto');
    res.json({ success: true });
  });

  // ================= STIMULATION ACTIVITIES =================
  app.get('/api/stimulations', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const activities = (
      db.prepare(`SELECT * FROM stimulation_activities ORDER BY indicator_id ASC`).all() as Array<Record<string, unknown>>
    ).map((r) => ({
      id: r.id,
      indicatorId: r.indicator_id,
      indicatorName: r.indicator_name,
      title: r.title,
      goal: r.goal,
      materials: r.materials,
      steps: JSON.parse(String(r.steps_json)),
      teacherTips: r.teacher_tips,
      parentTips: r.parent_tips,
      illustrationKey: r.illustration_key,
    }));

    const recRows = db
      .prepare(`
        SELECT cs.*, c.name as child_name, sa.title as activity_title, sa.indicator_name
        FROM child_stimulations cs
        JOIN children c ON c.id = cs.child_id
        JOIN stimulation_activities sa ON sa.id = cs.activity_id
        ORDER BY cs.assigned_at DESC
      `)
      .all() as Array<Record<string, unknown>>;

    const recommendations = recRows
      .filter((r) => canAccessChild(user, String(r.child_id)))
      .map((r) => ({
        id: r.id,
        childId: r.child_id,
        childName: r.child_name,
        activityId: r.activity_id,
        activityTitle: r.activity_title,
        indicatorName: r.indicator_name,
        teacherId: r.teacher_id,
        teacherName: r.teacher_name,
        note: r.note,
        assignedAt: r.assigned_at,
      }));

    res.json({ activities, recommendations });
  });

  app.post('/api/stimulations/recommend', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const { childId, activityId, note } = req.body as {
      childId?: string;
      activityId?: string;
      note?: string;
    };
    if (!childId || !activityId) {
      res.status(400).json({ error: 'Anak dan kegiatan stimulasi wajib dipilih.' });
      return;
    }

    const child = db.prepare(`SELECT id, name FROM children WHERE id = ?`).get(childId) as
      | { id: string; name: string }
      | undefined;
    const act = db.prepare(`SELECT id, title FROM stimulation_activities WHERE id = ?`).get(activityId) as
      | { id: string; title: string }
      | undefined;
    if (!child || !act) {
      res.status(404).json({ error: 'Data anak atau kegiatan stimulasi tidak ditemukan.' });
      return;
    }

    const id = `rec-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO child_stimulations (id, child_id, activity_id, teacher_id, teacher_name, note, assigned_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, childId, activityId, req.user!.id, req.user!.name, (note || '').trim(), now);

    createNotification(
      'parent',
      childId,
      'stimulation_new',
      'Rekomendasi Stimulasi Baru',
      `${req.user!.name} merekomendasikan kegiatan "${act.title}" untuk ${child.name}.`,
      'stimulasi',
    );
    logAudit(req.user!.id, req.user!.name, 'RECOMMEND_STIMULATION', 'child_stimulation', id, `Memberikan rekomendasi "${act.title}" untuk ${child.name}`);
    res.status(201).json({ id });
  });

  app.delete('/api/stimulations/recommend/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    db.prepare(`DELETE FROM child_stimulations WHERE id = ?`).run(req.params.id);
    res.json({ success: true });
  });

  // ================= REPORTS =================
  app.get('/api/reports', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rows = db
      .prepare(`
        SELECT r.*, c.name as child_name
        FROM reports r
        JOIN children c ON c.id = r.child_id
        ORDER BY r.updated_at DESC
      `)
      .all() as Array<Record<string, unknown>>;

    const reports = rows
      .filter((r) => {
        if (user.role === 'teacher') return true;
        return user.linkedChildIds.includes(String(r.child_id)) && r.status === 'sent';
      })
      .map((r) => ({
        id: r.id,
        childId: r.child_id,
        childName: r.child_name,
        assessmentId: r.assessment_id,
        teacherId: r.teacher_id,
        teacherName: r.teacher_name,
        period: r.period,
        schoolName: r.school_name,
        strengths: r.strengths,
        needsStimulation: r.needs_stimulation,
        homeRecommendation: r.home_recommendation,
        teacherNotes: r.teacher_notes,
        status: r.status,
        sentAt: r.sent_at,
        isDemo: r.is_demo === 1,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));

    res.json({ reports });
  });

  app.post('/api/reports/generate', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const { childId, period } = req.body as { childId?: string; period?: string };
    if (!childId) {
      res.status(400).json({ error: 'Pilih anak terlebih dahulu.' });
      return;
    }
    const child = db.prepare(`SELECT * FROM children WHERE id = ?`).get(childId) as
      | Record<string, unknown>
      | undefined;
    if (!child) {
      res.status(404).json({ error: 'Data anak tidak ditemukan.' });
      return;
    }

    const assess = (
      period
        ? db
            .prepare(
              `SELECT * FROM assessments WHERE child_id = ? AND period = ? AND status = 'completed' ORDER BY observed_date DESC LIMIT 1`,
            )
            .get(childId, period)
        : db
            .prepare(
              `SELECT * FROM assessments WHERE child_id = ? AND status = 'completed' ORDER BY observed_date DESC LIMIT 1`,
            )
            .get(childId)
    ) as Record<string, unknown> | undefined;

    const school = getSchoolSettings();
    const childName = String(child.name);

    let strengths = `${childName} mulai menunjukkan kesiapan dalam mengikuti rutinitas kelas dan aktivitas sehari-hari bersama teman sebaya.`;
    let needsStimulation = `${childName} masih perlu pendampingan bertahap dalam membangun konsistensi kemandirian serta keberanian mencoba kegiatan baru.`;
    let homeRecommendation = `Libatkan ${childName} dalam pilihan sederhana di rumah dan beri waktu bagi anak menyelesaikan tugas harian ringan secara mandiri sebelum dibantu.`;
    let teacherNotes = `Pengamatan dilakukan secara berkelanjutan melalui kegiatan sentra dengan pendekatan bantuan bertahap (scaffolding).`;

    if (assess) {
      const indScores = JSON.parse(String(assess.indicator_scores_json)) as Array<{
        indicatorName: string;
        score: number;
      }>;
      const sorted = [...indScores].sort((a, b) => b.score - a.score);
      const top = sorted.slice(0, 4).map((i) => i.indicatorName.toLowerCase());
      const low = sorted.slice(-3).map((i) => i.indicatorName.toLowerCase());
      strengths = `${childName} telah menunjukkan perkembangan kemandirian yang positif terutama pada aspek ${top.join(', ')}.`;
      needsStimulation = `Stimulasi lanjutan difokuskan untuk memperkuat aspek ${low.join(', ')} agar semakin konsisten di berbagai kesempatan.`;
      if (String(assess.general_notes || '').trim()) {
        teacherNotes = String(assess.general_notes);
      }
    }

    res.json({
      draft: {
        childId,
        assessmentId: assess ? String(assess.id) : '',
        period: String(period || assess?.period || school.defaultPeriod),
        schoolName: String(school.schoolName),
        strengths,
        needsStimulation,
        homeRecommendation,
        teacherNotes,
      },
    });
  });

  app.post('/api/reports', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const {
      childId,
      assessmentId,
      period,
      schoolName,
      strengths,
      needsStimulation,
      homeRecommendation,
      teacherNotes,
      status,
    } = req.body as Record<string, string>;

    if (!childId || !period || !strengths) {
      res.status(400).json({ error: 'Anak, periode, dan deskripsi kemampuan wajib diisi.' });
      return;
    }

    const child = db.prepare(`SELECT id, name FROM children WHERE id = ?`).get(childId) as
      | { id: string; name: string }
      | undefined;
    if (!child) {
      res.status(404).json({ error: 'Anak tidak ditemukan.' });
      return;
    }

    const safeStatus = status === 'sent' ? 'sent' : status === 'saved' ? 'saved' : 'draft';
    const id = `report-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    const sentAt = safeStatus === 'sent' ? now : null;

    db.prepare(`
      INSERT INTO reports (
        id, child_id, assessment_id, teacher_id, teacher_name, period, school_name,
        strengths, needs_stimulation, home_recommendation, teacher_notes,
        status, sent_at, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      childId,
      assessmentId || '',
      req.user!.id,
      req.user!.name,
      period,
      schoolName || String(getSchoolSettings().schoolName),
      strengths.trim(),
      (needsStimulation || '').trim(),
      (homeRecommendation || '').trim(),
      (teacherNotes || '').trim(),
      safeStatus,
      sentAt,
      now,
      now,
    );

    if (safeStatus === 'sent') {
      createNotification(
        'teacher',
        childId,
        'report_sent',
        'Laporan Berhasil Dikirim',
        `Laporan perkembangan ${child.name} (${period}) berhasil dikirim ke orang tua.`,
        'laporan',
      );
      createNotification(
        'parent',
        childId,
        'report',
        'Laporan Perkembangan Terbaru',
        `Laporan perkembangan ${child.name} (${period}) telah dikirim oleh ${req.user!.name}.`,
        'laporan',
      );
    }

    logAudit(req.user!.id, req.user!.name, 'CREATE_REPORT', 'report', id, `Membuat laporan perkembangan ${child.name} (${safeStatus})`);
    res.status(201).json({ id });
  });

  app.put('/api/reports/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    const id = req.params.id;
    const existing = db.prepare(`SELECT * FROM reports WHERE id = ?`).get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Laporan tidak ditemukan.' });
      return;
    }

    const body = req.body as Record<string, string>;
    const nextStatus =
      body.status === 'sent'
        ? 'sent'
        : body.status === 'saved'
          ? 'saved'
          : body.status === 'draft'
            ? 'draft'
            : String(existing.status);
    const now = new Date().toISOString();
    const sentAt =
      nextStatus === 'sent' ? String(existing.sent_at || now) : existing.sent_at ? String(existing.sent_at) : null;

    db.prepare(`
      UPDATE reports SET
        period = ?, school_name = ?, strengths = ?, needs_stimulation = ?,
        home_recommendation = ?, teacher_notes = ?, status = ?, sent_at = ?, updated_at = ?
      WHERE id = ?
    `).run(
      body.period ?? String(existing.period),
      body.schoolName ?? String(existing.school_name),
      body.strengths ?? String(existing.strengths),
      body.needsStimulation ?? String(existing.needs_stimulation),
      body.homeRecommendation ?? String(existing.home_recommendation),
      body.teacherNotes ?? String(existing.teacher_notes),
      nextStatus,
      sentAt,
      now,
      id,
    );

    if (nextStatus === 'sent' && existing.status !== 'sent') {
      const child = db
        .prepare(`SELECT name FROM children WHERE id = ?`)
        .get(String(existing.child_id)) as { name: string } | undefined;
      createNotification(
        'teacher',
        String(existing.child_id),
        'report_sent',
        'Laporan Berhasil Dikirim',
        `Laporan perkembangan ${child?.name || 'Anak'} berhasil dikirim ke orang tua.`,
        'laporan',
      );
      createNotification(
        'parent',
        String(existing.child_id),
        'report',
        'Laporan Perkembangan Terbaru',
        `Laporan perkembangan ${child?.name || 'Anak'} (${body.period ?? existing.period}) telah dikirim oleh ${req.user!.name}.`,
        'laporan',
      );
    }

    logAudit(req.user!.id, req.user!.name, 'UPDATE_REPORT', 'report', id, `Memperbarui laporan (${nextStatus})`);
    res.json({ id, status: nextStatus });
  });

  app.delete('/api/reports/:id', requireAuth, requireTeacher, (req: AuthedRequest, res: Response) => {
    db.prepare(`DELETE FROM reports WHERE id = ?`).run(req.params.id);
    logAudit(req.user!.id, req.user!.name, 'DELETE_REPORT', 'report', req.params.id, 'Menghapus laporan perkembangan');
    res.json({ success: true });
  });

  // ================= COMMUNICATIONS (SUGGESTIONS & REPORT FEEDBACK) =================
  app.get('/api/communications', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rows = db
      .prepare(`
        SELECT cm.*, c.name as child_name
        FROM communications cm
        JOIN children c ON c.id = cm.child_id
        ORDER BY cm.created_at DESC
      `)
      .all() as Array<Record<string, unknown>>;

    const replyRows = db
      .prepare(`SELECT * FROM communication_replies ORDER BY created_at ASC`)
      .all() as Array<Record<string, unknown>>;

    const items = rows
      .filter((r) => canAccessChild(user, String(r.child_id)))
      .map((r) => ({
        id: r.id,
        childId: r.child_id,
        childName: r.child_name,
        authorId: r.author_id,
        authorRole: r.author_role,
        authorName: r.author_name,
        type: r.type,
        title: r.title,
        content: r.content,
        date: r.date,
        reportId: r.report_id,
        feedbackAnswers: r.feedback_answers_json
          ? JSON.parse(String(r.feedback_answers_json))
          : null,
        replies: replyRows
          .filter((rp) => rp.communication_id === r.id)
          .map((rp) => ({
            id: rp.id,
            communicationId: rp.communication_id,
            authorId: rp.author_id,
            authorRole: rp.author_role,
            authorName: rp.author_name,
            content: rp.content,
            createdAt: rp.created_at,
          })),
        createdAt: r.created_at,
      }));

    res.json({ communications: items });
  });

  app.post('/api/communications', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const { childId, type, title, content, date, reportId, feedbackAnswers } = req.body as {
      childId?: string;
      type?: 'suggestion' | 'report_feedback';
      title?: string;
      content?: string;
      date?: string;
      reportId?: string;
      feedbackAnswers?: Record<string, string>;
    };

    if (!childId || !title || !content) {
      res.status(400).json({ error: 'Anak, judul, dan isi pesan wajib diisi.' });
      return;
    }
    if (!canAccessChild(user, childId)) {
      res.status(403).json({ error: 'Anda tidak memiliki akses ke profil anak ini.' });
      return;
    }

    const child = db.prepare(`SELECT id, name FROM children WHERE id = ?`).get(childId) as
      | { id: string; name: string }
      | undefined;
    if (!child) {
      res.status(404).json({ error: 'Data anak tidak ditemukan.' });
      return;
    }

    const safeType = type === 'report_feedback' ? 'report_feedback' : 'suggestion';
    const id = `comm-${crypto.randomUUID()}`;
    const now = new Date().toISOString();

    db.prepare(`
      INSERT INTO communications (
        id, child_id, author_id, author_role, author_name, type, title, content, date, report_id, feedback_answers_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      childId,
      user.id,
      user.role,
      user.name,
      safeType,
      title.trim(),
      content.trim(),
      date || now.slice(0, 10),
      reportId || null,
      feedbackAnswers ? JSON.stringify(feedbackAnswers) : null,
      now,
    );

    if (user.role === 'parent') {
      createNotification(
        'teacher',
        childId,
        safeType === 'report_feedback' ? 'feedback' : 'suggestion',
        safeType === 'report_feedback' ? 'Feedback Laporan Orang Tua' : 'Saran Orang Tua Baru',
        `${user.name} (${child.name}) mengirim: "${title.trim()}"`,
        'laporan',
      );
    }

    res.status(201).json({ id });
  });

  app.post('/api/communications/:id/reply', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const commId = req.params.id;
    const comm = db.prepare(`SELECT * FROM communications WHERE id = ?`).get(commId) as
      | Record<string, unknown>
      | undefined;
    if (!comm) {
      res.status(404).json({ error: 'Pesan tidak ditemukan.' });
      return;
    }
    if (!canAccessChild(user, String(comm.child_id))) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }

    const content = String(req.body.content || '').trim();
    if (!content) {
      res.status(400).json({ error: 'Isi balasan tidak boleh kosong.' });
      return;
    }

    const replyId = `reply-${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO communication_replies (id, communication_id, author_id, author_role, author_name, content, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(replyId, commId, user.id, user.role, user.name, content, now);

    if (user.role === 'teacher') {
      createNotification(
        'parent',
        String(comm.child_id),
        'reply',
        'Balasan Guru',
        `${user.name} menanggapi pesan "${String(comm.title)}".`,
        'feedback',
      );
    } else {
      createNotification(
        'teacher',
        String(comm.child_id),
        'feedback',
        'Balasan Orang Tua',
        `${user.name} membalas diskusi "${String(comm.title)}".`,
        'laporan',
      );
    }

    res.status(201).json({ id: replyId });
  });

  // ================= NOTIFICATIONS & AUDIT LOGS =================
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const rows = db
      .prepare(`SELECT * FROM notifications WHERE target_role = ? ORDER BY created_at DESC LIMIT 80`)
      .all(user.role) as Array<Record<string, unknown>>;

    const notifications = rows
      .filter((r) => {
        if (r.target_user_id && r.target_user_id !== user.id) return false;
        if (user.role === 'parent') {
          return r.child_id !== null && user.linkedChildIds.includes(String(r.child_id));
        }
        return true;
      })
      .map((r) => ({
        id: r.id,
        targetRole: r.target_role,
        targetUserId: r.target_user_id,
        childId: r.child_id,
        type: r.type,
        title: r.title,
        message: r.message,
        isRead: r.is_read === 1,
        linkMenu: r.link_menu,
        createdAt: r.created_at,
      }));

    res.json({ notifications });
  });

  app.put('/api/notifications/:id/read', requireAuth, (req: AuthedRequest, res: Response) => {
    db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ?`).run(req.params.id);
    res.json({ success: true });
  });

  app.put('/api/notifications/read-all', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    if (user.role === 'teacher') {
      db.prepare(`UPDATE notifications SET is_read = 1 WHERE target_role = 'teacher'`).run();
    } else if (user.linkedChildIds.length > 0) {
      const placeholders = user.linkedChildIds.map(() => '?').join(',');
      db.prepare(
        `UPDATE notifications SET is_read = 1 WHERE target_role = 'parent' AND child_id IN (${placeholders})`,
      ).run(...user.linkedChildIds);
    }
    res.json({ success: true });
  });

  app.get('/api/audit-logs', requireAuth, requireTeacher, (_req: AuthedRequest, res: Response) => {
    const rows = db
      .prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 60`)
      .all() as Array<Record<string, unknown>>;
    res.json({
      logs: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        userName: r.user_name,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        summary: r.summary,
        createdAt: r.created_at,
      })),
    });
  });

  // ================= VITE / STATIC MIDDLEWARE =================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIPENA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SIPENA server:', err);
  process.exit(1);
});
