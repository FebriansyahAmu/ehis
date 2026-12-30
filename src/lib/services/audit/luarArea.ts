import type { Actor } from "@/lib/auth/actor";
import { bolehDiArea, diAreaPasien, type AksiArea } from "@/lib/auth/aksesArea";
import { isAncillaryActor, unitScopeBypassed } from "@/lib/auth/careUnit";
import * as dokterDal from "@/lib/dal/dokterKunjungan/dokterKunjunganDal";
import * as mutasiDal from "@/lib/dal/mutasiDal";
import { areaKelas, type AreaRawat } from "@/lib/kunjungan/areaRawat";

export interface KunjunganDiakses {
  id: string;
  patientId: string;
  unit: "IGD" | "RawatJalan" | "RawatInap";
  areaRawat: AreaRawat;
  dpjpId: string | null;
}

const tanpaBatasArea = (actor: Actor): boolean =>
  unitScopeBypassed(actor) || isAncillaryActor(actor) || actor.areaKerja.length === 0;

export async function diLuarArea(actor: Actor, k: KunjunganDiakses, aksi: AksiArea): Promise<boolean> {
  if (tanpaBatasArea(actor) || diAreaPasien(actor, k.areaRawat)) return false;
  const [dpjp, pindah] = await Promise.all([
    k.dpjpId ? dokterDal.findDpjp(k.dpjpId) : null,
    aksi === "baca" ? mutasiDal.listKelasDilalui(k.id) : [],
  ]);
  const areaLain = pindah.flatMap((m) => [areaKelas(k.unit, m.dariKelas), areaKelas(k.unit, m.keKelas)]);
  return !bolehDiArea(actor, { area: k.areaRawat, areaLain, dpjpPegawaiId: dpjp?.id ?? null }, aksi);
}
