// konfigurasiDal — konfigurasi singleton E-Klaim (C-S08) + peta tarif_rs (C-D03).

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";

const ID = "eklaim";

export function get() {
  return db().eklaimKonfigurasi.findUnique({ where: { id: ID } });
}

export function upsert(data: Omit<Prisma.EklaimKonfigurasiUncheckedCreateInput, "id">) {
  return db().eklaimKonfigurasi.upsert({ where: { id: ID }, create: { id: ID, ...data }, update: data });
}

export function listTarifPeta() {
  return db().tarifRsPeta.findMany({ select: { jenis: true, nilai: true, kunci: true } });
}
