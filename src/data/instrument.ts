import type {
  AssessmentItemEntry,
  AssistanceLevel,
  CategoryCode,
  IndicatorSummary,
} from '../types/sipena.ts';

export interface IndicatorDefinition {
  id: number;
  name: string;
  subIndicator: string;
}

export interface ObservationItemDefinition {
  itemNumber: number;
  indicatorId: number;
  statement: string;
  isNegative: boolean;
}

export const INDICATORS: IndicatorDefinition[] = [
  {
    id: 1,
    name: 'Kemampuan melakukan kegiatan sendiri',
    subIndicator: 'Melaksanakan tugas keperawatan diri dan aktivitas dasar tanpa bergantung pada bantuan orang dewasa.',
  },
  {
    id: 2,
    name: 'Kemampuan menyelesaikan tugas',
    subIndicator: 'Menuntaskan kegiatan atau tugas bermain-belajar yang diberikan hingga selesai.',
  },
  {
    id: 3,
    name: 'Kemampuan mengikuti arahan',
    subIndicator: 'Memahami dan menindaklanjuti petunjuk sederhana dari guru dalam kegiatan kelas.',
  },
  {
    id: 4,
    name: 'Kebiasaan melakukan aktivitas mandiri',
    subIndicator: 'Menerapkan rutinitas kebersihan dan kegiatan harian secara berurutan.',
  },
  {
    id: 5,
    name: 'Tanggung jawab',
    subIndicator: 'Menjaga dan mengembalikan peralatan atau mainan setelah digunakan.',
  },
  {
    id: 6,
    name: 'Kedisiplinan',
    subIndicator: 'Mematuhi kesepakatan aturan kelas dan tata tertib kegiatan bersama.',
  },
  {
    id: 7,
    name: 'Inisiatif',
    subIndicator: 'Memulai aktivitas yang telah dipahami dengan kesadaran sendiri.',
  },
  {
    id: 8,
    name: 'Keberanian mencoba',
    subIndicator: 'Menunjukkan keterbukaan dan keberanian mencoba pengalaman atau kegiatan baru.',
  },
  {
    id: 9,
    name: 'Kemampuan menentukan pilihan',
    subIndicator: 'Mengambil keputusan sederhana atas aktivitas yang diminati secara mandiri.',
  },
];

