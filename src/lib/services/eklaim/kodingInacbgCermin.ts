import "server-only";

/**
 * Cerminan koding INA-CBG dari E-Klaim. Sumbernya `get_claim_data` → `diagnosa`/`procedure` (teruji dev
 * 2026-12-04: kode INA-CBG, string kosong sebelum import) — bentuk respons `idrg_to_inacbg_import` sendiri
 * belum teruji, jadi hasil import SELALU dibaca balik dari sini. Dipakai import (C-A09) dan tarik/sinkron
 * (C-A16, EKL-R11) agar keduanya mencatat baris yang sama.
 *
 * • Kode yang tidak dikenal referensi INA-CBG (C-M30/31) = kode IM tanpa padanan → `imTidakBerlaku` (E2101),
 *   harus diganti koder sebelum grouping.
 * • Pencarian referensi gagal (jaringan) → kode dianggap berlaku (tidak ditandai): E-Klaim tetap menilai saat
 *   grouping, dan kegagalan cari tidak boleh membatalkan cerminan sesudah E-Klaim berubah.
 * • `sumberKlinis` baris INA-CBG = kode iDRG asalnya (dipakai tampilan "nasib kode iDRG").
 */

import type { Actor } from "@/lib/auth/actor";
import type { BarisKodingBaru } from "@/lib/dal/eklaim/klaimDal";
import type { GalatEklaimDTO, ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import { grupSettingKe, tandaKode, uraiNotasi, type KodeBerjumlah } from "./notasiKode";
import { resolveKode } from "./referensiService";

type Jenis = "dx" | "px";

/** Baris koding tersimpan yang relevan untuk cerminan (subset `eklaim.koding`). */
export interface KodingTersimpan {
  sistem: string;
  jenis: string;
  kode: string;
  deskripsi: string;
  jumlah: number;
  sumberKlinis: string | null;
  imTidakBerlaku: boolean;
  authorNama: string | null;
  authorPegawaiId: string | null;
}

export interface KodingInacbgSiap {
  dx: BarisKodingBaru[];
  px: BarisKodingBaru[];
  /** Kode IM yang tidak berlaku di INA-CBG (urutan dx lalu px). */
  im: string[];
}

export interface NotasiInacbg {
  diagnosa?: string | null;
  procedure?: string | null;
}

/** Koding INA-CBG di E-Klaim sama dengan cerminan DB → tidak perlu dicerminkan ulang. */
export function samaDenganTersimpan(d: NotasiInacbg, tersimpan: readonly KodingTersimpan[]): boolean {
  const db = (jenis: Jenis) => tersimpan.filter((r) => r.sistem === "inacbg" && r.jenis === jenis);
  return tandaKode(uraiNotasi(d.diagnosa)) === tandaKode(db("dx")) && tandaKode(uraiNotasi(d.procedure)) === tandaKode(db("px"));
}

/** undefined = pencarian gagal (tidak diketahui) · null = tidak dikenal INA-CBG. */
async function cariRef(jenis: Jenis, kode: string, actor: Actor): Promise<ReferensiKodeDTO | null | undefined> {
  try {
    return await resolveKode("inacbg", jenis, kode, actor);
  } catch {
    return undefined;
  }
}

/**
 * Notasi INA-CBG dari E-Klaim → baris `eklaim.koding` siap ditulis. Dipanggil DI LUAR transaksi (memanggil
 * pencarian referensi); penulis/sumber dipertahankan bila kode yang sama sudah tercatat.
 */
export async function siapkanKodingInacbg(
  d: NotasiInacbg,
  tersimpan: readonly KodingTersimpan[],
  /** Penulis kode baru: koder yang mengimpor, atau "Ditarik dari E-Klaim" (pegawaiId null) saat sinkron. */
  pelaku: { actor: Actor; nama: string; pegawaiId: string | null },
): Promise<KodingInacbgSiap> {
  const lama = (sistem: "idrg" | "inacbg", jenis: Jenis, kode: string) =>
    tersimpan.find((r) => r.sistem === sistem && r.jenis === jenis && r.kode === kode);

  const baris = async (jenis: Jenis, daftar: KodeBerjumlah[]): Promise<BarisKodingBaru[]> => {
    const kodes = daftar.map((x) => x.kode);
    return Promise.all(
      daftar.map(async (x, i) => {
        const ref = await cariRef(jenis, x.kode, pelaku.actor);
        const sebelumnya = lama("inacbg", jenis, x.kode);
        const asalIdrg = lama("idrg", jenis, x.kode);
        return {
          urutan: i + 1,
          kode: x.kode,
          deskripsi: ref?.deskripsi ?? sebelumnya?.deskripsi ?? asalIdrg?.deskripsi ?? x.kode,
          jumlah: jenis === "dx" ? 1 : x.jumlah,
          grupSetting: jenis === "px" ? grupSettingKe(kodes, i) : null,
          sumberKlinis: sebelumnya ? sebelumnya.sumberKlinis : asalIdrg ? x.kode : null,
          imTidakBerlaku: ref === null,
          authorNama: sebelumnya ? sebelumnya.authorNama : pelaku.nama,
          authorPegawaiId: sebelumnya ? sebelumnya.authorPegawaiId : pelaku.pegawaiId,
        };
      }),
    );
  };

  const [dx, px] = await Promise.all([baris("dx", uraiNotasi(d.diagnosa)), baris("px", uraiNotasi(d.procedure))]);
  return { dx, px, im: [...dx, ...px].filter((b) => b.imTidakBerlaku).map((b) => b.kode) };
}

/** Galat header untuk kode IM yang tersisa (E2101) — null bila semua sudah diganti. */
export function galatIm(kodes: readonly string[], method: string): GalatEklaimDTO | null {
  if (kodes.length === 0) return null;
  return {
    kode: "E2101",
    pesan: `IM tidak berlaku: ${kodes.join(", ")} tidak dikenal INA-CBG — ganti kodenya sebelum grouping`,
    kelas: "koding_inacbg",
    method,
    at: new Date().toISOString(),
  };
}
