import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db/prisma";

export const terakhir = () => db().penegakanAkses.findFirst({ orderBy: [{ dicatatAt: "desc" }, { id: "desc" }] });

export const tambah = (data: Prisma.PenegakanAksesCreateInput) => db().penegakanAkses.create({ data });
