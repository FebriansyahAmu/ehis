import { kunciAsal } from "@/lib/cairan/asal";
import type { TerapiMasuk } from "@/lib/cairan/terapiMasuk";
import * as cairanDal from "@/lib/dal/intakeOutput/intakeOutputDal";
import * as terapiMasukDal from "@/lib/dal/intensif/terapiMasukDal";
import type { Tx } from "@/lib/db/prisma";
import type { AsalInput, BarisCairanInput, CairanBerjalanDTO, IOKategori, TerapiBerjalanDTO } from "@/lib/schemas/intakeOutput/intakeOutput";
import { keTerapiMasuk } from "@/lib/services/intensif/cairan/susunCairan";
import { obatTanpaVolume } from "@/lib/services/mar/obatInfus";
import { namaBahan } from "@/lib/terapi/namaTerapi";
import { rsJam } from "@/lib/time/rsTime";

const RIWAYAT_MS = 48 * 3_600_000;
const KATEGORI_TERAPI: Record<TerapiMasuk["jenis"], IOKategori> = { Cairan: "IV", Transfusi: "Transfusi" };

const mulaiTerapi = ({ catatan }: TerapiMasuk): number => Math.min(...catatan.filter(({ jenis }) => jenis === "Mulai").map(({ pada }) => pada));

export async function muatCairanBerjalan(kunjunganIds: readonly string[], kini: Date, tx?: Tx): Promise<CairanBerjalanDTO> {
  const mulaiAt = new Date(kini.getTime() - RIWAYAT_MS);
  const baris = await terapiMasukDal.listTerapiMasuk(kunjunganIds, { mulai: mulaiAt, akhir: kini }, tx);
  const perTerapi = await cairanDal.terakhirPerTerapi(baris.map(({ id }) => id), tx);
  const tanpaAsal = await cairanDal.terakhirTanpaAsal(kunjunganIds, tx);
  const obat = await obatTanpaVolume(kunjunganIds, { mulaiAt, akhirAt: new Date(kini.getTime() + 1) }, tx);

  const berjalan = baris.flatMap((satu) => {
    const isi = keTerapiMasuk(satu);
    const mulai = mulaiTerapi(isi);
    if (!Number.isFinite(mulai)) return [];
    const sendiri = perTerapi.get(satu.id) ?? null;
    const manual = tanpaAsal.get(KATEGORI_TERAPI[isi.jenis]);
    return [{ isi, id: satu.id, nama: namaBahan(isi.jenis, satu.instruksi), sendiri, manual: !sendiri && manual && manual.getTime() >= mulai ? manual : null }];
  });
  const terapi = berjalan.map(({ isi, id, nama, sendiri, manual }): TerapiBerjalanDTO => {
    const satuSatunya = berjalan.filter((lain) => lain.manual && lain.isi.jenis === isi.jenis).length === 1;
    const hingga = sendiri ?? (satuSatunya ? manual : null);
    return { ...isi, id, nama, hingga: hingga && hingga.toISOString(), manualPada: manual && !satuSatunya ? manual.toISOString() : null };
  });
  return { terapi, obat: obat.map(({ id, nama, pada }) => ({ id, nama, pada: pada.toISOString() })) };
}

interface Rujukan {
  subKategori: string;
  terapiId?: string;
  marEntryId?: string;
}

const HILANG = "Infus atau obat ini sudah tidak ada di daftar. Muat ulang, lalu periksa lagi";

function rujukanTerapi({ id, hingga }: Extract<AsalInput, { jenis: "Terapi" }>, kategori: string, waktu: Date, { terapi }: CairanBerjalanDTO): Rujukan | string {
  const ada = terapi.find((t) => t.id === id);
  if (!ada || KATEGORI_TERAPI[ada.jenis] !== kategori) return HILANG;
  if (ada.hingga !== hingga) return `Baru saja dicatat${ada.hingga ? ` sampai pukul ${rsJam(new Date(ada.hingga))}` : ""}. Periksa lagi volumenya`;
  return waktu.getTime() < mulaiTerapi(ada) ? "Infus ini baru dimulai sesudah jam pencatatan" : { subKategori: ada.nama, terapiId: id };
}

function rujukanObat(id: string, kategori: string, waktu: Date, { obat }: CairanBerjalanDTO): Rujukan | string {
  const ada = obat.find((o) => o.id === id);
  if (!ada || kategori !== "IV") return HILANG;
  return waktu < new Date(ada.pada) ? `Obat ini diberikan pukul ${rsJam(new Date(ada.pada))}, sesudah jam pencatatan` : { subKategori: ada.nama, marEntryId: id };
}

export function rujukAsal(isi: readonly BarisCairanInput[], waktu: Date, berjalan: CairanBerjalanDTO): { galat: Record<string, string>; rujukan: (Rujukan | null)[] } {
  const hasil = isi.map((baris) => {
    if (baris.tipe !== "intake" || !baris.asal) return null;
    const { asal, kategori } = baris;
    return { kunci: kunciAsal(asal), isi: asal.jenis === "Terapi" ? rujukanTerapi(asal, kategori, waktu, berjalan) : rujukanObat(asal.id, kategori, waktu, berjalan) };
  });
  const kunci = hasil.flatMap((h) => h?.kunci ?? []);
  const kembar = kunci.filter((k, i) => kunci.indexOf(k) !== i).map((k) => [k, "Terisi dua kali. Muat ulang, lalu isi sekali saja"]);
  return {
    galat: Object.fromEntries([...kembar, ...hasil.flatMap((h) => (h && typeof h.isi === "string" ? [[h.kunci, h.isi]] : []))]),
    rujukan: hasil.map((h) => (h && typeof h.isi !== "string" ? h.isi : null)),
  };
}
