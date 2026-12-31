import { createHash } from "node:crypto";
import * as kriteriaDal from "@/lib/dal/intensif/kriteriaIntensifDal";
import { Errors } from "@/lib/errors/appError";
import { daftarArah, type Arah } from "@/lib/intensif/kriteria/kriteria";
import { susunButir } from "@/lib/intensif/kriteria/penilaian";
import { LABEL_KELAS, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { BahanPenilaianDTO, ButirDinilai } from "@/lib/schemas/intensif/penilaian";
import { dataPasienService, type PasienDinilai } from "./dataPasienService";
import { keKriteriaDTO } from "./kriteriaDto";

export interface SumberKriteria {
  kriteria?: Pick<typeof kriteriaDal, "cariStatus">;
  dataPasien?: typeof dataPasienService;
}

export type MuatBahan = (jenis: JenisIntensif, pasien: PasienDinilai, kini: Date) => Promise<BahanPenilaianDTO | null>;

const sidikDari = (isi: unknown): string => createHash("sha256").update(JSON.stringify(isi)).digest("hex");

export function makeMuatBahan({ kriteria = kriteriaDal, dataPasien = dataPasienService }: SumberKriteria = {}): MuatBahan {
  return async (jenis, pasien, kini) => {
    const baris = (await kriteria.cariStatus(jenis, "Berlaku")) ?? (await kriteria.cariStatus(jenis, "Draf"));
    if (!baris) return null;
    const { id, status, pengesahan, masuk, keluar } = keKriteriaDTO(baris);
    const data = await dataPasien.muat(pasien, kini);
    const butir = { masuk: masuk.map((k) => susunButir(k, data, kini)), keluar: keluar.map((k) => susunButir(k, data, kini)) };
    return { kriteria: { id, status, pengesahan }, ...butir, sidik: sidikDari([id, butir]) };
  };
}

export interface KriteriaDinilai {
  kriteriaId: string;
  kriteriaVersi: number | null;
  nomorSk: string | null;
  butir: ButirDinilai[];
}

export function tandaiKriteria(
  bahan: BahanPenilaianDTO, arah: Arah, jenis: JenisIntensif, { sidik, terpenuhi }: { sidik: string | null; terpenuhi: readonly string[] },
): KriteriaDinilai {
  if (bahan.sidik !== sidik) throw Errors.conflict("Data pasien atau kriterianya baru saja berubah. Periksa lagi tandanya, lalu simpan.");
  const daftar = daftarArah(bahan, arah);
  if (daftar.length === 0) throw Errors.forbiddenState(`Kriteria ${arah.toLowerCase()} ${LABEL_KELAS[jenis]} masih kosong`);
  const ditandai = new Set(terpenuhi);
  if ([...ditandai].some((id) => !daftar.some((k) => k.id === id))) throw Errors.conflict("Kriterianya sudah berubah. Muat ulang halaman.");
  return {
    kriteriaId: bahan.kriteria.id,
    kriteriaVersi: bahan.kriteria.pengesahan?.versi ?? null,
    nomorSk: bahan.kriteria.pengesahan?.nomorSk ?? null,
    butir: daftar.map((b) => ({ ...b, terpenuhi: ditandai.has(b.id) })),
  };
}

export const hitungDinilai = ({ butir }: Pick<KriteriaDinilai, "butir">) => ({
  jumlah: butir.length,
  terpenuhi: butir.filter((b) => b.terpenuhi).length,
});
