import type { Actor } from "@/lib/auth/actor";
import * as resepDal from "@/lib/dal/resep/resepDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { dirawatInap } from "@/lib/kunjungan/areaRawat";
import { halanganHenti, sudahDiserahkan, type AlasanHenti } from "@/lib/resep/henti";
import * as fhirOutbox from "@/lib/services/fhir/outboxEnqueue";

type Resep = resepDal.ResepOrderEntity;
type Obat = Resep["items"][number];

export interface PemberiInstruksi {
  sumber: "Langsung" | "Lisan" | "Telepon";
  dokter: string;
  dokterPegawaiId: string | null;
  pencatat: string;
}

export interface Penghentian {
  id?: string;
  alasan: AlasanHenti;
  catatan?: string;
}

export const identitasInstruksi = ({ sumber, dokter, dokterPegawaiId, pencatat }: PemberiInstruksi, actor: Actor, kini: Date) => ({
  sumber,
  dokter,
  dokterPegawaiId,
  pencatat,
  authorUserId: actor.userId,
  authorPegawaiId: actor.pegawaiId,
  dikonfirmasiAt: sumber === "Langsung" ? kini : null,
  dikonfirmasiUserId: sumber === "Langsung" ? actor.userId : null,
});

export function pastikanMasihBerjalan({ kunjungan, isObatPulang, status }: Resep, { namaObat, dihentikanAt, dihentikanOleh }: Obat): void {
  if (dihentikanAt) throw Errors.conflict(`${namaObat} sudah dihentikan oleh ${dihentikanOleh}`);
  const halangan = halanganHenti({ rawatInap: dirawatInap(kunjungan), isObatPulang, status });
  if (halangan) throw Errors.conflict(halangan);
}

export async function hentikanDalam(
  tx: Tx, resep: Resep, obat: Obat, { id, alasan, catatan }: Penghentian, pemberi: PemberiInstruksi, actor: Actor, kini: Date,
) {
  pastikanMasihBerjalan(resep, obat);
  const sebelumSerah = !sudahDiserahkan(resep.status);
  await resepDal.hentikanItem(obat.id, {
    dihentikanAt: kini,
    dihentikanOleh: pemberi.dokter,
    dihentikanUserId: actor.userId,
    dihentikanPegawaiId: pemberi.dokterPegawaiId,
    alasanHenti: alasan,
    catatanHenti: catatan ?? null,
    hentiSebelumSerah: sebelumSerah,
  }, tx);
  const instruksi = await resepDal.createInstruksi({
    id, kunjunganId: resep.kunjunganId, resepItemId: obat.id, jenis: "Henti", ...identitasInstruksi(pemberi, actor, kini),
  }, tx);
  const tersisa = resep.items.some((i) => i.id !== obat.id && !i.dihentikanAt);
  if (sebelumSerah && !tersisa) await resepDal.transition(resep.id, [resep.status], "Dibatalkan", tx);
  await fhirOutbox.enqueueEncounterSync(resep.kunjunganId, "hentiObat", tx);
  return instruksi;
}
