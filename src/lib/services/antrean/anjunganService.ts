import { estimasiDilayani, hariKe, masihBuka, sisaKuota, sisaUntuk } from "@/lib/antrean/aturan/jadwal";
import { suratUntuk, type SuratKontrol, type TujuanKontrol } from "@/lib/antrean/aturan/kontrol";
import { pilihLoket } from "@/lib/antrean/aturan/loket";
import { hariIni, jamKini, kunciTanggal, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { namaTersamar } from "@/lib/antrean/apm/isian";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hashPii } from "@/lib/crypto/pii";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as identitasDal from "@/lib/dal/antrean/identitasDal";
import type { PasienAnjungan, PenandaPasien } from "@/lib/dal/antrean/identitasDal";
import * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import { listLoketDibuka } from "@/lib/dal/antrean/sesiLoketDal";
import { findSlot } from "@/lib/dal/master/jadwalDokterDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors, isAppError } from "@/lib/errors/appError";
import type {
  IdentitasPasienInput,
  JadwalAnjunganDTO,
  KodebookingInput,
  PasienAnjunganDTO,
  PasienBaruInput,
  PasienLamaInput,
  TiketDTO,
} from "@/lib/schemas/antrean/anjungan";
import { STATUS_GUGUR, type CaraBayar, type KelompokPasien, type StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { kunjunganService } from "@/lib/services/kunjunganService";
import { rsStartOfDay } from "@/lib/time/rsTime";
import { batasiAkun, batasiIdentitas } from "./batasAnjungan";
import { mesinAntrean, type MesinAntrean } from "./mesinAntrean";
import { pelakuDari } from "./pelaku";
import { slotHariIni, terpakaiPerSlot } from "./slotHariIni";
import { toTiketDTO } from "./tiketMapper";

const JENIS_KONTROL = 3;
const PENJAMIN_LEWAT_LOKET = ["Asuransi", "Jamkesda"];

interface Deps {
  clock?: Clock;
  mesin?: MesinAntrean;
  daftarkan?: typeof kunjunganService.registerKunjungan;
}

function penanda({ jenis, nomor }: IdentitasPasienInput): PenandaPasien {
  if (jenis === "noRm") return { noRm: nomor };
  return jenis === "nik" ? { nikHash: hashPii(nomor) } : { kartuHash: hashPii(nomor) };
}

const penjaminUtama = (p: PasienAnjungan) => p.penjamin.find((j) => j.isPrimer) ?? p.penjamin[0];

const caraBayarBiasa = (p: PasienAnjungan): CaraBayar =>
  penjaminUtama(p)?.tipe.startsWith("BPJS_") ? "BPJS" : "Umum";

const bisaLangsungKePoli = (caraBayar: string, p: PasienAnjungan): boolean =>
  caraBayar === "Umum" && p.dataLengkap && !PENJAMIN_LEWAT_LOKET.includes(penjaminUtama(p)?.tipe ?? "");

export function makeAnjunganService(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;
  const daftarkan = deps.daftarkan ?? kunjunganService.registerKunjungan;

  async function kenali(identitas: IdentitasPasienInput, actor: Actor): Promise<PasienAnjungan> {
    batasiAkun(actor);
    batasiIdentitas(hashPii(`${identitas.jenis}:${identitas.nomor}`));
    const pasien = await identitasDal.findPasien(penanda(identitas));
    const cocok = pasien?.tanggalLahir && kunciTanggal(pasien.tanggalLahir) === identitas.tanggalLahir;
    if (!cocok) throw Errors.notFound("Nomor dan tanggal lahir tidak cocok dengan data pasien");
    return pasien;
  }

  async function loketUntuk(kelompok: KelompokPasien, tanggal: string, tx: Tx) {
    const calon = await pengaturanDal.listCalonLoket(tx);
    const menunggu = await antreanDal.hitungDiLoket(tanggalDb(tanggal), tx);
    const dibuka = await listLoketDibuka(rsStartOfDay(tanggal) ?? clock.now(), tx);
    const dipilih = pilihLoket(
      calon.map((l) => ({
        id: l.id,
        huruf: l.huruf,
        kelompok: l.pos.kelompokPasienBaru,
        menunggu: menunggu.get(l.id) ?? 0,
        buka: dibuka.has(l.id),
      })),
      kelompok,
    );
    if (!dipilih) throw Errors.forbiddenState("Belum ada loket admisi yang menerima nomor. Hubungi petugas");
    return dipilih;
  }

  async function keLoket(a: AntreanEntity, actor: Actor, keterangan?: string): Promise<AntreanEntity> {
    const pelaku = await pelakuDari(actor);
    return transaction(async (tx) => {
      const kelompok = a.prioritas ? "Prioritas" : (a.caraBayar as CaraBayar);
      const { id: loketId } = await loketUntuk(kelompok, kunciTanggal(a.tanggal), tx);
      return mesin.langkahWajib(a, "hadirAdmisi", pelaku, tx, { loketId, keterangan, patch: { loketId } });
    });
  }

  async function kePoli(a: AntreanEntity, pasienId: string, actor: Actor): Promise<AntreanEntity> {
    if (!a.poli || !a.dokter) return keLoket(a, actor);
    try {
      await daftarkan(
        {
          patientId: pasienId,
          unit: "RawatJalan",
          tanggal: kunciTanggal(a.tanggal),
          jam: jamKini(clock.now()),
          poli: a.poli.location.nama,
          ruanganId: a.poli.location.id,
          dpjpId: a.dokter.id,
          penjaminTipe: "Umum",
          kodebooking: a.kodebooking,
        },
        actor,
      );
    } catch (e) {
      if (isAppError(e)) return keLoket(a, actor, e.message);
      throw e;
    }
    return (await antreanDal.findById(a.id)) ?? a;
  }

  async function masukkan(a: AntreanEntity, actor: Actor): Promise<TiketDTO> {
    const pasien = a.pasien ? await identitasDal.findPasienById(a.pasien.id) : null;
    const langsung = pasien !== null && bisaLangsungKePoli(a.caraBayar, pasien);
    return toTiketDTO(langsung ? await kePoli(a, pasien.id, actor) : await keLoket(a, actor));
  }

  async function pastikanSlot(slotId: string, kini: Date) {
    const slot = await findSlot(slotId);
    if (!slot || slot.hari !== hariKe(hariIni(kini)) || !masihBuka(slot, jamKini(kini))) {
      throw Errors.forbiddenState("Jadwal dokter ini sudah tutup. Pilih jadwal lain");
    }
    const poli = await pengaturanDal.findPoliByLokasi({ locationId: slot.jadwal.locationId });
    if (!poli?.aktif) throw Errors.forbiddenState("Poliklinik ini belum menerima antrean dari anjungan");
    return { slot, poli };
  }

  async function rujukanKontrol(pasienId: string, tujuan: TujuanKontrol, tanggal: string, caraBayar: CaraBayar) {
    if (caraBayar !== "BPJS") return {};
    const surat = (await identitasDal.listSuratKontrol(pasienId, tanggal)).filter((s) => s.noReferensi);
    const cocok = suratUntuk(surat, tujuan);
    return cocok?.noReferensi ? { jenisKunjungan: JENIS_KONTROL, nomorReferensi: cocok.noReferensi } : {};
  }

  async function listPoliAktif() {
    return (await pengaturanDal.listPoli()).filter((p) => p.aktif && p.location.active && !p.location.deletedAt);
  }

  async function slotKontrol(surat: SuratKontrol[], kini: Date): Promise<string | null> {
    if (surat.length === 0) return null;
    const polis = new Map((await listPoliAktif()).map((p) => [p.locationId, p]));
    const slots = await slotHariIni(kini, { locationIds: [...polis.keys()] });
    const cocok = slots.find(({ dokter, locationId }) =>
      suratUntuk(surat, { dokterId: dokter.id, kodeBpjs: polis.get(locationId)?.kodeBpjs ?? null }),
    );
    return cocok?.slot.id ?? null;
  }

  async function jadwal(): Promise<JadwalAnjunganDTO[]> {
    const kini = clock.now();
    const tanggal = hariIni(kini);
    const polis = await listPoliAktif();
    const slots = await slotHariIni(kini, { locationIds: polis.map((p) => p.locationId) });
    return polis.map((p) => ({
      poliId: p.id,
      kode: p.kode,
      nama: p.location.nama,
      slots: slots
        .filter((s) => s.locationId === p.locationId)
        .map(({ slot, dokter, sisa, terpakai }) => ({
          slotId: slot.id,
          dokter: dokter.nama,
          jamMulai: slot.jamMulai,
          jamSelesai: slot.jamSelesai,
          sisaJkn: sisa.jkn,
          sisaNonJkn: sisa.nonJkn,
          estimasiAt: estimasiDilayani(tanggal, slot, terpakai.jkn + terpakai.nonJkn, kini).toISOString(),
        })),
    }));
  }

  async function periksaPasien(identitas: IdentitasPasienInput, actor: Actor): Promise<PasienAnjunganDTO> {
    const pasien = await kenali(identitas, actor);
    const kini = clock.now();
    const tanggal = hariIni(kini);
    const [aktif, kontrol] = await Promise.all([
      antreanDal.findAktifPasien(pasien.id, tanggalDb(tanggal)),
      identitasDal.listSuratKontrol(pasien.id, tanggal),
    ]);
    return {
      nama: namaTersamar(pasien.nama),
      caraBayar: caraBayarBiasa(pasien),
      slotKontrolId: await slotKontrol(kontrol, kini),
      tiket: aktif ? toTiketDTO(aktif) : null,
    };
  }

  async function pasienBaru(input: PasienBaruInput, actor: Actor): Promise<TiketDTO> {
    batasiAkun(actor);
    const pelaku = await pelakuDari(actor);
    const tanggal = hariIni(clock.now());
    const antrean = await transaction(async (tx) => {
      const loket = await loketUntuk(input.prioritas ? "Prioritas" : input.caraBayar, tanggal, tx);
      const angka = await antreanDal.nomorBerikut(tanggalDb(tanggal), loket.huruf, tx);
      const baru = await mesin.ambilNomor(
        { ...input, tanggal, sumber: "Onsite", jenisPasien: "Baru", awalan: loket.huruf, angka, loketId: loket.id },
        pelaku,
        tx,
      );
      return mesin.langkahWajib(baru, "hadirAdmisi", pelaku, tx, { loketId: loket.id });
    });
    return toTiketDTO(antrean);
  }

  async function lanjutkan(aktif: AntreanEntity, input: PasienLamaInput, actor: Actor): Promise<TiketDTO> {
    if (aktif.slotId !== input.slotId || aktif.caraBayar !== input.caraBayar) {
      const nomor = formatNomor(aktif.awalan, aktif.angka);
      throw Errors.conflict(`Anda sudah punya nomor ${nomor} hari ini. Pakai nomor itu, atau ubah di loket admisi`);
    }
    return aktif.status === "Booked" ? masukkan(aktif, actor) : toTiketDTO(aktif);
  }

  async function pasienLama(input: PasienLamaInput, actor: Actor): Promise<TiketDTO> {
    const pasien = await kenali(input.identitas, actor);
    const kini = clock.now();
    const tanggal = hariIni(kini);
    const aktif = await antreanDal.findAktifPasien(pasien.id, tanggalDb(tanggal));
    if (aktif) return lanjutkan(aktif, input, actor);

    const { slot, poli } = await pastikanSlot(input.slotId, kini);
    const { dokterId } = slot.jadwal;
    const [pelaku, rujukan] = await Promise.all([
      pelakuDari(actor),
      rujukanKontrol(pasien.id, { dokterId, kodeBpjs: poli.kodeBpjs }, tanggal, input.caraBayar),
    ]);
    const antrean = await transaction(async (tx) => {
      const angka = await antreanDal.nomorBerikut(tanggalDb(tanggal), poli.kode, tx);
      const terpakai = (await terpakaiPerSlot(tanggal, [slot.id], tx)).get(slot.id) ?? { jkn: 0, nonJkn: 0 };
      if (sisaUntuk(sisaKuota(slot, terpakai), input.caraBayar) === 0) {
        throw Errors.forbiddenState("Kuota dokter ini sudah habis. Pilih jadwal lain atau ke loket admisi");
      }
      return mesin.ambilNomor(
        {
          tanggal,
          sumber: "Onsite",
          jenisPasien: "Lama",
          caraBayar: input.caraBayar,
          pasienId: pasien.id,
          poliId: poli.id,
          dokterId,
          slotId: slot.id,
          awalan: poli.kode,
          angka,
          estimasiAt: estimasiDilayani(tanggal, slot, terpakai.jkn + terpakai.nonJkn, kini),
          ...rujukan,
        },
        pelaku,
        tx,
      );
    });
    return masukkan(antrean, actor);
  }

  async function cariBooking({ kodebooking }: KodebookingInput, actor: Actor): Promise<AntreanEntity> {
    batasiAkun(actor);
    const antrean = await antreanDal.findByKodebooking(kodebooking);
    if (!antrean) throw Errors.notFound("Kode booking tidak ditemukan");
    if (STATUS_GUGUR.includes(antrean.status as StatusAntrean)) {
      throw Errors.forbiddenState("Booking ini sudah dibatalkan");
    }
    const tanggal = kunciTanggal(antrean.tanggal);
    if (tanggal !== hariIni(clock.now())) {
      throw Errors.forbiddenState(`Booking ini untuk tanggal ${tanggal}, bukan hari ini`);
    }
    return antrean;
  }

  async function booking(input: KodebookingInput, actor: Actor): Promise<TiketDTO> {
    return toTiketDTO(await cariBooking(input, actor));
  }

  async function checkin(input: KodebookingInput, actor: Actor): Promise<TiketDTO> {
    const antrean = await cariBooking(input, actor);
    return antrean.status === "Booked" ? masukkan(antrean, actor) : toTiketDTO(antrean);
  }

  return { jadwal, periksaPasien, pasienBaru, pasienLama, booking, checkin };
}

export const anjunganService = makeAnjunganService();
