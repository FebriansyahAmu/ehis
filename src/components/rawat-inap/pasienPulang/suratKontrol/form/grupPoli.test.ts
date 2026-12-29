import { describe, expect, it } from "vitest";
import type { DpjpTersediaDTO } from "@/lib/schemas/bpjs/dpjpMapping";
import { grupPoli } from "./grupPoli";

const dokter = (dokterId: string, spesialistik: string | null): DpjpTersediaDTO => ({
  dokterId, pegawaiId: `p-${dokterId}`, nama: `dr. ${dokterId}`, spesialisKode: "Umum", spesialistik, aktif: true, kodeBpjs: "1",
});
const DAFTAR = [dokter("umum", null), dokter("jantung", "Jantung & Pembuluh Darah (Sp.JP)"), dokter("anak", "Anak (Sp.A)")];
const ringkas = (grup: ReturnType<typeof grupPoli>) => grup.map((g) => [g.kode, g.nama, g.dokter.map((d) => d.dokterId).join()]);

describe("grupPoli", () => {
  it("mengelompokkan dokter menurut poli, yang belum dipetakan paling akhir", () => {
    expect(ringkas(grupPoli(DAFTAR, null))).toEqual([
      ["ANA", "Anak", "anak"], ["JAN", "Jantung & Pembuluh Darah", "jantung"], ["", "Poli umum / belum dipetakan", "umum"],
    ]);
  });

  it("mempertahankan poli dan dokter surat yang diubah, walau pemetaannya kini berbeda", () => {
    const hasil = ringkas(grupPoli(DAFTAR, { poliKontrol: "INT", poliNama: "Penyakit Dalam", dokterId: "jantung" }));
    expect(hasil).toContainEqual(["INT", "Penyakit Dalam", "jantung"]);
    expect(hasil).toContainEqual(["JAN", "Jantung & Pembuluh Darah", "jantung"]);
  });

  it("tidak menggandakan dokter dan tetap menampilkan poli saat dokternya sudah tidak ada", () => {
    expect(ringkas(grupPoli(DAFTAR, { poliKontrol: "ANA", poliNama: "Anak", dokterId: "anak" }))).toHaveLength(3);
    expect(ringkas(grupPoli(DAFTAR, { poliKontrol: "INT", poliNama: "Penyakit Dalam", dokterId: null }))).toContainEqual(["INT", "Penyakit Dalam", ""]);
  });
});
