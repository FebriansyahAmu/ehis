import { describe, expect, it } from "vitest";
import { galatIsian } from "./galatIsian";
import { KoreksiObservasiInput, ObservationInput } from "./observation";

const LENGKAP = {
  tdSistolik: 120, tdDiastolik: 80, nadi: 80, respirasi: 16, suhu: 36.6, spo2: 98, gcsEye: 4, gcsVerbal: 5, gcsMotor: 6, skalaNyeri: 0,
  statusKesadaran: "Compos_Mentis", tidakDinilai: {},
};
const galat = (isi: object) => galatIsian(ObservationInput.safeParse({ ...LENGKAP, ...isi }));

describe("isi pencatatan tanda vital", () => {
  it("menerima hasil lengkap", () => {
    expect(ObservationInput.parse(LENGKAP)).toEqual(LENGKAP);
  });

  it("nilai kosong wajib beralasan", () => {
    expect(galat({ spo2: null })).toEqual({ spo2: "Isi spo₂ atau alasannya" });
    expect(galat({ spo2: null, tidakDinilai: { spo2: "Tidak_Terukur" } })).toEqual({});
  });

  it("menolak nilai dan alasan sekaligus, serta alasan milik ukuran lain", () => {
    expect(galat({ tidakDinilai: { nadi: "Tidak_Terukur" } })).toEqual({ nadi: "Isi nilainya atau alasannya, jangan keduanya" });
    expect(galat({ nadi: null, tidakDinilai: { nadi: "Terintubasi" } })).toEqual({ nadi: "Alasan ini tidak berlaku untuk ukuran ini" });
  });

  it("tekanan darah palpasi menyimpan sistolik saja", () => {
    expect(galat({ tdSistolik: 70, tdDiastolik: null, tidakDinilai: { td: "Palpasi" } })).toEqual({});
    expect(galat({ tdSistolik: 70, tdDiastolik: null })).toHaveProperty("tdDiastolik");
    expect(galat({ tidakDinilai: { td: "Palpasi" } })).toHaveProperty("tdDiastolik");
    expect(galat({ tdSistolik: null, tdDiastolik: null, tidakDinilai: { td: "Palpasi" } })).toHaveProperty("tdSistolik");
  });

  it("menolak catatan yang tidak berisi satu pun hasil", () => {
    const semua = Object.fromEntries(["td", "nadi", "respirasi", "suhu", "spo2", "gcsEye", "gcsVerbal", "gcsMotor", "skalaNyeri", "kesadaran"].map((p) => [p, "Tidak_Diukur"]));
    const kosong = {
      tdSistolik: null, tdDiastolik: null, nadi: null, respirasi: null, suhu: null, spo2: null, gcsEye: null, gcsVerbal: null, gcsMotor: null,
      skalaNyeri: null, statusKesadaran: null, tidakDinilai: semua,
    };
    expect(galat(kosong)).toEqual({ td: "Isi paling sedikit satu hasil pengukuran" });
    expect(galat({ ...kosong, beratBadan: 61.5 })).toEqual({});
  });

  it("koreksi wajib beralasan", () => {
    expect(KoreksiObservasiInput.safeParse({ alasan: "  ", pengganti: null }).success).toBe(false);
    expect(KoreksiObservasiInput.safeParse({ alasan: "Salah pasien", pengganti: null }).success).toBe(true);
  });
});
