import type { AlergiObatRef } from "@/lib/alergi/cocokAlergi";
import { kenaliAlergen, type AlergenDikenal } from "@/lib/alergi/kenaliAlergen";
import * as defaultDal from "@/lib/dal/alergi/alergiPasienDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { AlergiPasienDTO, RiwayatObatPasienDTO } from "@/lib/schemas/resep/resep";
import { riwayatEfekService } from "@/lib/services/farmasi/riwayatEfekService";
import { muatKamusObat } from "./kamusObat";

interface AlergiTertulis extends AlergiObatRef {
  kategori: string;
  status: string;
  zatAktif: string[];
}

export type AlergiTercatat = AlergiTertulis & AlergenDikenal;

export interface AlergiPasien {
  daftar: AlergiTercatat[];
  dinyatakanTidakAda: boolean;
}

const URUTAN_BERAT = ["Berat", "Sedang", "Ringan"];

const DARI_PENDAFTARAN = "Pendaftaran";
const BUKAN_OBAT = new Set(["Makanan", "Lainnya"]);
const BUKAN_ZAT_OBAT: AlergenDikenal = { zatAktif: [], namaZat: [], dikenali: true };

type Baris = Awaited<ReturnType<typeof defaultDal.listAlergi>>[number];

export const kodeZat = ({ zatAktif, bzaKode }: { zatAktif: string[]; bzaKode: string | null }): string[] =>
  zatAktif.length > 0 || !bzaKode ? zatAktif : [bzaKode];

const toAlergi = ({ category, allergen, reactions, severity, status, ...zat }: Baris): AlergiTertulis => ({
  kategori: category,
  allergen,
  reactions,
  severity: severity as AlergiTercatat["severity"],
  status,
  zatAktif: kodeZat(zat),
});

const dariPendaftaran = ({ nama, reaksi, tingkat }: Awaited<ReturnType<typeof defaultDal.listAlergiPendaftaran>>[number]): AlergiTertulis => ({
  kategori: DARI_PENDAFTARAN,
  allergen: nama,
  reactions: reaksi ? [reaksi] : [],
  severity: (tingkat ?? undefined) as AlergiTercatat["severity"],
  status: "Aktif",
  zatAktif: [],
});

export const toAlergiPasienDTO = ({ daftar, dinyatakanTidakAda }: AlergiPasien): AlergiPasienDTO => ({
  daftar: daftar.map(({ allergen, kategori, severity, status, reactions, zatAktif, namaZat, dikenali }) => ({
    allergen, kategori, severity: severity ?? "", status, reactions, zatAktif, namaZat, dikenali,
  })),
  dinyatakanTidakAda,
});

export function makeAlergiPasienService(
  { dal = defaultDal, muatKamus = muatKamusObat, efek = riwayatEfekService }: { dal?: typeof defaultDal; muatKamus?: typeof muatKamusObat; efek?: typeof riwayatEfekService } = {},
) {
  async function muat(patientId: string, tx?: Tx): Promise<AlergiPasien> {
    const [asesmen, pendaftaran, nka] = await Promise.all([
      dal.listAlergi(patientId, tx), dal.listAlergiPendaftaran(patientId, tx), dal.pernahDinyatakanTanpaAlergi(patientId, tx),
    ]);
    const terbaru = new Map<string, AlergiTertulis>();
    for (const alergi of [...asesmen.map(toAlergi), ...pendaftaran.map(dariPendaftaran)]) {
      const kunci = alergi.allergen.trim().toLowerCase();
      if (kunci && !terbaru.has(kunci)) terbaru.set(kunci, alergi);
    }
    const kamus = terbaru.size > 0 ? await muatKamus() : [];
    const kenali = (alergi: AlergiTertulis): AlergiTercatat => ({
      ...alergi,
      ...(BUKAN_OBAT.has(alergi.kategori) ? BUKAN_ZAT_OBAT : kenaliAlergen(alergi.allergen, alergi.zatAktif, kamus)),
    });
    const daftar = [...terbaru.values()].map(kenali).sort(
      (a, b) => URUTAN_BERAT.indexOf(a.severity ?? "Ringan") - URUTAN_BERAT.indexOf(b.severity ?? "Ringan"),
    );
    return { daftar, dinyatakanTidakAda: nka && daftar.length === 0 };
  }

  async function untukKunjungan(kunjunganId: string): Promise<RiwayatObatPasienDTO> {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    const [alergi, efekSamping] = await Promise.all([muat(kunjungan.patientId), efek.obatDicurigai(kunjungan.patientId)]);
    return { ...toAlergiPasienDTO(alergi), efekSamping };
  }

  return { muat, untukKunjungan };
}

export const alergiPasienService = makeAlergiPasienService();
