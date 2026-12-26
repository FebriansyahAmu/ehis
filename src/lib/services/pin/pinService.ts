import type { Actor } from "@/lib/auth/actor";
import { galatPin } from "@/lib/auth/pin";
import { systemClock, type Clock } from "@/lib/core/clock";
import { hashPassword, verifyPassword } from "@/lib/crypto/password";
import { hashPii } from "@/lib/crypto/pii";
import * as authDal from "@/lib/dal/authDal";
import * as defaultDal from "@/lib/dal/pin/pinDal";
import { Errors } from "@/lib/errors/appError";
import type { AturPinInput, StatusPinDTO } from "@/lib/schemas/pin/pin";
import { periksaSandi, type HasilSandi } from "@/lib/services/auth/periksaSandi";

const KUNCI_TIAP = 5;
const HAPUS_SESUDAH = 10;
const KUNCI_MENIT = 15;

const TOLAK_SANDI: Record<Exclude<HasilSandi, "cocok">, string> = {
  salah: "Kata sandinya tidak cocok",
  terkunci: "Akun ini terkunci sementara karena salah kata sandi. Coba lagi beberapa menit lagi",
  nonaktif: "Akun petugas ini tidak aktif",
};

const tolak = (medan: "pin" | "sandi", pesan: string) => Errors.validation(pesan, { fields: { [medan]: pesan } });

const berkunci = (userId: string, pin: string): string => hashPii(`pin|${userId}|${pin}`);

const status = ({ pinDiaturAt }: Pick<defaultDal.AkunPin, "pinDiaturAt">): StatusPinDTO => ({ diaturAt: pinDiaturAt?.toISOString() ?? null });

export function makePinService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  async function mulai(akun: defaultDal.AkunPin): Promise<number> {
    if (akun.status !== "Active") throw tolak("pin", "Akun petugas ini tidak aktif");
    const kini = clock.now();
    const terkunciSampai = new Date(kini.getTime() + KUNCI_MENIT * 60_000);
    const gagal = await dal.mulaiPercobaan(akun.id, kini, { kunciTiap: KUNCI_TIAP, terkunciSampai });
    if (gagal === null) throw tolak("pin", `Terlalu banyak salah. Coba lagi ${KUNCI_MENIT} menit lagi, atau pilih petugas lain. Akunnya tetap bisa dipakai masuk`);
    return gagal;
  }

  async function periksa(akun: defaultDal.AkunPin, pin: string): Promise<void> {
    if (!akun.pinHash) throw tolak("pin", "Petugas ini belum punya PIN. Buat dulu dengan kata sandi akunnya");
    const gagal = await mulai(akun);
    if (verifyPassword(berkunci(akun.id, pin), akun.pinHash)) {
      await dal.percobaanBerhasil(akun.id);
      return;
    }
    if (gagal < HAPUS_SESUDAH) throw tolak("pin", "PIN-nya tidak cocok");
    await dal.hapusPin(akun.id);
    throw tolak("pin", "PIN salah sepuluh kali berturut-turut, jadi PIN ini dihapus. Buat PIN baru dengan kata sandi akunnya");
  }

  async function buat(akun: defaultDal.AkunPin, { sandi, pin }: AturPinInput): Promise<StatusPinDTO> {
    const galat = galatPin(pin, akun.pegawai.tanggalLahir?.toISOString());
    if (galat) throw tolak("pin", galat);
    const pinDiaturAt = clock.now();
    const hasil = await periksaSandi(akun, sandi, pinDiaturAt, authDal);
    if (hasil !== "cocok") throw tolak("sandi", TOLAK_SANDI[hasil]);
    await dal.simpanPin(akun.id, hashPassword(berkunci(akun.id, pin)), pinDiaturAt);
    return status({ pinDiaturAt });
  }

  async function akunSendiri({ userId }: Actor): Promise<defaultDal.AkunPin> {
    const akun = await dal.findAkun({ id: userId });
    if (!akun) throw Errors.unauthenticated();
    return akun;
  }

  async function konfirmasi(pegawaiId: string, { pin, sandi }: { pin: string; sandi?: string }): Promise<void> {
    const akun = await dal.findAkun({ pegawaiId });
    if (!akun) throw Errors.validation("Petugas ini belum punya akun", { fields: { pegawaiId: "Petugas ini belum punya akun, jadi tidak bisa mengonfirmasi" } });
    if (sandi) await buat(akun, { sandi, pin });
    else await periksa(akun, pin);
  }

  return {
    getStatus: async (actor: Actor): Promise<StatusPinDTO> => status(await akunSendiri(actor)),
    atur: async (input: AturPinInput, actor: Actor): Promise<StatusPinDTO> => buat(await akunSendiri(actor), input),
    konfirmasi,
  };
}

export const pinService = makePinService();
