import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/intensif/pengesahanPantauDal";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { keadaanPengesahan, pengesahanTerakhir, perluDisahkan, type Disahkan, type KeadaanPengesahan } from "@/lib/intensif/pantau/pengesahan";
import type { DokterTercatat } from "@/lib/schemas/batasTerapi/batasTerapi";
import type { PengesahanDTO, PengesahanLembarDTO, SahkanLembarInput } from "@/lib/schemas/intensif/pengesahan";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { rsTimeZone } from "@/lib/time/rsTime";
import { makeDokterPemutus } from "../dokterPemutus";
import { muatRawatLembar, type RawatLembar } from "../rawatLembar";

interface Ketergantungan {
  dal?: typeof defaultDal;
  dokterSendiri?: ReturnType<typeof makeDokterPemutus>["sendiri"];
  muatRawat?: (kunjunganId: string, kini: Date) => Promise<RawatLembar>;
  clock?: Clock;
}

interface LembarDiperiksa {
  keadaan: KeadaanPengesahan;
  disahkan: Disahkan | null;
  perubahanAt: Date | null;
}

const BERUBAH = "Isi lembar ini baru saja berubah. Periksa lagi, lalu sahkan.";

const DITOLAK: Record<Exclude<KeadaanPengesahan, "Belum" | "Berubah">, string> = {
  Berjalan: "Lembar ini belum lengkap. Sahkan sesudah harinya selesai.",
  Kosong: "Lembar ini tidak berisi catatan dari ruang intensif.",
  Sah: "Lembar ini sudah disahkan dan isinya belum berubah.",
};

const keDTO = ({ dokter, ruanganNama, createdAt }: Disahkan): PengesahanDTO => ({ dokter, ruangan: ruanganNama, pada: createdAt.toISOString() });

export function makePengesahanPantauService({
  dal = defaultDal, dokterSendiri = makeDokterPemutus().sendiri, muatRawat = (id, kini) => muatRawatLembar(id, kini), clock = systemClock,
}: Ketergantungan = {}) {
  async function berwenang({ areaKerja, pegawaiId }: Actor, dokter: DokterTercatat | null, { kunjungan: { dpjpId } }: RawatLembar): Promise<boolean> {
    if (!dokter) return false;
    return areaKerja.includes("Intensif") || (dpjpId !== null && pegawaiId !== null && dal.dpjpnya(dpjpId, pegawaiId));
  }

  async function periksa({ kunjunganIds, masa, aturan, keluarAt, rentang }: RawatLembar, kini: Date) {
    const [harian, daftar] = await Promise.all([
      dal.perubahanHarian(kunjunganIds, masa, { zona: rsTimeZone(), pagi: aturan.Pagi }),
      dal.listPengesahan(kunjunganIds),
    ]);
    const lembar = (tanggal: string): LembarDiperiksa => {
      const { akhirAt } = rentang(tanggal);
      const perubahanAt = harian.find((hari) => hari.tanggal === tanggal)?.perubahanAt ?? null;
      const disahkan = pengesahanTerakhir(daftar, tanggal);
      const lengkap = kini >= akhirAt || (keluarAt !== null && keluarAt <= akhirAt);
      return { keadaan: keadaanPengesahan({ perubahanAt, disahkan, lengkap }), disahkan, perubahanAt };
    };
    return { lembar, belum: harian.map(({ tanggal }) => tanggal).filter((tanggal) => perluDisahkan(lembar(tanggal).keadaan)) };
  }

  async function ringkas(rawat: RawatLembar, tanggal: string, actor: Actor, dokter: DokterTercatat | null, kini: Date): Promise<PengesahanLembarDTO> {
    const [{ lembar, belum }, boleh] = await Promise.all([periksa(rawat, kini), berwenang(actor, dokter, rawat)]);
    const { keadaan, disahkan, perubahanAt } = lembar(tanggal);
    return { keadaan, terakhir: disahkan && keDTO(disahkan), perubahanAt: perubahanAt && perubahanAt.toISOString(), boleh, belum };
  }

  async function catat(kunjunganId: string, { tanggal, perubahanAt }: SahkanLembarInput, actor: Actor, permintaanId?: string): Promise<Disahkan> {
    const kini = clock.now();
    const [dokter, rawat] = await Promise.all([dokterSendiri(actor), muatRawat(kunjunganId, kini)]);
    if (!dokter || !(await berwenang(actor, dokter, rawat))) throw Errors.forbidden("Lembar pantau disahkan DPJP atau dokter yang bertugas di ruang intensif, dari akunnya sendiri");
    const diperiksa = (await periksa(rawat, kini)).lembar(tanggal);
    const { keadaan } = diperiksa;
    if (keadaan !== "Belum" && keadaan !== "Berubah") throw Errors.forbiddenState(DITOLAK[keadaan]);
    if (diperiksa.perubahanAt?.toISOString() !== perubahanAt) throw Errors.conflict(BERUBAH);
    return tolakKembar(dal.buat({
      id: permintaanId,
      kunjunganId,
      tanggal,
      perubahanAt: new Date(perubahanAt),
      ruanganNama: rawat.ruanganLembar(tanggal) ?? "Ruang intensif",
      dokter: dokter.nama,
      dokterPegawaiId: dokter.pegawaiId,
      authorUserId: actor.userId,
      createdAt: kini,
    }), "Lembar ini baru saja disahkan dokter lain. Muat ulang untuk melihatnya.");
  }

  async function sahkan(kunjunganId: string, input: SahkanLembarInput, actor: Actor, permintaanId?: string): Promise<PengesahanDTO> {
    return keDTO(await simpanKiriman<Disahkan>(
      () => catat(kunjunganId, input, actor, permintaanId),
      () => kirimanMilik(permintaanId, actor, (id) => dal.cari(id, kunjunganId)),
    ));
  }

  return { ringkas, sahkan };
}

export const pengesahanPantauService = makePengesahanPantauService();
