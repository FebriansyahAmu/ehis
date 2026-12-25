import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { RujukanEksternalInput } from "@/lib/schemas/rujukanEksternal/rujukanEksternal";

const tersimpan = vi.hoisted(() => [] as { id: string; kunjunganId: string; detail: object }[]);
const dipegang = vi.hoisted(() => new Set<string>());
const jeda = vi.hoisted(() => () => new Promise((r) => setTimeout(r, 5)));

vi.mock("@/lib/dal/rujukanEksternal/rujukanEksternalDal", () => ({
  list: async () => [...tersimpan],
  nextSeq: async () => { await jeda(); return tersimpan.length + 1; },
  create: async (data: { kunjunganId: string; detail: object }) => {
    const baris = { ...data, id: `r${tersimpan.length}`, createdAt: new Date() };
    tersimpan.push(baris);
    return baris;
  },
}));
vi.mock("@/lib/dal/kunciProses/kunciProsesDal", () => ({
  ambil: async (kunci: string) => !dipegang.has(kunci) && !!dipegang.add(kunci),
  lepas: async (kunci: string) => { dipegang.delete(kunci); },
}));
vi.mock("@/lib/dal/kunjunganDal", () => ({ findById: async (id: string) => ({ id, status: "InService", penjaminTipe: "Umum", pasien: null, sep: null, dpjpId: null }) }));
vi.mock("@/lib/dal/diagnosa/diagnosaDal", () => ({ listDiagnosa: async () => [{ kodeIcd10: "I50", namaDiagnosis: "Gagal jantung" }] }));
vi.mock("@/lib/db/prisma", () => ({ transaction: (kerja: (tx: unknown) => unknown) => kerja("tx") }));
vi.mock("@/lib/services/actorName", () => ({ resolveActorNama: async () => "dr. Budi", namaTampilPegawai: () => "dr. Budi" }));
vi.mock("@/lib/services/master/rsProfilService", () => ({ rsProfilService: { get: async () => ({ nama: "RS Uji" }) } }));
vi.mock("@/lib/bpjs/server/config", () => ({ getBpjsConfig: () => ({ kodePpk: "" }), isBpjsMockMode: () => true }));
vi.mock("@/lib/services/bpjs/rujukanKeluar", () => ({ insertRujukanVclaim: vi.fn(), deleteRujukanVclaim: vi.fn() }));
vi.mock("@/lib/rujukan/aturanRujukan", async (asli) => ({ ...(await asli<object>()), periksaIsian: () => ({}) }));

import { rujukanEksternalService } from "./rujukanEksternalService";

const budi = { userId: "u1", pegawaiId: "p1", roles: [] } as unknown as Actor;
const isian = {
  tglRujukan: "2026-12-25", tglRencanaKunjungan: "2026-12-26", jnsPelayanan: "2", tipeRujukan: "0", catatan: "",
  tujuanRujukan: { kode: "0302R001", nama: "RS Rujukan" }, poliTujuan: { kode: "JAN", nama: "Jantung" }, diagnosa: { kode: "I50", nama: "" },
} as unknown as RujukanEksternalInput;

beforeEach(() => {
  tersimpan.length = 0;
  dipegang.clear();
});

describe("menerbitkan rujukan", () => {
  it("dua permintaan bersamaan untuk pasien yang sama hanya menerbitkan satu rujukan", async () => {
    const hasil = await Promise.allSettled([
      rujukanEksternalService.create("k1", isian, budi), rujukanEksternalService.create("k1", isian, budi),
    ]);
    expect(hasil.map((h) => h.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(tersimpan).toHaveLength(1);
  });

  it("rujukan yang sama ditolak juga sesudah yang pertama selesai", async () => {
    await rujukanEksternalService.create("k1", isian, budi);
    await expect(rujukanEksternalService.create("k1", isian, budi)).rejects.toMatchObject({ code: "CONFLICT" });
  });
});
