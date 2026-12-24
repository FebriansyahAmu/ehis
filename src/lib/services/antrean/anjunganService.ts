import { randomUUID } from "node:crypto";
import { estimasiDilayani, hariKe, masihBuka, sisaKuota, sisaUntuk } from "@/lib/antrean/aturan/jadwal";
import { suratUntuk, type SuratKontrol, type TujuanKontrol } from "@/lib/antrean/aturan/kontrol";
import { hariIni, jamKini, kunciTanggal, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { namaTersamar } from "@/lib/antrean/apm/isian";
import { nomorBerlaku } from "@/lib/antrean/nomorAntrean";
import type { Actor } from "@/lib/auth/actor";
import { systemClock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanEntity } from "@/lib/dal/antrean/antreanDal";
import * as identitasDal from "@/lib/dal/antrean/identitasDal";
import type { PasienAnjungan } from "@/lib/dal/antrean/identitasDal";
import * as pengaturanDal from "@/lib/dal/antrean/pengaturanDal";
import { findSlot } from "@/lib/dal/master/jadwalDokterDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type {
  IdentitasPasienInput,
  JadwalAnjunganDTO,
  KesiapanAnjunganDTO,
  KodebookingInput,
  PasienAnjunganDTO,
  PasienBaruInput,
  PasienLamaInput,
  TiketDTO,
} from "@/lib/schemas/antrean/anjungan";
import { STATUS_GUGUR, type CaraBayar, type StatusAntrean } from "@/lib/schemas/antrean/nilai";
import { batasiAkun, batasiIdentitas } from "./batasAnjungan";
import { bisaLangsungKePoli, makeCheckinService, penjaminUtama, type DepsCheckin } from "./checkinService";
import { penandaDari, sidikIdentitas } from "./identitas";
import { mesinAntrean, type DataAmbilNomor } from "./mesinAntrean";
import { antreanPasien } from "./pasienAntrean";
import { pelakuDari } from "./pelaku";
import { slotHariIni, terpakaiPerSlot } from "./slotHariIni";
import { toTiketDTO } from "./tiketMapper";

const JENIS_KONTROL = 3;

type PendaftarLoket = Pick<DataAmbilNomor, "id" | "jenisPasien" | "caraBayar" | "prioritas" | "pasienId">;

const sudahBernomor = (a: AntreanEntity) =>
  Errors.conflict(`Anda sudah punya nomor ${nomorBerlaku(a)} hari ini. Pakai nomor itu, atau ubah di loket admisi`);

const caraBayarBiasa = (p: PasienAnjungan): CaraBayar =>
  penjaminUtama(p)?.tipe.startsWith("BPJS_") ? "BPJS" : "Umum";

