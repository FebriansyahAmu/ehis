import { describe, expect, it } from "vitest";
import type { BatchDitemukanDTO, PenerimaBatchDTO } from "@/lib/api/farmasi/lacakBatch";
import { ringkasPenerima, susunCsv } from "./petaLacak";

const BATCH: BatchDitemukanDTO = {
  jenis: "Obat", itemId: "o1", batchNo: "PCT-01", nama: "Paracetamol", keterangan: "500 mg", satuan: "tablet", kedaluwarsa: "2027-06-30", sisa: 12,
};
const penerima = (noRM: string, isi: Partial<PenerimaBatchDTO> = {}): PenerimaBatchDTO => ({
  kunjunganId: `k-${noRM}`, noRM, nama: "SITI", noHp: "0812", unit: "RawatInap", ruangan: "Melati", dilayani: false, jumlah: 10, kembali: 0,
  pertama: "2026-12-20T02:00:00.000Z", terakhir: "2026-12-20T02:00:00.000Z", asal: ["Resep"], perkiraan: false, resepId: "r1", ...isi,
});

describe("daftar penerima batch", () => {
  it("pasien dengan dua kunjungan dihitung sekali", () => {
    expect(ringkasPenerima([penerima("1"), penerima("1", { dilayani: true }), penerima("2", { noHp: null, perkiraan: true })]))
      .toEqual({ pasien: 2, dilayani: 1, tanpaTelepon: 1, adaPerkiraan: true });
    expect(ringkasPenerima([])).toEqual({ pasien: 0, dilayani: 0, tanpaTelepon: 0, adaPerkiraan: false });
  });

  it("berkas unduhan menyebut barang, batch, dan batch mana yang hanya perkiraan", () => {
    const [judul, pertama, kedua] = susunCsv(BATCH, [penerima("1", { kembali: 4 }), penerima("2", { perkiraan: true, asal: ["Resep", "Ruangan"] })]);
    expect(pertama).toHaveLength(judul.length);
    expect(pertama).toEqual(expect.arrayContaining(["Paracetamol 500 mg", "PCT-01", "2027-06-30", "SITI", "Rawat inap · Melati", 10, 4, "Ditulis petugas"]));
    expect(kedua).toEqual(expect.arrayContaining(["Resep, Persediaan ruangan", "Perkiraan dari urutan stok"]));
  });
});
