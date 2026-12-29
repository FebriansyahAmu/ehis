import { describe, expect, it } from "vitest";
import type { TriaseRecordDTO } from "@/lib/schemas/triaseProtocol";
import { levelTerberat, isianKriteria, pakaiProtokol, ubahCentang } from "./protokolTriase";
import { formKosong, type KriteriaTerpilih } from "./triaseForm";

const level = (kode: string, prioritas: number) => ({ id: kode, kode, label: kode, tone: "rose" as const, responsTime: "", prioritas, deskripsi: "" });
const baris = (kode: string, values: Record<string, string[]>) => ({ id: kode, kode, label: kode, tipeNilai: "Kategori" as const, values });

const protokol = (id: string, isDefault = false): TriaseRecordDTO => ({
  id,
  kode: `KODE-${id}`,
  nama: `Protokol ${id}`,
  deskripsi: "",
  protokol: "",
  status: "Aktif",
  isDefault,
  version: 1,
  levels: [level("GAWAT", 1), level("STABIL", 3)],
  parameters: [baris("NAPAS", { GAWAT: ["Henti napas", "Napas < 10"], STABIL: ["Normal"] }), baris("NADI", { GAWAT: ["Tidak teraba"], STABIL: ["Kuat"] })],
});

const pilih = (parameterKode: string, levelKode: string, nilai: string): KriteriaTerpilih => ({
  parameterKode,
  parameterLabel: parameterKode,
  levelKode,
  levelLabel: levelKode,
  nilai,
});

const henti = pilih("NAPAS", "GAWAT", "Henti napas");
const lambat = pilih("NAPAS", "GAWAT", "Napas < 10");
const kuat = pilih("NADI", "STABIL", "Kuat");

describe("pakaiProtokol", () => {
  const bawaan = protokol("a", true);
  const lain = protokol("b");

  it("memakai protokol bawaan untuk pengkajian baru", () => {
    expect(pakaiProtokol(formKosong(), [lain, bawaan])).toMatchObject({ protocolId: "a", protocolNama: "Protokol a", selectedCriteria: [] });
  });

  it("mempertahankan protokol yang masih aktif beserta centangnya", () => {
    const form = { ...formKosong(), ...isianKriteria(lain, [kuat]) };
    expect(pakaiProtokol(form, [bawaan, lain])).toBe(form);
  });

  it("mengosongkan centang bila protokol lamanya sudah nonaktif", () => {
    const form = { ...formKosong(), ...isianKriteria(protokol("lama"), [kuat]) };
    expect(pakaiProtokol(form, [bawaan])).toMatchObject({ protocolId: "a", selectedCriteria: [] });
  });

  it("menerima centang baru sesudah protokol lamanya diganti", () => {
    const form = pakaiProtokol({ ...formKosong(), ...isianKriteria(protokol("lama"), [kuat]) }, [bawaan]);
    const sesudah = { ...form, ...isianKriteria(bawaan, ubahCentang(bawaan, form.selectedCriteria, henti)) };
    expect(pakaiProtokol(sesudah, [bawaan]).selectedCriteria).toEqual([henti]);
  });

  it("membiarkan form saat protokol belum termuat atau tidak ada", () => {
    const form = formKosong();
    expect(pakaiProtokol(form, null)).toBe(form);
    expect(pakaiProtokol(form, [])).toBe(form);
  });
});

describe("ubahCentang", () => {
  const p = protokol("a");

  it("mengurutkan menurut letak di tabel, bukan urutan klik", () => {
    const hasil = [kuat, lambat, henti].reduce<KriteriaTerpilih[]>((semua, c) => ubahCentang(p, semua, c), []);
    expect(hasil).toEqual([henti, lambat, kuat]);
  });

  it("melepas centang yang dipilih lagi", () => {
    expect(ubahCentang(p, [henti, kuat], henti)).toEqual([kuat]);
  });

  it("menaruh kriteria yang sudah tidak ada di tabel di urutan terakhir", () => {
    const hilang = pilih("NAPAS", "GAWAT", "Kriteria lama");
    expect(ubahCentang(p, [hilang], kuat)).toEqual([kuat, hilang]);
  });
});

describe("levelTerberat", () => {
  it("memilih prioritas paling gawat di antara yang dicentang", () => {
    expect(levelTerberat(protokol("a"), [kuat, lambat])?.kode).toBe("GAWAT");
  });

  it("kosong bila belum ada centang atau protokolnya belum ada", () => {
    expect(levelTerberat(protokol("a"), [])).toBeNull();
    expect(levelTerberat(null, [kuat])).toBeNull();
  });
});