export const OBSERVATION_ITEMS: ObservationItemDefinition[] = [
  {
    itemNumber: 1,
    indicatorId: 1,
    statement: 'Anak mampu memakai sepatu sendiri tanpa bantuan guru.',
    isNegative: false,
  },
  {
    itemNumber: 2,
    indicatorId: 1,
    statement: 'Anak menunggu bantuan guru untuk kegiatan sederhana yang sudah mampu dilakukannya.',
    isNegative: true,
  },
  {
    itemNumber: 3,
    indicatorId: 2,
    statement: 'Anak mampu menyelesaikan tugas sederhana yang diberikan guru.',
    isNegative: false,
  },
  {
    itemNumber: 4,
    indicatorId: 2,
    statement: 'Anak meninggalkan tugas sebelum selesai meskipun telah memperoleh arahan yang sesuai.',
    isNegative: true,
  },
  {
    itemNumber: 5,
    indicatorId: 3,
    statement: 'Anak mampu memulai kegiatan setelah mendapatkan petunjuk sederhana dari guru.',
    isNegative: false,
  },
  {
    itemNumber: 6,
    indicatorId: 3,
    statement: 'Anak tidak mencoba memulai kegiatan meskipun petunjuk sederhana telah diberikan dan dipahami.',
    isNegative: true,
  },
  {
    itemNumber: 7,
    indicatorId: 4,
    statement: 'Anak mencuci tangan sebelum makan sesuai urutan yang telah dipelajari.',
    isNegative: false,
  },
  {
    itemNumber: 8,
    indicatorId: 4,
    statement: 'Anak menunggu bantuan untuk melakukan kebiasaan sehari-hari yang sudah dikuasainya.',
    isNegative: true,
  },
  {
    itemNumber: 9,
    indicatorId: 5,
    statement: 'Anak mengembalikan mainan ke tempat semula setelah digunakan.',
    isNegative: false,
  },
  {
    itemNumber: 10,
    indicatorId: 5,
    statement: 'Anak meninggalkan mainan berserakan setelah selesai bermain.',
    isNegative: true,
  },
  {
    itemNumber: 11,
    indicatorId: 6,
    statement: 'Anak mengikuti aturan kegiatan yang telah disepakati bersama.',
    isNegative: false,
  },
  {
    itemNumber: 12,
    indicatorId: 6,
    statement: 'Anak mengabaikan aturan kelas yang sudah dipahami meskipun telah diingatkan secara wajar.',
    isNegative: true,
  },
  {
    itemNumber: 13,
    indicatorId: 7,
    statement: 'Anak memulai kegiatan yang telah dipahami tanpa selalu menunggu perintah langsung.',
    isNegative: false,
  },
  {
    itemNumber: 14,
    indicatorId: 7,
    statement: 'Anak menunggu perintah langsung guru sebelum memulai kegiatan yang sudah dikenalnya.',
    isNegative: true,
  },
  {
    itemNumber: 15,
    indicatorId: 8,
    statement: 'Anak bersedia mencoba kegiatan baru yang sesuai dengan kemampuannya.',
    isNegative: false,
  },
  {
    itemNumber: 16,
    indicatorId: 8,
    statement: 'Anak menghindari mencoba kegiatan baru meskipun telah diberi kesempatan dan dukungan yang sesuai.',
    isNegative: true,
  },
  {
    itemNumber: 17,
    indicatorId: 9,
    statement: 'Anak mampu memilih kegiatan dari beberapa pilihan yang tersedia.',
    isNegative: false,
  },
  {
    itemNumber: 18,
    indicatorId: 9,
    statement: 'Anak selalu menyerahkan pilihan sederhana kepada guru meskipun telah diberi kesempatan memilih.',
    isNegative: true,
  },
];

export const CATEGORY_DETAILS: Record<
  CategoryCode,
  { code: CategoryCode; label: string; description: string; colorClass: string; badgeBg: string }
> = {
  BB: {
    code: 'BB',
    label: 'Belum Berkembang',
    description: 'Perilaku belum tampak atau anak masih memerlukan bantuan intensif.',
    colorClass: 'text-rose-700',
    badgeBg: 'bg-rose-50 border-rose-200 text-rose-800',
  },
  MB: {
    code: 'MB',
    label: 'Mulai Berkembang',
    description: 'Perilaku mulai tampak, tetapi belum konsisten dan masih memerlukan banyak arahan.',
    colorClass: 'text-amber-700',
    badgeBg: 'bg-amber-50 border-amber-200 text-amber-800',
  },
  BSH: {
    code: 'BSH',
    label: 'Berkembang Sesuai Harapan',
    description: 'Perilaku tampak sesuai harapan dan anak umumnya mampu melakukannya dengan sedikit arahan.',
    colorClass: 'text-sky-700',
    badgeBg: 'bg-sky-50 border-sky-200 text-sky-800',
  },
  BSB: {
    code: 'BSB',
    label: 'Berkembang Sangat Baik',
    description: 'Perilaku tampak mandiri dan konsisten dalam berbagai kesempatan.',
    colorClass: 'text-emerald-700',
    badgeBg: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  },
};

export const ASSISTANCE_LEVELS: AssistanceLevel[] = [
  'Mandiri',
  'Petunjuk verbal',
  'Contoh atau demonstrasi',
  'Bantuan langsung',
];

