import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/db/prisma", () => ({ transaction: (isi: (tx: object) => unknown) => isi({}), db: vi.fn(), prisma: {} }));
import type { Actor } from "@/lib/auth/actor";
import * as dal from "@/lib/dal/penugasanRuanganDal";
import { makePenugasanRuanganService } from "./penugasanRuanganService";

describe("penugasan tercatat di riwayat akun", () => {
  const ACTOR = { userId: "admin" } as Actor;
  const tugas = { id: "t-1", peran: null, createdAt: new Date(), pegawaiId: "p-1", locationId: "l-1", pegawai: { gelarDepan: null, namaLengkap: "Dewi", gelarBelakang: null }, location: { kode: "R-1", nama: "ICU" } };

  function bangun(patch: object = {}) {
    const ruangan: string[] = ["Melati (R-9)"];
    const catatPenugasan = vi.fn();
    const palsu = {
      findPegawai: vi.fn().mockResolvedValue({ id: "p-1" }), findLocation: vi.fn().mockResolvedValue({ id: "l-1" }), findByPair: vi.fn().mockResolvedValue(null),
      findById: vi.fn().mockResolvedValue(tugas), listRuanganPegawai: vi.fn(async () => [...ruangan]),
      create: vi.fn(async () => { ruangan.push("ICU (R-1)"); return tugas; }),
      deleteById: vi.fn(async () => { ruangan.length = 0; return true; }),
      ...patch,
    };
    return { catatPenugasan, svc: makePenugasanRuanganService({ dal: { ...dal, ...palsu } as never, akunPegawai: { catatPenugasan } }) };
  }

  it("menyimpan ruangan sebelum dan sesudahnya saat ditugaskan dan dilepas", async () => {
    const { svc, catatPenugasan } = bangun();
    await svc.createPenugasan({ pegawaiId: "p-1", locationId: "l-1" }, ACTOR);
    expect(catatPenugasan).toHaveBeenLastCalledWith({ pegawaiId: "p-1", sebelum: ["Melati (R-9)"], sesudah: ["Melati (R-9)", "ICU (R-1)"] }, ACTOR, {});
    await svc.deletePenugasan("t-1", ACTOR);
    expect(catatPenugasan).toHaveBeenLastCalledWith({ pegawaiId: "p-1", sebelum: ["Melati (R-9)", "ICU (R-1)"], sesudah: [] }, ACTOR, {});
  });

  it("tidak mencatat penugasan yang sudah ada atau yang sudah dilepas orang lain", async () => {
    const ada = bangun({ findByPair: vi.fn().mockResolvedValue(tugas) });
    await expect(ada.svc.createPenugasan({ pegawaiId: "p-1", locationId: "l-1" }, ACTOR)).resolves.toMatchObject({ created: false });
    const hilang = bangun({ deleteById: vi.fn().mockResolvedValue(false) });
    await expect(hilang.svc.deletePenugasan("t-1", ACTOR)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(ada.catatPenugasan).not.toHaveBeenCalled();
    expect(hilang.catatPenugasan).not.toHaveBeenCalled();
  });
});

