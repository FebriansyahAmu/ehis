import { describe, expect, it } from "vitest";
import type { ObservationDTO } from "@/lib/schemas/observation";
import { ttvSnippet } from "../cppt/ttvSnippet";
import { susunTerkini, tanpaUkuran } from "@/lib/vital/terkini";
import { barisTtv, ttvDariRingkas, ttvSnap } from "./ttvResume";

const catatan = (jam: string, vitalSigns: object, lain: Partial<ObservationDTO> = {}): ObservationDTO => ({
  id: jam, kunjunganId: "k", tanggal: "2027-01-01", jam, shift: "Pagi", perawat: "Rina", authorUserId: null, createdAt: "", mengoreksiId: null, ditarik: null,
  waktuObservasi: new Date(`2027-01-01T${jam}`).toISOString(), vitalSigns: { ...tanpaUkuran().vitalSigns, ...vitalSigns },
  statusKesadaran: "Compos_Mentis", tidakDinilai: {}, ...lain,
});
const MASUK = catatan("08:00", { tdSistolik: 120, tdDiastolik: 80, nadi: 80, respirasi: 16, suhu: 36.6, spo2: 98, gcsEye: 4, gcsVerbal: 5, gcsMotor: 6, skalaNyeri: 0 });
const TERINTUBASI = catatan("15:00", { nadi: 96, gcsEye: 2, gcsMotor: 5, beratBadan: 61.5 }, {
  statusKesadaran: null, tidakDinilai: { gcsVerbal: "Terintubasi", kesadaran: "Tersedasi", suhu: "Tidak_Diukur", spo2: "Tidak_Terukur" },
});

describe("tanda vital di resume medis", () => {
  it("satu pengukuran hanya mengisi kolom masuk", () => {
    expect(ttvDariRingkas({ pertama: MASUK, terakhir: MASUK, jumlah: 1 })).toMatchObject({ ttvMasuk: { nadi: 80, gcs: 15 }, ttvPulang: null });
  });

  it("yang tidak diukur saat pulang tertulis kosong, tidak diisi nilai masuk", () => {
    const { ttvMasuk, ttvPulang } = ttvDariRingkas({ pertama: MASUK, terakhir: TERINTUBASI, jumlah: 2 });
    expect(barisTtv(ttvMasuk, ttvPulang)).toEqual([
      ["Tekanan darah (mmHg)", "120/80", "—"],
      ["Nadi (x/mnt)", "80", "96"],
      ["Laju napas (x/mnt)", "16", "—"],
      ["Suhu (°C)", "36,6", "—"],
      ["SpO₂ (%)", "98", "—"],
      ["GCS", "15", "E2 VT M5"],
      ["Kesadaran", "Compos mentis", "—"],
    ]);
    expect(ttvSnap(ttvPulang)).not.toHaveProperty("label");
    expect(ttvSnap(null)).toBeNull();
  });
});

describe("tanda vital yang disisipkan ke CPPT", () => {
  it("menyebut jam nilai yang lebih lama dan yang tidak bisa dinilai", () => {
    const teks = ttvSnippet({ terkini: susunTerkini([TERINTUBASI, MASUK]), terakhir: TERINTUBASI });
    expect(teks).toContain("15:00: TD 120/80 mmHg (MAP 93, diukur 08:00)");
    expect(teks).toContain("Nadi 96 x/mnt, ");
    expect(teks).toContain("SpO₂ tidak dinilai (tidak terbaca alat)");
    expect(teks).toContain("GCS E2 VT M5");
    expect(teks).toContain("BB 61,5 kg.");
    expect(ttvSnippet({ terkini: null, terakhir: null })).toBeNull();
  });
});