export const PERIOD_OPTIONS = [
  'Semester 1 — Awal (Juli–Agustus)',
  'Semester 1 — Tengah (September–Oktober)',
  'Semester 1 — Akhir (November–Desember)',
  'Semester 2 — Awal (Januari–Februari)',
  'Semester 2 — Tengah (Maret–April)',
  'Semester 2 — Akhir (Mei–Juni)',
];

/**
 * Menghitung skor pengolahan sesuai pedoman instrumen:
 * Positif: BB=1, MB=2, BSH=3, BSB=4
 * Negatif: BB=4, MB=3, BSH=2, BSB=1
 * Pembalikan skor hanya untuk pengolahan angka; kategori yang ditampilkan tetap pilihan guru.
 */
export function calculateItemScore(category: CategoryCode, isNegative: boolean): number {
  const positiveMap: Record<CategoryCode, number> = {
    BB: 1,
    MB: 2,
    BSH: 3,
    BSB: 4,
  };
  const negativeMap: Record<CategoryCode, number> = {
    BB: 4,
    MB: 3,
    BSH: 2,
    BSB: 1,
  };
  return isNegative ? negativeMap[category] : positiveMap[category];
}

export function computeAssessmentSummary(items: AssessmentItemEntry[]): {
  normalizedItems: AssessmentItemEntry[];
  indicatorScores: IndicatorSummary[];
  totalScore: number;
  maxScore: number;
  categoryCounts: Record<CategoryCode, number>;
  dominantAssistance: AssistanceLevel;
} {
  const normalizedItems = OBSERVATION_ITEMS.map((def) => {
    const found = items.find((i) => i.itemNumber === def.itemNumber);
    const category: CategoryCode = found?.category ?? 'MB';
    const score = calculateItemScore(category, def.isNegative);
    return {
      itemNumber: def.itemNumber,
      indicatorId: def.indicatorId,
      isNegative: def.isNegative,
      category,
      score,
      assistanceLevel: found?.assistanceLevel ?? 'Petunjuk verbal',
      situation: found?.situation ?? '',
      activity: found?.activity ?? '',
      teacherNote: found?.teacherNote ?? '',
    };
  });

  const indicatorScores: IndicatorSummary[] = INDICATORS.map((ind) => {
    const pair = normalizedItems.filter((it) => it.indicatorId === ind.id);
    const pos = pair.find((p) => !p.isNegative);
    const neg = pair.find((p) => p.isNegative);
    const score = pair.reduce((sum, p) => sum + p.score, 0);
    return {
      indicatorId: ind.id,
      indicatorName: ind.name,
      score,
      maxScore: 8,
      positiveCategory: pos?.category ?? 'MB',
      negativeCategory: neg?.category ?? 'MB',
    };
  });

  const totalScore = normalizedItems.reduce((acc, it) => acc + it.score, 0);
  const maxScore = OBSERVATION_ITEMS.length * 4; // 72

  const categoryCounts: Record<CategoryCode, number> = {
    BB: 0,
    MB: 0,
    BSH: 0,
    BSB: 0,
  };
  const assistanceCounts: Record<AssistanceLevel, number> = {
    Mandiri: 0,
    'Petunjuk verbal': 0,
    'Contoh atau demonstrasi': 0,
    'Bantuan langsung': 0,
  };

  for (const it of normalizedItems) {
    categoryCounts[it.category] = (categoryCounts[it.category] || 0) + 1;
    assistanceCounts[it.assistanceLevel] = (assistanceCounts[it.assistanceLevel] || 0) + 1;
  }

  let dominantAssistance: AssistanceLevel = 'Petunjuk verbal';
  let maxAssist = -1;
  for (const level of ASSISTANCE_LEVELS) {
    if (assistanceCounts[level] > maxAssist) {
      maxAssist = assistanceCounts[level];
      dominantAssistance = level;
    }
  }

  return {
    normalizedItems,
    indicatorScores,
    totalScore,
    maxScore,
    categoryCounts,
    dominantAssistance,
  };
}
