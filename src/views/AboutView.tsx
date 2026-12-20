import React from 'react';
import { BookOpen, CheckCircle2, Info, ShieldAlert, Target } from 'lucide-react';
import { SipenaLogo } from '../components/SipenaLogo.tsx';

export const AboutView: React.FC = () => {
  const objectives = [
    {
      title: 'Pemantauan Terstruktur',
      description:
        'Membantu guru mengamati, mencatat, dan mengevaluasi perkembangan kemandirian anak usia 5–6 tahun secara objektif dan berkesinambungan.',
    },
    {
      title: 'Dokumentasi Terintegrasi',
      description:
        'Menghimpun hasil penilaian, catatan anekdot harian, dokumentasi foto kegiatan, dan grafik perkembangan dalam satu sistem terpadu.',
    },
    {
      title: 'Stimulasi Tepat Sasaran',
      description:
        'Menyediakan rekomendasi kegiatan stimulasi dan pendampingan bertahap yang sesuai dengan kebutuhan serta kesiapan masing-masing anak.',
    },
    {
      title: 'Kolaborasi Sekolah dan Keluarga',
      description:
        'Memperkuat komunikasi dua arah antara guru dan orang tua melalui laporan perkembangan anak serta umpan balik penerapan di rumah.',
    },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-200 pb-5">
          <SipenaLogo />
          <span className="text-xs font-medium text-slate-500">
            Anak Usia Dini · Kelompok TK B (5–6 Tahun)
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F2744]">
            SIPENA — Sistem Informasi Pemantauan Kemandirian Anak Usia Dini
          </h1>
          <p className="text-sm text-slate-700 leading-relaxed">
            SIPENA merupakan aplikasi yang dirancang untuk membantu guru dan orang tua dalam
            memantau perkembangan kemandirian anak usia dini melalui pengamatan, penilaian,
            dokumentasi, dan pemberian stimulasi. Aplikasi ini menjadi sarana kerja sama antara
            sekolah dan keluarga dalam mendukung perkembangan kemandirian anak.
          </p>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4">
        <h2 className="font-display font-bold text-base text-[#0F2744] flex items-center gap-2">
          <Target className="w-4 h-4 text-[#0F2744]" />
          Tujuan Aplikasi
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {objectives.map((item) => (
            <div
              key={item.title}
              className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 flex items-start gap-3"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-display font-bold text-sm text-[#0F2744]">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4">
        <h2 className="font-display font-bold text-base text-[#0F2744] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#0F2744]" />
          Landasan Teori Pengembangan
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#E8F2FC]/60 border border-sky-200 space-y-1.5">
            <div className="text-xs font-mono font-bold text-[#0F2744]">01.</div>
            <h3 className="font-display font-bold text-sm text-[#0F2744]">
              Zone of Proximal Development (ZPD) – Lev Vygotsky
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Kemandirian anak berkembang melalui dukungan bertahap (scaffolding) dari orang dewasa
              atau teman sebaya—mulai dari bantuan langsung, contoh/demonstrasi, petunjuk verbal,
              hingga anak mampu melakukannya secara mandiri.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
            <div className="text-xs font-mono font-bold text-emerald-900">02.</div>
            <h3 className="font-display font-bold text-sm text-emerald-950">
              Behaviorisme – B.F. Skinner
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Kebiasaan mandiri terbentuk melalui pengulangan rutin yang konsisten serta penguatan
              positif (apresiasi konkret atas usaha anak) dalam aktivitas kelas dan di rumah.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 space-y-1.5">
            <div className="text-xs font-mono font-bold text-amber-900">03.</div>
            <h3 className="font-display font-bold text-sm text-amber-950">
              Perkembangan Psikososial – Erik Erikson
            </h3>
            <p className="text-xs text-slate-700 leading-relaxed">
              Anak usia 5–6 tahun berada pada tahap inisiatif vs rasa bersalah. Memberi kesempatan
              memilih, mencoba kegiatan baru, dan menuntaskan tugas memperkuat rasa percaya diri dan
              inisiatif anak.
            </p>
          </div>
        </div>
      </section>

      <section className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs text-amber-950 leading-relaxed">
          <div className="font-bold flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5" />
            Keterangan Instrumen Penilaian
          </div>
          <p>
            Instrumen pemantauan kemandirian anak usia 5–6 tahun (9 indikator dan 18 butir
            pengamatan) yang digunakan dalam aplikasi SIPENA merupakan{' '}
            <strong>rancangan awal yang belum menjadi instrumen baku tervalidasi</strong>. Hasil
            pengolahan skor digunakan sebagai alat bantu refleksi pendidikan dan stimulasi bersama
            antara guru dan orang tua.
          </p>
        </div>
      </section>
    </div>
  );
};
