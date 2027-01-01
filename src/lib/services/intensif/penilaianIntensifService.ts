import type { Actor } from "@/lib/auth/actor";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import type { Jawaban } from "@/lib/intensif/jawaban";
import { masukJenis } from "@/lib/intensif/masuk";
import type { Arah } from "@/lib/intensif/kriteria/kriteria";
import { periksaKeputusan, perluPrioritas, type Prioritas } from "@/lib/intensif/kriteria/penilaian";
import { LABEL_KELAS, ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { ButirDinilai, PenilaianIntensifDTO, PenilaianStateDTO, SimpanPenilaianInput } from "@/lib/schemas/intensif/penilaian";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { hitungDinilai, makeMuatBahan, tandaiKriteria, type SumberKriteria } from "./bahanKriteria";
import { makeDokterPemutus, type SumberDokter } from "./dokterPemutus";
import { rangkaiRawat } from "./rawatIntensif";

interface Ketergantungan extends SumberKriteria, SumberDokter {
  dal?: typeof penilaianDal;
  rawat?: Pick<typeof rawatDal, "listAsalIgd">;
}

export const kePenilaianDTO = (p: penilaianDal.BarisPenilaian): PenilaianIntensifDTO => ({
  id: p.id,
  arah: p.arah as Arah,
  jawaban: p.jawaban as Jawaban | null,
  mutasiId: p.mutasiId,
  darurat: p.darurat,
  jenis: p.jenisRuangan as JenisIntensif,
  ruanganNama: p.ruanganNama,
  kriteriaVersi: p.kriteriaVersi,
  nomorSk: p.nomorSk,
  butir: p.butir as unknown as ButirDinilai[],
  memenuhi: p.memenuhi,
  prioritas: p.prioritas as Prioritas | null,
  alasan: p.alasan,
  penilai: p.penilai,
  dokter: p.dokter,
  dokterPegawaiId: p.dokterPegawaiId,
  disetujuiAt: p.disetujuiAt?.toISOString() ?? null,
  dinilaiAt: p.createdAt.toISOString(),
});

export function makePenilaianIntensifService({ dal = penilaianDal, rawat = rawatDal, kriteria, dataPasien, ...sumberDokter }: Ketergantungan = {}) {
  const muatBahan = makeMuatBahan({ kriteria, dataPasien });
  const pemutus = makeDokterPemutus(sumberDokter);

  async function muatPasien(kunjunganId: string) {
    const kunjungan = await dal.kunjungan(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return { kunjungan, ...rangkaiRawat(kunjungan, await rawat.listAsalIgd([kunjunganId])) };
  }

  async function muatKonteks({ kunjungan, kunjunganIds, rawat: riwayat }: Awaited<ReturnType<typeof muatPasien>>, kini: Date) {
    const ruangan = kunjungan.ruanganId ? await dal.ruangan(kunjungan.ruanganId) : null;
    if (!ruangan || !ruangIntensif(ruangan.locationType)) return { tempat: null, bahan: null };
    const jenis = ruangan.locationType;
    const masuk = masukJenis(riwayat, jenis);
    const tempat = { id: ruangan.id, nama: ruangan.nama, jenis, masukAt: masuk.pada.toISOString(), mutasiId: masuk.mutasiId };
    return { tempat, bahan: await muatBahan(jenis, { kunjunganIds, patientId: kunjungan.patientId }, kini) };
  }

  async function state(kunjunganId: string, actor: Actor, kini = new Date()): Promise<PenilaianStateDTO> {
    const pasien = await muatPasien(kunjunganId);
    const [{ tempat, bahan }, riwayat, dokterSendiri] = await Promise.all([
      muatKonteks(pasien, kini), dal.daftar(pasien.kunjunganIds), pemutus.sendiri(actor),
    ]);
    return {
      tempat: tempat && { nama: tempat.nama, jenis: tempat.jenis, masukAt: tempat.masukAt, mutasiId: tempat.mutasiId },
      bahan,
      dokterSendiri,
      riwayat: riwayat.map(kePenilaianDTO),
    };
  }

  async function catat(kunjunganId: string, input: SimpanPenilaianInput, actor: Actor, id: string | undefined, kini: Date) {
    const { tempat, bahan } = await muatKonteks(await muatPasien(kunjunganId), kini);
    if (!tempat) throw Errors.forbiddenState("Pasien ini tidak sedang berada di ruangan intensif");
    if (!bahan) throw Errors.forbiddenState(`Kriteria ${LABEL_KELAS[tempat.jenis]} belum dibuat di Master`);

    const { arah, memenuhi, alasan } = input;
    const dinilai = tandaiKriteria(bahan, arah, tempat.jenis, input);
    const salah = periksaKeputusan(arah, hitungDinilai(dinilai), input);
    if (Object.keys(salah).length > 0) throw galatIsian(salah);

    return dal.buat({
      id,
      kunjunganId,
      arah,
      jenisRuangan: tempat.jenis,
      ruanganId: tempat.id,
      ruanganNama: tempat.nama,
      ...dinilai,
      memenuhi,
      prioritas: perluPrioritas(arah, memenuhi) ? input.prioritas : null,
      alasan: alasan || null,
      ...await pemutus.catat(actor, input.dokterPegawaiId, kini),
      createdAt: kini,
    });
  }

  async function simpan(
    kunjunganId: string, input: SimpanPenilaianInput, actor: Actor, permintaanId?: string, kini = new Date(),
  ): Promise<PenilaianIntensifDTO> {
    return kePenilaianDTO(await simpanKiriman(
      () => catat(kunjunganId, input, actor, permintaanId, kini),
      () => kirimanMilik(permintaanId, actor, (id) => dal.cari(id, [kunjunganId])),
    ));
  }

  async function setujui(penilaian: penilaianDal.BarisPenilaian | null, actor: Actor, kini: Date): Promise<PenilaianIntensifDTO> {
    if (!penilaian) throw Errors.notFound("Penilaian tidak ditemukan");
    if (!actor.pegawaiId || penilaian.dokterPegawaiId !== actor.pegawaiId) {
      throw Errors.forbidden(`Penilaian ini hanya bisa dikonfirmasi oleh ${penilaian.dokter}`);
    }
    if (penilaian.disetujuiAt) return kePenilaianDTO(penilaian);
    await dal.konfirmasi(penilaian.id, kini, actor.userId);
    return kePenilaianDTO((await dal.cari(penilaian.id)) ?? penilaian);
  }

  async function konfirmasi(kunjunganId: string, penilaianId: string, actor: Actor, kini = new Date()): Promise<PenilaianIntensifDTO> {
    const { kunjunganIds } = await muatPasien(kunjunganId);
    return setujui(await dal.cari(penilaianId, kunjunganIds), actor, kini);
  }

  const konfirmasiMilik = async (penilaianId: string, actor: Actor, kini = new Date()): Promise<PenilaianIntensifDTO> => {
    const penilaian = await dal.cari(penilaianId);
    return setujui(penilaian?.dokterPegawaiId === actor.pegawaiId ? penilaian : null, actor, kini);
  };

  return { state, simpan, konfirmasi, konfirmasiMilik };
}

export const penilaianIntensifService = makePenilaianIntensifService();
