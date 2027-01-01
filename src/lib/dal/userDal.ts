import type { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "@/lib/db/prisma";
import type { StatusAkun } from "@/lib/schemas/user";

export interface CreateUserData {
  pegawaiId: string;
  username: string;
  passwordHash: string;
  roleIds: string[];
}

export interface UpdateUserData {
  username?: string;
  status?: StatusAkun;
  passwordHash?: string;
}

export interface SaringanAkun {
  q?: string;
  status?: StatusAkun;
  peran?: string;
  unit?: string;
}

const akunSelect = {
  id: true,
  username: true,
  status: true,
  lockedUntil: true,
  lastLoginAt: true,
  createdAt: true,
  pegawaiId: true,
  roles: { select: { role: { select: { key: true } } }, orderBy: { assignedAt: "asc" } },
  pegawai: {
    select: {
      namaLengkap: true,
      gelarDepan: true,
      gelarBelakang: true,
      email: true,
      nip: true,
      unitKerja: true,
      profesi: true,
      spesialistik: true,
      isActive: true,
      penugasanRuangan: { where: { location: { deletedAt: null } }, select: { location: { select: { locationType: true } } } },
    },
  },
} as const satisfies Prisma.UserSelect;

export type AkunEntity = Prisma.UserGetPayload<{ select: typeof akunSelect }>;

const mengandung = (kata: string) => ({ contains: kata, mode: "insensitive" as const });

function dimana({ q, status, peran, unit }: SaringanAkun): Prisma.UserWhereInput {
  return {
    deletedAt: null,
    status,
    roles: peran ? { some: { role: { key: peran } } } : undefined,
    pegawai: unit ? { unitKerja: mengandung(unit) } : undefined,
    OR: q
      ? [{ username: mengandung(q) }, { pegawai: { namaLengkap: mengandung(q) } }, { pegawai: { nip: mengandung(q) } }]
      : undefined,
  };
}

export function create({ roleIds, ...data }: CreateUserData, tx?: Tx): Promise<AkunEntity> {
  return db(tx).user.create({
    data: { ...data, mustChangePassword: true, roles: { create: roleIds.map((roleId) => ({ roleId })) } },
    select: akunSelect,
  });
}

export function findById(id: string, tx?: Tx): Promise<AkunEntity | null> {
  return db(tx).user.findFirst({ where: { id, deletedAt: null }, select: akunSelect });
}

export function findByUsername(username: string, tx?: Tx): Promise<{ id: string } | null> {
  return db(tx).user.findFirst({ where: { username }, select: { id: true } });
}

export function findByPegawaiId(pegawaiId: string, tx?: Tx): Promise<{ id: string } | null> {
  return db(tx).user.findFirst({ where: { pegawaiId }, select: { id: true } });
}

export function findRolesByKeys(keys: string[], tx?: Tx): Promise<{ id: string; key: string }[]> {
  return db(tx).role.findMany({ where: { key: { in: keys }, isActive: true }, select: { id: true, key: true } });
}

export async function list(
  { cursor, limit, ...saringan }: SaringanAkun & { cursor?: string; limit: number },
  tx?: Tx,
): Promise<{ items: AkunEntity[]; nextCursor: string | null }> {
  const rows = await db(tx).user.findMany({
    where: dimana(saringan),
    select: akunSelect,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, limit);
  return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
}

export async function hitungStatus(tx?: Tx): Promise<{ status: StatusAkun; jumlah: number }[]> {
  const baris = await db(tx).user.groupBy({ by: ["status"], where: { deletedAt: null }, _count: { _all: true } });
  return baris.map(({ status, _count }) => ({ status, jumlah: _count._all }));
}

export function hitungPeranAktif(kunci: readonly string[], tx?: Tx): Promise<number> {
  return db(tx).user.count({
    where: { deletedAt: null, status: "Active", roles: { some: { role: { key: { in: [...kunci] } } } } },
  });
}

export async function kunciPemilikPeran(kunci: readonly string[], tx: Tx): Promise<void> {
  await tx.$queryRaw`
    SELECT u.id FROM auth.users u
    WHERE EXISTS (
      SELECT 1 FROM auth.user_roles ur JOIN auth.roles r ON r.id = ur.role_id
      WHERE ur.user_id = u.id AND r.key = ANY(${[...kunci]}::text[])
    )
    ORDER BY u.id
    FOR NO KEY UPDATE OF u`;
}

export async function replaceRoles(userId: string, roleIds: string[], tx: Tx): Promise<void> {
  await tx.userRole.deleteMany({ where: { userId, roleId: { notIn: roleIds } } });
  await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId, roleId })), skipDuplicates: true });
}

export async function ubah(userId: string, { passwordHash, ...data }: UpdateUserData, tx: Tx): Promise<void> {
  const sandiBaru = passwordHash ? { passwordHash, mustChangePassword: true, failedLoginCount: 0, lockedUntil: null } : {};
  await tx.user.update({ where: { id: userId }, data: { ...data, ...sandiBaru } });
}
