export type FirstAidGuide = {
  id: string;
  title: string;
  urgency: "KRITIS" | "TINGGI" | "SEDANG";
  steps: readonly string[];
  warning: string;
};

/**
 * Panduan Pertolongan Pertama (P3K) 100% offline.
 */
export const FIRST_AID_GUIDES: readonly FirstAidGuide[] = [
  {
    id: "cpr",
    title: "RJP / CPR (Tidak Sadar & Tidak Bernapas)",
    urgency: "KRITIS",
    steps: [
      "Pastikan lokasi aman lalu periksa kesadaran dan napas korban.",
      "Segera hubungi 118 / 112 atau minta orang di sekitar menelepon.",
      "Letakkan kedua telapak tangan bertumpuk di tengah dada korban.",
      "Tekan dada kuat dan cepat (100–120 kali/menit, kedalaman ±5 cm).",
      "Lanjutkan sampai bantuan medis tiba atau korban menunjukkan tanda bernapas.",
    ],
    warning: "Jangan menghentikan kompresi dada lebih dari 10 detik.",
  },
  {
    id: "bleeding",
    title: "Perdarahan Hebat",
    urgency: "KRITIS",
    steps: [
      "Gunakan sarung tangan bersih atau kain bersih sebagai pelindung.",
      "Tekan langsung luka secara kuat dan konstan selama minimal 10 menit.",
      "Jika kain tembus darah, jangan dilepas — tambahkan kain baru di atasnya.",
      "Angkat bagian tubuh yang terluka lebih tinggi dari jantung bila tidak ada patah tulang.",
    ],
    warning: "Jangan mencabut benda tajam yang menancap dalam pada luka.",
  },
  {
    id: "choking",
    title: "Tersedak (Heimlich Maneuver)",
    urgency: "TINGGI",
    steps: [
      "Minta korban batuk kuat jika masih bisa bersuara.",
      "Jika tidak bisa bernapas/bicara, berdiri di belakang korban.",
      "Kepalkan satu tangan tepat di atas pusar, genggam dengan tangan lain.",
      "Berikan hentakan cepat ke dalam dan ke atas hingga sumbatan keluar.",
    ],
    warning: "Untuk bayi (<1 tahun), gunakan tepukan punggung & kompresi dada lembut.",
  },
  {
    id: "burn",
    title: "Luka Bakar Ringan–Sedang",
    urgency: "SEDANG",
    steps: [
      "Dinginkan area luka dengan air mengalir suhu ruang selama 15–20 menit.",
      "Lepaskan cincin/jam/pakaian yang tidak menempel pada kulit.",
      "Tutup lembut dengan kasa steril atau kain bersih tidak berbulu.",
    ],
    warning: "Jangan mengoleskan pasta gigi, mentega, minyak, atau es batu langsung.",
  },
  {
    id: "faint",
    title: "Pingsan (Masih Bernapas Normal)",
    urgency: "SEDANG",
    steps: [
      "Baringkan korban telentang di area teduh dan aman.",
      "Tinggikan kedua kaki sekitar 30 cm jika tidak ada cedera kepala/tulang belakang.",
      "Longgarkan pakaian ketat di leher dan pinggang.",
      "Jika tidak sadar > 2 menit atau muntah, miringkan ke posisi pemulihan & hubungi 118.",
    ],
    warning: "Jangan memberi minum sebelum korban benar-benar sadar penuh.",
  },
];
