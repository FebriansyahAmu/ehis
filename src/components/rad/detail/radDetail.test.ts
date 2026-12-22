import { describe, expect, it } from "vitest";
import type { RadAcuanDTO, RadOrderDetailDTO } from "@/lib/schemas/rad/radOrder";
import { VerifikasiIdentitasInput } from "@/lib/schemas/rad/radOrder";
import type { RadResultDTO } from "@/lib/schemas/rad/radResult";
import { toAcuan } from "@/lib/services/rad/radAcuan";
import {
  bacaAngka, daftarKritis, drafAwal, drafSama, drlOrder, isianAkuisisi, kerangkaAda, nilaiAkuisisi,
  payloadAkuisisi, payloadEkspertise, pengion, sisipKerangka, syaratTerbit,
} from "./radDetail";

const order = { catatan: "Sesak napas" } as RadOrderDetailDTO;
const acuan = (o: Partial<RadAcuanDTO> = {}): RadAcuanDTO => ({
  itemId: "i1", nama: "CT Thorax", temuan: "Paru:\nJantung:", kontras: null, kontraindikasi: [], instruksiPasien: null, drl: null, ...o,
});
const hasil = {
  indikasiKlinis: "", teknik: "PA", temuan: "Infiltrat", kesan: "Pneumonia", saran: null,
  criticalFindings: [{ kategori: "Diseksi Aorta" }, { kategori: "Benda asing di trakea" }],
} as unknown as RadResultDTO;

describe("verifikasi identitas", () => {
  it("nama wajib + satu penanda lain", () => {
    expect(VerifikasiIdentitasInput.safeParse({ penanda: ["nama"] }).success).toBe(false);
    expect(VerifikasiIdentitasInput.safeParse({ penanda: ["tglLahir", "noRm"] }).success).toBe(false);
    expect(VerifikasiIdentitasInput.parse({ penanda: ["noRm", "nama", "nama"] }).penanda).toEqual(["nama", "noRm"]);
  });
});

describe("draf ekspertise", () => {
  it("indikasi awal dari catatan klinis; draf tersimpan yang mengosongkannya tetap kosong", () => {
    expect(drafAwal(order, null).indikasi).toBe("Sesak napas");
    expect(drafAwal(order, hasil).indikasi).toBe("");
  });
  it("temuan kritis di luar daftar masuk isian lain", () => {
    const d = drafAwal(order, hasil);
    expect(d.kritis).toEqual(["Diseksi Aorta"]);
    expect(daftarKritis(d)).toEqual(["Diseksi Aorta", "Benda asing di trakea"]);
  });
  it("urutan memilih temuan kritis bukan perubahan", () => {
    const d = drafAwal(order, null);
    expect(drafSama({ ...d, kritis: ["a", "b"] }, { ...d, kritis: ["b", "a"] })).toBe(true);
    expect(drafSama(d, { ...d, kesan: "x" })).toBe(false);
  });
  it("draf tidak pernah menandai temuan kritis sudah dilaporkan", () => {
    const d = drafAwal(order, hasil);
    expect(payloadEkspertise(d, { radiolog: "", terbit: false }).criticalFindings?.every((f) => f.confirmed === false)).toBe(true);
    const lapor = { cara: "Telepon" as const, penerima: "dr. A", pelapor: "dr. B", jam: "10.00" };
    const p = payloadEkspertise(d, { radiolog: "dr. B", terbit: true, lapor });
    expect(p.finalize).toBe(true);
    expect(p.criticalFindings?.every((f) => f.confirmed && f.namaDokter === "dr. A")).toBe(true);
  });
  it("syarat terbit", () => {
    const d = { ...drafAwal(order, null), temuan: "  ", kesan: "Normal" };
    const kurang = syaratTerbit(d, { terverifikasi: false, adaPenandaTangan: true }).filter((s) => !s.ok).map((s) => s.k);
    expect(kurang).toEqual(["identitas", "temuan"]);
  });
  it("kerangka: isi lama tidak ditimpa", () => {
    expect(sisipKerangka("", acuan(), false)).toBe("Paru:\nJantung:");
    const t = sisipKerangka("Sudah ada\n", acuan(), true);
    expect(t).toBe("Sudah ada\n\nCT Thorax\nParu:\nJantung:");
    expect(kerangkaAda(t, acuan())).toBe(true);
    expect(kerangkaAda("", acuan({ temuan: "" }))).toBe(false);
  });
});

describe("akuisisi", () => {
  it("isian mengikuti modalitas; USG/MRI tanpa dosis", () => {
    expect(pengion(["US", "MR"])).toBe(false);
    expect(pengion(["US", "XR"])).toBe(true);
    expect(isianAkuisisi(["MR"]).dosis).toEqual([]);
    expect(isianAkuisisi(["XR", "MG"]).param.map((x) => x.k)).toEqual(["kv", "mAs"]);
    expect(isianAkuisisi(["CT", "RF"]).dosis.map((x) => x.k)).toEqual(["ctdiVol", "dlp", "dap", "waktuFluoro"]);
  });
  it("angka berkoma, teks bukan angka ditandai", () => {
    expect(bacaAngka("1,25")).toBe(1.25);
    expect(bacaAngka(" ")).toBe(undefined);
    expect(bacaAngka("12a")).toBe(null);
    const r = payloadAkuisisi(["CT"], { kvp: "120", mas: "x", dlp: "450,5" }, [acuan({ drl: { ctdiVol: 12, dlp: 400, dap: null, waktuFluoro: null, doseEntrance: null } })]);
    expect(r.salah).toEqual(["mas"]);
    expect(r.dosis).toEqual({ dlp: 450.5, drlDlp: 400 });
  });
  it("sekuens MRI tersimpan sebagai daftar dan terbaca kembali", () => {
    const r = payloadAkuisisi(["MR"], { sekuens: "T1, DWI ," }, []);
    expect(r.paramTeknis).toEqual({ sekuens: ["T1", "DWI"] });
    expect(nilaiAkuisisi({ paramTeknis: { sekuens: ["T1", "DWI"], kv: 7.5 }, dosis: null } as never)).toEqual({ sekuens: "T1, DWI", kv: "7,5" });
  });
  it("DRL terketat antar pemeriksaan", () => {
    const d = (dlp: number | null) => ({ ctdiVol: null, dlp, dap: null, waktuFluoro: null, doseEntrance: null });
    expect(drlOrder([acuan({ drl: d(900) }), acuan({ drl: d(600) }), acuan()], "dlp")).toBe(600);
    expect(drlOrder([acuan()], "dlp")).toBe(null);
  });
});

describe("acuan katalog", () => {
  it("membaca JSONB longgar + menyamakan satuan DRL", () => {
    const a = toAcuan("i", "Fluoro", {
      reportingTemplate: { templateTemuan: " Isi " }, kontras: { jenis: "Tanpa" }, persiapan: null,
      drlReferensi: { dap: 20, waktuFluoroMenit: 2, dlp: "x" },
    });
    expect(a.temuan).toBe("Isi");
    expect(a.kontras).toBe(null);
    expect(a.drl).toEqual({ ctdiVol: null, dlp: null, dap: 20000, waktuFluoro: 120, doseEntrance: null });
    expect(toAcuan("i", "n", { reportingTemplate: null, kontras: { jenis: "Gadolinium", dosisMl: 15 }, persiapan: { kontraindikasi: ["Alergi", 3] }, drlReferensi: null }).kontras?.dosisMl).toBe(15);
  });
});
