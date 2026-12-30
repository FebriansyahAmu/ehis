import { expect, it, vi } from "vitest";

const { listNamaRuangan } = vi.hoisted(() => ({ listNamaRuangan: vi.fn(async () => [{ id: "r-1", nama: "ICU" }]) }));
vi.mock("@/lib/dal/riwayatPasien/riwayatPasienDal", () => ({ listNamaRuangan }));

import { muatNamaRuangan } from "./namaRuangan";

it("nama ruangan dicari sekali untuk seluruh daftar", async () => {
  const nama = await muatNamaRuangan(["r-1", null, "r-9", "r-1"]);
  expect([nama("r-1"), nama("r-9"), nama(null)]).toEqual(["ICU", null, null]);
  expect(listNamaRuangan.mock.calls).toEqual([[["r-1", "r-9"]]]);
});

it("tanpa ruangan tidak bertanya ke database", async () => {
  listNamaRuangan.mockClear();
  expect((await muatNamaRuangan([null]))(null)).toBeNull();
  expect(listNamaRuangan).not.toHaveBeenCalled();
});
