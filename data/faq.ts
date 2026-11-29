export interface FaqItem {
  id: string;
  number: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "promo-dp-0-booking-fee",
    number: "01",
    question:
      "Bagaimana skema promo ALL IN – DP 0% dan berapa Booking Fee-nya?",
    answer:
      "Pembeli cukup menyiapkan Booking Fee Rp1.000.000 untuk mengunci unit pilihan Anda. Melalui program ALL IN – DP 0%, Uang Muka ditanggung penuh tanpa biaya tambahan tersembunyi di luar kesepakatan resmi.",
  },
  {
    id: "legalitas-shm-gratis-biaya",
    number: "02",
    question:
      "Apakah legalitas rumah sudah SHM dan biaya apa saja yang gratis?",
    answer:
      "Ya, seluruh hunian yang kami pasarkan berlegalitas 100% SHM (Sertifikat Hak Milik). Promo ALL IN kami sudah mencakup pembebasan biaya BPHTB, AJB, Balik Nama, serta biaya Notaris.",
  },
  {
    id: "pilihan-kpr-syariah-konvensional",
    number: "03",
    question:
      "Apakah tersedia pilihan KPR Syariah maupun KPR Konvensional?",
    answer:
      "Tersedia keduanya sesuai preferensi akad Anda. Kami bekerja sama dengan bank rekanan resmi untuk KPR Syariah (BSI dan BTN Syariah) maupun KPR Konvensional (BCA, Bank Mandiri, dan BTN).",
  },
  {
    id: "simulasi-cicilan-syarat-kpr",
    number: "04",
    question:
      "Bagaimana cara mengecek estimasi cicilan dan persyaratan pengajuan KPR?",
    answer:
      "Anda dapat langsung menghitung estimasi angsuran bulanan melalui halaman Kalkulator Simulasi KPR DP 0% kami. Tim konsultan juga siap mendampingi pengecekan SLIK/BI Checking serta pemberkasan KPR secara gratis.",
  },
  {
    id: "jadwal-survei-lokasi",
    number: "05",
    question: "Bagaimana cara menjadwalkan survei lokasi ke cluster?",
    answer:
      "Cukup isi formulir pada bagian Hubungi Kami di bawah atau klik tombol WhatsApp marketing kami. Tim konsultan Nusantara Indah Property siap mendampingi survei lokasi setiap hari termasuk akhir pekan.",
  },
  {
    id: "alur-akad-serah-terima",
    number: "06",
    question:
      "Bagaimana alur pembelian dari Booking hingga Serah Terima Kunci?",
    answer:
      "Prosesnya transparan dalam 4 tahap: (1) Survei lokasi & pemilihan unit, (2) Booking Fee Rp1.000.000 untuk mengunci unit, (3) Pemberkasan & akad KPR bersama bank rekanan, lalu (4) Serah terima kunci beserta kelengkapan dokumen legalitas SHM.",
  },
] as const;

export function buildFaqJsonLd(items: readonly FaqItem[] = FAQ_ITEMS) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}
