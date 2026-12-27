import { api } from "@/lib/api/client";
import type { Halaman } from "@/lib/daftar/halaman";
import type { ListRiwayatAkunQuery, RiwayatAkunDTO } from "@/lib/schemas/pengguna/riwayatAkun";
import type { CreateUserInput, ListUsersQuery, RingkasanAkunDTO, UpdateUserInput, UserListItemDTO } from "@/lib/schemas/user";

export type { RiwayatAkunDTO } from "@/lib/schemas/pengguna/riwayatAkun";
export type { CreateUserInput, RingkasanAkunDTO, StatusAkun, UpdateUserInput, UserListItemDTO } from "@/lib/schemas/user";

export async function listUsers(params: Partial<ListUsersQuery> = {}, signal?: AbortSignal): Promise<Halaman<UserListItemDTO>> {
  const { data, meta } = await api.get<UserListItemDTO[]>("/auth/users", { query: { ...params }, signal });
  return { items: data, cursor: (meta as { cursor?: string | null } | undefined)?.cursor ?? null };
}

export async function listRiwayatAkun(
  id: string,
  halaman: Partial<ListRiwayatAkunQuery> = {},
  signal?: AbortSignal,
): Promise<Halaman<RiwayatAkunDTO>> {
  const { data, meta } = await api.get<RiwayatAkunDTO[]>(`/auth/users/${encodeURIComponent(id)}/riwayat`, { query: { ...halaman }, signal });
  return { items: data, cursor: (meta as { cursor?: string | null } | undefined)?.cursor ?? null };
}

export async function getRingkasanAkun(signal?: AbortSignal): Promise<RingkasanAkunDTO> {
  const { data } = await api.get<RingkasanAkunDTO>("/auth/users/ringkasan", { signal });
  return data;
}

export async function createUser(input: CreateUserInput): Promise<UserListItemDTO> {
  const { data } = await api.post<UserListItemDTO>("/auth/users", input);
  return data;
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<UserListItemDTO> {
  const { data } = await api.patch<UserListItemDTO>(`/auth/users/${encodeURIComponent(id)}`, input);
  return data;
}
