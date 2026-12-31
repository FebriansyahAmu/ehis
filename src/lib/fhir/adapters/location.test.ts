import { describe, expect, it } from "vitest";
import { toFhirLocation, type LocalLocation } from "./location";

const ruangan = (isi: Partial<LocalLocation> = {}): LocalLocation => ({
  id: "r-1", kode: "R2606010", nama: "ICU", locationType: "ICU", kelas: null, active: true, overrideAlamat: false, ...isi,
});
const kirim = (isi?: Partial<LocalLocation>) => toFhirLocation(ruangan(isi), { orgId: "100", managingOrgIhsId: "org-1", parentAddress: {} });

describe("ruangan ke FHIR Location", () => {
  it("jenis ruangan dikirim sebagai satu type berisi kode Kemenkes dan HL7", () => {
    expect(kirim().type).toEqual([{
      coding: [
        { system: "http://terminology.kemkes.go.id/CodeSystem/location-type", code: "RT0007", display: "Ruang Perawatan Intensif Umum (ICU)" },
        { system: "http://terminology.hl7.org/CodeSystem/v3-RoleCode", code: "ICU", display: "Intensive care unit" },
      ],
    }]);
  });

  it("mengganti jenis ruangan mengganti kodenya, tanpa isian lain", () => {
    expect(kirim({ locationType: "HCU" }).type?.[0].coding.map((c) => c.code)).toEqual(["RT0013"]);
  });

  it("jenis tanpa kode tetap terkirim tanpa type", () => {
    const lokasi = kirim({ locationType: "Gudang", nama: "Gudang Umum" });
    expect(lokasi).not.toHaveProperty("type");
    expect(lokasi.name).toBe("Gudang Umum");
  });
});
