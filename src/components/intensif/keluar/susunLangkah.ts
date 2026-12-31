import type { KunciSyarat, Syarat } from "@/lib/intensif/keluar";
import type { MutasiDTO } from "@/lib/schemas/mutasi";

export type KunciLangkah = "kesiapan" | "tujuan" | "obat" | "lembar" | "serah";

export interface ButirLangkah {
  no: number;
  kunci: KunciLangkah;
  judul: string;
  ket: string;
  selesai: boolean;
  terkunci: boolean;
}

const tulisTujuan = ({ ke }: MutasiDTO): string => [ke.ruanganNama, ke.bedKode && `bed ${ke.bedKode}`].filter(Boolean).join(", ");

export function susunLangkah(syarat: readonly Syarat[], pindah: MutasiDTO | null): ButirLangkah[] {
  function cari(kunci: KunciSyarat): Pick<Syarat, "selesai" | "ket"> {
    const { selesai = false, ket = "" } = syarat.find((s) => s.kunci === kunci) ?? {};
    return { selesai, ket };
  }
  const [penilaian, obat, alat, lembar] = [cari("penilaian"), cari("obat"), cari("alat"), cari("lembar")];
  const terapi = [obat, alat];
  const belum = terapi.filter((t) => !t.selesai);
  const langkah: Omit<ButirLangkah, "no">[] = [
    { kunci: "kesiapan", judul: "Kesiapan pasien", terkunci: false, ...penilaian },
    { kunci: "tujuan", judul: "Tujuan dan bed", terkunci: false, selesai: pindah !== null, ket: pindah ? tulisTujuan(pindah) : "Pilih ruangan dan bed tujuan" },
    { kunci: "obat", judul: "Obat, infus, dan alat", terkunci: false, selesai: belum.length === 0, ket: (belum.length > 0 ? belum : terapi).map(({ ket }) => ket).join(". ") },
    { kunci: "lembar", judul: "Lembar transfer", terkunci: pindah === null, ...lembar },
    { kunci: "serah", judul: "Serah terima", terkunci: pindah === null, selesai: false, ket: pindah ? `Menunggu ${pindah.ke.ruanganNama} menerima pasien` : "Sesudah tujuan dan bednya dipilih" },
  ];
  return langkah.map((l, i) => ({ ...l, no: i + 1 }));
}

export function langkahBerikut(langkah: readonly ButirLangkah[], sesudah: KunciLangkah | null): KunciLangkah | null {
  const bisa = langkah.filter(({ selesai, terkunci }) => !selesai && !terkunci);
  const noAcuan = langkah.find(({ kunci }) => kunci === sesudah)?.no ?? 0;
  return (bisa.find(({ no }) => no > noAcuan) ?? bisa[0])?.kunci ?? null;
}
