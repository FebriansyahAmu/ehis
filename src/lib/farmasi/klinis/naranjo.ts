export const JAWABAN_NARANJO = ["Ya", "Tidak", "Tidak diketahui"] as const;
export type JawabanNaranjo = (typeof JAWABAN_NARANJO)[number];

export interface ButirNaranjo {
  kode: string;
  tanya: string;
  ya: number;
  tidak: number;
}

export const NARANJO: readonly ButirNaranjo[] = [
  { kode: "n1", tanya: "Sudah ada laporan sebelumnya yang meyakinkan tentang reaksi ini?", ya: 1, tidak: 0 },
  { kode: "n2", tanya: "Reaksi muncul sesudah obat yang dicurigai diberikan?", ya: 2, tidak: -1 },
  { kode: "n3", tanya: "Reaksi membaik sesudah obat dihentikan atau antagonis khususnya diberikan?", ya: 1, tidak: 0 },
  { kode: "n4", tanya: "Reaksi muncul lagi saat obat diberikan kembali?", ya: 2, tidak: -1 },
  { kode: "n5", tanya: "Ada penyebab lain yang bisa menimbulkan reaksi ini?", ya: -1, tidak: 2 },
  { kode: "n6", tanya: "Reaksi muncul lagi saat plasebo diberikan?", ya: -1, tidak: 1 },
  { kode: "n7", tanya: "Kadar obat dalam darah atau cairan tubuh lain mencapai kadar toksik?", ya: 1, tidak: 0 },
  { kode: "n8", tanya: "Reaksi lebih berat saat dosis dinaikkan, atau lebih ringan saat dosis diturunkan?", ya: 1, tidak: 0 },
  { kode: "n9", tanya: "Pasien pernah mengalami reaksi serupa dengan obat ini atau obat sejenis?", ya: 1, tidak: 0 },
  { kode: "n10", tanya: "Reaksi dipastikan dengan bukti objektif?", ya: 1, tidak: 0 },
];

export type IsianNaranjo = Readonly<Partial<Record<string, JawabanNaranjo>>>;

export interface HasilNaranjo {
  skor: number;
  tafsir: "Pasti" | "Dapat terjadi" | "Belum pasti" | "Diragukan";
  terjawab: number;
}

function tafsirkan(skor: number): HasilNaranjo["tafsir"] {
  if (skor >= 9) return "Pasti";
  if (skor >= 5) return "Dapat terjadi";
  return skor >= 1 ? "Belum pasti" : "Diragukan";
}

export function hitungNaranjo(jawaban: IsianNaranjo): HasilNaranjo | null {
  const terjawab = NARANJO.filter(({ kode }) => jawaban[kode]);
  if (terjawab.length === 0) return null;
  const skor = terjawab.reduce((jumlah, { kode, ya, tidak }) => {
    if (jawaban[kode] === "Ya") return jumlah + ya;
    return jawaban[kode] === "Tidak" ? jumlah + tidak : jumlah;
  }, 0);
  return { skor, tafsir: tafsirkan(skor), terjawab: terjawab.length };
}
