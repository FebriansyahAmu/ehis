export interface Kotak {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export type Arah = "kiri" | "kanan" | "atas" | "bawah";

const LONGGAR = 1;
const BOBOT_GESER = 2;

function jarakSearah(asal: Kotak, calon: Kotak, arah: Arah): number {
  switch (arah) {
    case "kiri":
      return asal.left - calon.right;
    case "kanan":
      return calon.left - asal.right;
    case "atas":
      return asal.top - calon.bottom;
    case "bawah":
      return calon.top - asal.bottom;
  }
}

export function pilihTetangga(asal: Kotak, calon: readonly Kotak[], arah: Arah): number {
  const mendatar = arah === "kiri" || arah === "kanan";
  const [awal, akhir] = mendatar ? (["top", "bottom"] as const) : (["left", "right"] as const);
  const geser = (k: Kotak) => Math.abs(k[awal] + k[akhir] - asal[awal] - asal[akhir]) / 2;
  const sejajar = (k: Kotak) => k[awal] < asal[akhir] - LONGGAR && k[akhir] > asal[awal] + LONGGAR;

  let terbaik = -1;
  let nilaiTerbaik = Infinity;
  let terbaikSejajar = false;
  calon.forEach((kotak, i) => {
    const jarak = jarakSearah(asal, kotak, arah);
    if (jarak < -LONGGAR) return;
    const lurus = sejajar(kotak);
    if (!lurus && (terbaikSejajar || !mendatar)) return;
    const nilai = lurus ? jarak + geser(kotak) / 1000 : jarak + BOBOT_GESER * geser(kotak);
    if ((lurus && !terbaikSejajar) || nilai < nilaiTerbaik) {
      terbaik = i;
      nilaiTerbaik = nilai;
      terbaikSejajar = lurus;
    }
  });
  return terbaik;
}
