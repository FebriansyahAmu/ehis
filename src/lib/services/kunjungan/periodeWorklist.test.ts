import { describe, expect, it } from "vitest";
import { WorklistQuery } from "@/lib/schemas/kunjungan";
import { periodeWorklist } from "./periodeWorklist";

const KINI = new Date("2026-12-23T03:00:00.000Z");
const AWAL_HARI = new Date("2026-12-22T17:00:00.000Z");
const AKHIR_HARI = new Date("2026-12-23T16:59:59.999Z");
const AKHIR_KEMARIN = new Date("2026-12-22T16:59:59.999Z");
const PASIEN = "01a2a7bf-886b-727e-9549-131cc52740ad";

const periode = (query: object) => periodeWorklist(WorklistQuery.parse(query), KINI);

describe("periodeWorklist", () => {
  it("hari ini: dari tengah malam sampai tengah malam di rumah sakit, juga yang baru ditutup hari ini", () => {
    expect(periode({ hari: "ini" })).toEqual({
      dari: AWAL_HARI,
      sampai: AKHIR_HARI,
      ditutupSejak: AWAL_HARI,
      sudahDariAdmisi: true,
    });
  });

  it("hari sebelumnya: yang terlama lebih dulu, termasuk yang tertahan sebelum poli", () => {
    expect(periode({ hari: "sebelumnya" })).toEqual({ sampai: AKHIR_KEMARIN, terlamaDulu: true });
  });

  it("tanpa pilihan: sampai akhir hari ini", () => {
    expect(periode({ unit: "RawatInap" })).toEqual({ sampai: AKHIR_HARI, sudahDariAdmisi: true });
  });

  it("riwayat satu pasien tidak dibatasi waktu", () => {
    expect(periode({ patientId: PASIEN })).toEqual({ dari: undefined, sampai: undefined });
  });

  it("rentang tanggal memakai hari rumah sakit", () => {
    expect(periode({ dari: "2026-12-22", sampai: "2026-12-22" })).toEqual({
      dari: new Date("2026-12-21T17:00:00.000Z"),
      sampai: AKHIR_KEMARIN,
    });
  });

  it("pilihan hari tidak bisa digabung dengan rentang tanggal", () => {
    expect(WorklistQuery.safeParse({ hari: "ini", dari: "2026-12-22" }).success).toBe(false);
  });
});