export function makeAnjunganService(deps: DepsCheckin = {}) {
  const clock = deps.clock ?? systemClock;
  const mesin = deps.mesin ?? mesinAntrean;
  const { pastikanBisaCheckin, loketUntuk, hadirDiLoket, arahkanKeLoket, daftarkanKePoli, checkin: hadir } =
    makeCheckinService(deps);

  async function kenali(identitas: IdentitasPasienInput, actor: Actor): Promise<PasienAnjungan> {
    await batasiAkun(actor);
    await batasiIdentitas(sidikIdentitas(identitas));
    const pasien = await identitasDal.findPasien(penandaDari(identitas));
    const cocok = pasien?.tanggalLahir && kunciTanggal(pasien.tanggalLahir) === identitas.tanggalLahir;
    if (!cocok) throw Errors.notFound("Nomor dan tanggal lahir tidak cocok dengan data pasien");
    return pasien;
  }

  async function tiket(a: AntreanEntity): Promise<TiketDTO> {
    const { loketId } = a;
    const menunggu = a.status === "MenungguAdmisi" && loketId !== null;
    return toTiketDTO(a, menunggu ? await antreanDal.hitungDiDepan({ ...a, loketId }) : null);
  }

  async function pastikanBolehBernomor(pasienId: string, tanggal: string, poliId: string | null, tx: Tx) {
    await antreanDal.kunciPasien(pasienId, tx);
    const { berjalan, menungguObat } = await antreanPasien(antreanDal, pasienId, tanggalDb(tanggal), tx);
    if (berjalan) throw sudahBernomor(berjalan);
    if (!menungguObat.some((a) => a.poliId === poliId)) return;
    throw Errors.conflict(
      "Obat dari poliklinik ini belum Anda ambil. Ambil dahulu di farmasi, atau pilih poliklinik lain",
    );
  }

  async function terbitkanDiLoket(data: PendaftarLoket, actor: Actor): Promise<AntreanEntity> {
    const pelaku = await pelakuDari(actor);
    const tanggal = hariIni(clock.now());
    return transaction(async (tx) => {
      if (data.pasienId) await pastikanBolehBernomor(data.pasienId, tanggal, null, tx);
      const kelompok = data.prioritas ? "Prioritas" : data.caraBayar;
      const loket = await loketUntuk(data.jenisPasien, { kelompok, poliId: null }, tanggal, tx);
      const angka = await antreanDal.nomorBerikut(tanggalDb(tanggal), loket.huruf, tx);
      const baru = await mesin.ambilNomor(
        { ...data, tanggal, sumber: "Onsite", awalan: loket.huruf, angka, loketId: loket.id },
        pelaku,
        tx,
      );
      return hadirDiLoket(baru, pelaku, tx, { loketId: loket.id });
    });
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

  async function slotKontrol(surat: SuratKontrol[], diFarmasi: AntreanEntity[], kini: Date): Promise<string | null> {
    if (surat.length === 0) return null;
    const terbuka = (await pengaturanDal.listPoliAktif()).filter((p) => !diFarmasi.some((a) => a.poliId === p.id));
    const polis = new Map(terbuka.map((p) => [p.locationId, p]));
    const slots = await slotHariIni(kini, { locationIds: [...polis.keys()] });
    const cocok = slots.find(({ dokter, locationId }) =>
      suratUntuk(surat, { dokterId: dokter.id, kodeBpjs: polis.get(locationId)?.kodeBpjs ?? null }),
    );
    return cocok?.slot.id ?? null;
  }

  async function kesiapan(): Promise<KesiapanAnjunganDTO> {
    const calon = await pengaturanDal.listCalonLoket();
    return {
      permintaanId: randomUUID(),
      menerimaNomor: calon.length > 0,
      loketPrioritas: calon.some((l) => l.pos.kelompokPasienBaru.includes("Prioritas")),
    };
  }

  async function jadwal(): Promise<JadwalAnjunganDTO[]> {
    const kini = clock.now();
    const tanggal = hariIni(kini);
    const polis = await pengaturanDal.listPoliAktif();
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
    const [{ berjalan, menungguObat }, kontrol] = await Promise.all([
      antreanPasien(antreanDal, pasien.id, tanggalDb(tanggal)),
      identitasDal.listSuratKontrol(pasien.id, tanggal),
    ]);
    return {
      nama: namaTersamar(pasien.nama),
      caraBayar: caraBayarBiasa(pasien),
      slotKontrolId: await slotKontrol(kontrol, menungguObat, kini),
      tiket: berjalan ? await tiket(berjalan) : null,
      menungguObat: menungguObat.length > 0 ? await tiket(menungguObat[0]) : null,
    };
  }

  async function pasienBaru({ permintaanId, ...pilihan }: PasienBaruInput, actor: Actor): Promise<TiketDTO> {
    await batasiAkun(actor);
    try {
      return await tiket(await terbitkanDiLoket({ ...pilihan, id: permintaanId, jenisPasien: "Baru" }, actor));
    } catch (e) {
      const sudahTerbit = await antreanDal.findById(permintaanId);
      if (!sudahTerbit) throw e;
      return tiket(sudahTerbit);
    }
  }

  async function lanjutkan(aktif: AntreanEntity, input: PasienLamaInput, actor: Actor): Promise<TiketDTO> {
    if (aktif.slotId !== input.slotId || aktif.caraBayar !== input.caraBayar) {
      throw sudahBernomor(aktif);
    }
    return tiket(aktif.status === "Booked" ? await hadir(aktif, actor) : aktif);
  }

  async function terbitkanDiPoli(
    pasien: PasienAnjungan,
    caraBayar: CaraBayar,
    slotId: string,
    actor: Actor,
  ): Promise<AntreanEntity> {
    const kini = clock.now();
    const tanggal = hariIni(kini);
    const { slot, poli } = await pastikanSlot(slotId, kini);
    const { dokterId } = slot.jadwal;
    const [pelaku, rujukan] = await Promise.all([
      pelakuDari(actor),
      rujukanKontrol(pasien.id, { dokterId, kodeBpjs: poli.kodeBpjs }, tanggal, caraBayar),
    ]);
    const langsung = bisaLangsungKePoli(caraBayar, pasien);
    const antrean = await transaction(async (tx) => {
      await pastikanBolehBernomor(pasien.id, tanggal, poli.id, tx);
      const angka = await antreanDal.nomorBerikut(tanggalDb(tanggal), poli.kode, tx);
      const terpakai = (await terpakaiPerSlot(tanggal, [slot.id], tx)).get(slot.id) ?? { jkn: 0, nonJkn: 0 };
      if (sisaUntuk(sisaKuota(slot, terpakai), caraBayar) === 0) {
        throw Errors.forbiddenState("Kuota dokter ini sudah habis. Pilih jadwal lain atau ke loket admisi");
      }
      const baru = await mesin.ambilNomor(
        {
          tanggal,
          sumber: "Onsite",
          jenisPasien: "Lama",
          caraBayar,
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
      return langsung ? baru : arahkanKeLoket(baru, pelaku, tx);
    });
    return langsung ? daftarkanKePoli(antrean, pasien.id, actor) : antrean;
  }

  async function pasienLama(input: PasienLamaInput, actor: Actor): Promise<TiketDTO> {
    const { identitas, caraBayar, slotId } = input;
    const pasien = await kenali(identitas, actor);
    const { berjalan } = await antreanPasien(antreanDal, pasien.id, tanggalDb(hariIni(clock.now())));
    if (berjalan) return lanjutkan(berjalan, input, actor);
    const antrean = slotId
      ? await terbitkanDiPoli(pasien, caraBayar, slotId, actor)
      : await terbitkanDiLoket({ jenisPasien: "Lama", caraBayar, pasienId: pasien.id }, actor);
    return tiket(antrean);
  }

  async function cariBooking({ kodebooking }: KodebookingInput, actor: Actor): Promise<AntreanEntity> {
    await batasiAkun(actor);
    const antrean = await antreanDal.findByKodebooking(kodebooking);
    if (!antrean) throw Errors.notFound("Kode booking tidak ditemukan");
    if (STATUS_GUGUR.includes(antrean.status as StatusAntrean)) {
      throw Errors.forbiddenState("Booking ini sudah dibatalkan");
    }
    pastikanBisaCheckin(antrean);
    return antrean;
  }

  async function booking(input: KodebookingInput, actor: Actor): Promise<TiketDTO> {
    return tiket(await cariBooking(input, actor));
  }

  async function checkin(input: KodebookingInput, actor: Actor): Promise<TiketDTO> {
    const antrean = await cariBooking(input, actor);
    return tiket(antrean.status === "Booked" ? await hadir(antrean, actor) : antrean);
  }

  return { kesiapan, jadwal, periksaPasien, pasienBaru, pasienLama, booking, checkin };
}

export const anjunganService = makeAnjunganService();
