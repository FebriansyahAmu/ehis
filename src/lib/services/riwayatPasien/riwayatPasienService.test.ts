import { expect, it, vi } from "vitest";

vi.mock("@/lib/services/kunjunganService", () => ({ kunjunganService: {} }));

import type { Actor } from "@/lib/auth/actor";
import { makeRiwayatPasienService } from "./riwayatPasienService";

const ACTOR = { userId: "u-1" } as Actor;

it("riwayat pasien memakai batas unit petugas yang sama dengan daftar kunjungan", async () => {
  const getWorklist = vi.fn(async () => ({ items: [], cursor: null }));
  await expect(makeRiwayatPasienService({ getWorklist }).list("p-1", ACTOR)).resolves.toEqual([]);
  expect(getWorklist).toHaveBeenCalledWith({ patientId: "p-1", limit: 50 }, ACTOR);
});
