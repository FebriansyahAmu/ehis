import type { AlergiObatRef } from "@/lib/alergi/cocokAlergi";
import * as defaultDal from "@/lib/dal/alergi/alergiPasienDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { AlergiPasienDTO } from "@/lib/schemas/resep/resep";

export interface AlergiTercatat extends AlergiObatRef {
  kategori: string;
  status: string;
}

export interface AlergiPasien {
  daftar: AlergiTercatat[];
  dinyatakanTidakAda: boolean;
}

const URUTAN_BERAT = ["Berat", "Sedang", "Ringan"];

const DARI_PENDAFTARAN = "Pendaftaran";

type Baris = Awaited<ReturnType<typeof defaultDal.listAlergi>>[number];

const toAlergi = ({ category, allergen, reactions, severity, status, bzaKode }: Baris): AlergiTercatat => ({
  kategori: category,
  allergen,
  reactions,
  severity: severity as AlergiTercatat["severity"],
  status,
  bzaKode: bzaKode ?? undefined,
});

const dariPendaftaran = ({ nama, reaksi, tingkat }: Awaited<ReturnType<typeof defaultDal.listAlergiPendaftaran>>[number]): AlergiTercatat => ({
  kategori: DARI_PENDAFTARAN,
  allergen: nama,
  reactions: reaksi ? [reaksi] : [],
  severity: (tingkat ?? undefined) as AlergiTercatat["severity"],
  status: "Aktif",
});

export const toAlergiPasienDTO = ({ daftar, dinyatakanTidakAda }: AlergiPasien): AlergiPasienDTO => ({
  daftar: daftar.map(({ allergen, kategori, severity, status, reactions }) => ({
    allergen, kategori, severity: severity ?? "", status, reactions,
  })),
  dinyatakanTidakAda,
});

export function makeAlergiPasienService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  async function muat(patientId: string, tx?: Tx): Promise<AlergiPasien> {
    const [asesmen, pendaftaran, nka] = await Promise.all([
      dal.listAlergi(patientId, tx), dal.listAlergiPendaftaran(patientId, tx), dal.pernahDinyatakanTanpaAlergi(patientId, tx),
    ]);
    const terbaru = new Map<string, AlergiTercatat>();
    for (const alergi of [...asesmen.map(toAlergi), ...pendaftaran.map(dariPendaftaran)]) {
      const kunci = alergi.allergen.trim().toLowerCase();
      if (kunci && !terbaru.has(kunci)) terbaru.set(kunci, alergi);
    }
    const daftar = [...terbaru.values()].sort(
      (a, b) => URUTAN_BERAT.indexOf(a.severity ?? "Ringan") - URUTAN_BERAT.indexOf(b.severity ?? "Ringan"),
    );
    return { daftar, dinyatakanTidakAda: nka && daftar.length === 0 };
  }

  async function untukKunjungan(kunjunganId: string): Promise<AlergiPasienDTO> {
    const kunjungan = await kunjunganDal.findById(kunjunganId);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    return toAlergiPasienDTO(await muat(kunjungan.patientId));
  }

  return { muat, untukKunjungan };
}

export const alergiPasienService = makeAlergiPasienService();
