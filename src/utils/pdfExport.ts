import { jsPDF } from 'jspdf';
import { CATEGORY_DETAILS, OBSERVATION_ITEMS } from '../data/instrument.ts';
import type {
  AnecdotalNote,
  AssessmentRecord,
  ChildRecord,
  DevelopmentReport,
  PhotoDoc,
  SchoolSettings,
} from '../types/sipena.ts';
import { formatIndonesianDate } from './api.ts';

function ensureSpace(doc: jsPDF, y: number, needed = 24): number {
  if (y + needed > 276) {
    doc.addPage();
    return 20;
  }
  return y;
}

function addWrappedText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight = 5.5,
): number {
  const lines = doc.splitTextToSize(text || '-', maxWidth) as string[];
  for (const line of lines) {
    y = ensureSpace(doc, y, lineHeight + 2);
    doc.text(line, x, y);
    y += lineHeight;
  }
  return y;
}

export function downloadAssessmentPdf(
  assessment: AssessmentRecord,
  child: ChildRecord | undefined,
  school: SchoolSettings,
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 16;
  const contentWidth = 178;

  // Header bar
  doc.setFillColor(15, 39, 68);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('SIPENA — HASIL PENILAIAN KEMANDIRIAN ANAK', margin, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${school.schoolName} · Tahun Ajaran ${school.academicYear}`, margin, 19);
  if (assessment.isDemo) {
    doc.text('LABEL: DATA DEMONSTRASI', margin, 24.5);
  }

  let y = 38;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Identitas Pengamatan', margin, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const metaRows = [
    [`Nama Anak: ${child?.name || assessment.childName || '-'}`, `Kelas / Kelompok: ${child?.className || '-'} (Kel. ${child?.groupName || 'B'})`],
    [`Usia: ${child?.ageLabel || '-'}`, `Jenis Kelamin: ${child?.gender || '-'}`],
    [`Guru Penilai: ${assessment.teacherName}`, `Tanggal Observasi: ${formatIndonesianDate(assessment.observedDate)}`],
    [`Periode: ${assessment.period}`, `Tingkat Bantuan Dominan: ${assessment.dominantAssistance}`],
  ];

  for (const [left, right] of metaRows) {
    doc.text(left, margin, y);
    doc.text(right, margin + 92, y);
    y += 5.5;
  }

  y += 3;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, margin + contentWidth, y);
  y += 7;

  // Score recap
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Rekapitulasi Kategori & Skor Pengolahan', margin, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const c = assessment.categoryCounts;
  doc.text(
    `Distribusi Kategori: BB = ${c.BB} butir   |   MB = ${c.MB} butir   |   BSH = ${c.BSH} butir   |   BSB = ${c.BSB} butir`,
    margin,
    y,
  );
  y += 5.5;
  doc.text(
    `Total Skor Pengolahan: ${assessment.totalScore} dari ${assessment.maxScore} (Catatan: pembalikan skor hanya untuk pengolahan angka).`,
    margin,
    y,
  );
  y += 8;

  // 9 Indicators summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Rekapitulasi Sembilan Indikator', margin, y);
  y += 6;
  doc.setFontSize(9);

  for (const ind of assessment.indicatorScores) {
    y = ensureSpace(doc, y, 8);
    doc.setFont('helvetica', 'normal');
    doc.text(`${ind.indicatorId}. ${ind.indicatorName}`, margin, y);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `Positif: ${ind.positiveCategory}  |  Negatif: ${ind.negativeCategory}  |  Skor: ${ind.score}/${ind.maxScore}`,
      margin + 96,
      y,
    );
    y += 5.5;
  }

  y += 4;
  y = ensureSpace(doc, y, 16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Rincian 18 Butir Pengamatan', margin, y);
  y += 6;

  for (const item of assessment.items) {
    const def = OBSERVATION_ITEMS.find((d) => d.itemNumber === item.itemNumber);
    y = ensureSpace(doc, y, 16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    const prefix = `${item.itemNumber}. [${item.isNegative ? 'Negatif' : 'Positif'}] Kategori: ${item.category} (${CATEGORY_DETAILS[item.category].label}) · Skor: ${item.score} · Bantuan: ${item.assistanceLevel}`;
    doc.text(prefix, margin, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    y = addWrappedText(doc, def?.statement || '', margin + 3, y, contentWidth - 4, 4.5);
    if (item.teacherNote) {
      doc.setTextColor(71, 85, 105);
      y = addWrappedText(doc, `Catatan: ${item.teacherNote}`, margin + 3, y, contentWidth - 4, 4.3);
      doc.setTextColor(15, 23, 42);
    }
    y += 1.5;
  }

  y += 4;
  y = ensureSpace(doc, y, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Catatan Umum Guru', margin, y);
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  y = addWrappedText(doc, assessment.generalNotes || '-', margin, y, contentWidth, 5);

  const safeName = (child?.name || assessment.childName || 'anak')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`SIPENA-Penilaian-${safeName}.pdf`);
}

export function downloadReportPdf(
  report: DevelopmentReport,
  child: ChildRecord | undefined,
  assessment: AssessmentRecord | undefined,
  anecdotes: AnecdotalNote[],
  photos: PhotoDoc[],
  school: SchoolSettings,
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const margin = 16;
  const contentWidth = 178;

  // Header
  doc.setFillColor(15, 39, 68);
  doc.rect(0, 0, 210, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('LAPORAN PERKEMBANGAN KEMANDIRIAN ANAK', margin, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`SIPENA · ${report.schoolName || school.schoolName} (NPSN: ${school.npsn})`, margin, 18.5);
  doc.text(`Periode: ${report.period} · Tahun Ajaran ${school.academicYear}`, margin, 24);

  let y = 38;
  doc.setTextColor(15, 23, 42);

  if (report.isDemo) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(180, 83, 9);
    doc.text('CATATAN: DOKUMEN INI MERUPAKAN DATA DEMONSTRASI SISTEM SIPENA.', margin, y);
    doc.setTextColor(15, 23, 42);
    y += 7;
  }

  // 1 & 2 & 3 & 4: Identitas Anak, Sekolah, Guru, Periode
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Identitas Anak & Informasi Laporan', margin, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const infoLines = [
    [`Nama Lengkap: ${child?.name || report.childName || '-'}`, `Jenis Kelamin: ${child?.gender || '-'}`],
    [`Tempat/Tgl Lahir: ${child?.birthPlace || '-'}, ${formatIndonesianDate(child?.birthDate)}`, `Usia: ${child?.ageLabel || '-'}`],
    [`Kelompok / Kelas: ${child?.groupName || 'B'} / ${child?.className || '-'}`, `Orang Tua/Wali: ${child?.parentName || '-'}`],
    [`Guru Penilai: ${report.teacherName}`, `Sekolah: ${report.schoolName}`],
  ];
  for (const [l, r] of infoLines) {
    doc.text(l, margin, y);
    doc.text(r, margin + 92, y);
    y += 5.5;
  }

  y += 3;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, margin + contentWidth, y);
  y += 7;

  // Qualitative sections (12, 13, 14, 15)
  const sections: Array<[string, string]> = [
    ['2. Kemampuan Kemandirian yang Sudah Terlihat', report.strengths],
    ['3. Kemampuan yang Masih Perlu Distimulasi', report.needsStimulation],
    ['4. Rekomendasi Stimulasi di Rumah untuk Orang Tua', report.homeRecommendation],
    ['5. Catatan Guru', report.teacherNotes],
  ];

  for (const [heading, body] of sections) {
    y = ensureSpace(doc, y, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(heading, margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    y = addWrappedText(doc, body, margin, y, contentWidth, 5);
    y += 4;
  }

  if (assessment) {
    y = ensureSpace(doc, y, 22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('6. Rekapitulasi Penilaian & Sembilan Indikator', margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const c = assessment.categoryCounts;
    doc.text(
      `Kategori: BB (${c.BB}) · MB (${c.MB}) · BSH (${c.BSH}) · BSB (${c.BSB}) | Skor Pengolahan: ${assessment.totalScore}/${assessment.maxScore} | Bantuan Dominan: ${assessment.dominantAssistance}`,
      margin,
      y,
    );
    y += 6;

    for (const ind of assessment.indicatorScores) {
      y = ensureSpace(doc, y, 7);
      doc.text(
        `${ind.indicatorId}. ${ind.indicatorName} — Positif: ${ind.positiveCategory}, Negatif: ${ind.negativeCategory} (Skor ${ind.score}/${ind.maxScore})`,
        margin + 2,
        y,
      );
      y += 5;
    }

    y += 4;
    y = ensureSpace(doc, y, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('7. Rincian 18 Butir Pengamatan', margin, y);
    y += 5.5;
    doc.setFontSize(8.5);
    for (const it of assessment.items) {
      const def = OBSERVATION_ITEMS.find((d) => d.itemNumber === it.itemNumber);
      y = ensureSpace(doc, y, 10);
      doc.setFont('helvetica', 'bold');
      doc.text(`${it.itemNumber}. [${it.category}] ${it.assistanceLevel} (Skor: ${it.score})`, margin, y);
      y += 4;
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, def?.statement || '', margin + 3, y, contentWidth - 4, 4.2);
    }
  }

  if (anecdotes.length > 0) {
    y += 4;
    y = ensureSpace(doc, y, 16);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('8. Ringkasan Catatan Anekdot', margin, y);
    y += 5.5;
    doc.setFontSize(9);
    for (const note of anecdotes.slice(0, 5)) {
      y = ensureSpace(doc, y, 14);
      doc.setFont('helvetica', 'bold');
      doc.text(`${note.dateTime} — ${note.activity} (${note.assistanceLevel})`, margin, y);
      y += 4.5;
      doc.setFont('helvetica', 'normal');
      y = addWrappedText(doc, note.observedBehavior, margin + 2, y, contentWidth - 4, 4.5);
      y += 2;
    }
  }

  if (photos.length > 0) {
    y += 3;
    y = ensureSpace(doc, y, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text('9. Daftar Dokumentasi Foto Kegiatan', margin, y);
    y += 5.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const p of photos.slice(0, 6)) {
      y = ensureSpace(doc, y, 8);
      y = addWrappedText(
        doc,
        `• ${formatIndonesianDate(p.date)} — ${p.activityName} (${p.indicatorName}): ${p.caption}`,
        margin,
        y,
        contentWidth,
        4.5,
      );
    }
  }

  y += 8;
  y = ensureSpace(doc, y, 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Dicetak melalui SIPENA · ${formatIndonesianDate(new Date().toISOString())}`, margin, y);
  doc.text(`Guru Pengamat: ${report.teacherName}`, margin + 115, y);

  const safeName = (child?.name || report.childName || 'anak')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`SIPENA-Laporan-${safeName}.pdf`);
}
