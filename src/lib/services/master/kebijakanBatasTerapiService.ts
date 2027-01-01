import type { Actor } from "@/lib/auth/actor";
import * as dal from "@/lib/dal/master/rsProfilDal";
import { galatIsian } from "@/lib/errors/galatIsian";
import { KebijakanBatasTerapiInput, type KebijakanBatasTerapiDTO } from "@/lib/schemas/master/kebijakanBatasTerapi";
import { rsDayKey } from "@/lib/time/rsTime";
import { rsProfilService } from "./rsProfilService";

async function muat(): Promise<KebijakanBatasTerapiDTO | null> {
  const hasil = KebijakanBatasTerapiInput.safeParse(await dal.kebijakanBatasTerapi());
  return hasil.success ? hasil.data : null;
}

async function simpan(input: KebijakanBatasTerapiInput, actor: Actor, kini = new Date()): Promise<KebijakanBatasTerapiDTO> {
  if (input.tanggalSk > rsDayKey(kini)) throw galatIsian({ tanggalSk: "Tanggal SK tidak boleh sesudah hari ini" });
  await rsProfilService.ensureRow(actor);
  await dal.simpanKebijakanBatasTerapi(input, actor.pegawaiId);
  return input;
}

async function hapus(actor: Actor): Promise<void> {
  await rsProfilService.ensureRow(actor);
  await dal.simpanKebijakanBatasTerapi(null, actor.pegawaiId);
}

export const kebijakanBatasTerapiService = { muat, simpan, hapus };
