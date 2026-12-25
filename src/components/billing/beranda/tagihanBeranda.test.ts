import { describe, expect, it } from "vitest";
import type { BillingKunjunganRowDTO, RingkasanTagihanDTO } from "@/lib/api/billing/cariTagihan";
import { getBillingStats } from "./berandaBillingShared";
import { PER_KARTU, siapDibayar } from "./tagihanBeranda";

const baris = (kunjunganId: string, sisa: number) => ({ kunjunganId, sisa }) as BillingKunjunganRowDTO;

function ringkasan(terbesar: BillingKunjunganRowDTO[], patch: Partial<RingkasanTagihanDTO> = {}): RingkasanTagihanDTO {
  const sisa = terbesar.reduce((jumlah, b) => jumlah + b.sisa, 0);
  const semua = { jumlah: terbesar.length, total: sisa * 2, sisa };
  return { semua, perStatus: { "belum-lunas": semua, "dibayar-sebagian": semua, lunas: semua, "tanpa-biaya": semua }, terbesar, terpotong: false, ...patch };
}

describe("siapDibayar", () => {
  it("menggabungkan umum dan penjamin menurut sisa terbesar", () => {
    const { semua } = siapDibayar({
      hariIni: ringkasan([]),
      umum: ringkasan([baris("u1", 500), baris("u2", 100)]),
      penjamin: ringkasan([baris("p1", 300)]),
    });
    expect(semua.baris.map((b) => b.kunjunganId)).toEqual(["u1", "p1", "u2"]);
    expect(semua.angka).toEqual({ jumlah: 3, total: 1800, sisa: 900 });
  });

  it("menampilkan paling banyak satu kartu penuh dan menandai angka yang terpotong", () => {
    const banyak = Array.from({ length: PER_KARTU }, (_, n) => baris(`u${n}`, n + 1));
    const { semua, umum } = siapDibayar({
      hariIni: ringkasan([]),
      umum: ringkasan(banyak),
      penjamin: ringkasan([baris("p1", 99)], { terpotong: true }),
    });
    expect(semua.baris).toHaveLength(PER_KARTU);
    expect(semua.baris[0].kunjunganId).toBe("p1");
    expect([semua.terpotong, umum.terpotong]).toEqual([true, false]);
  });
});

describe("getBillingStats", () => {
  it("menandai angka yang dihitung dari sebagian kunjungan", () => {
    const { tertunggak, penjamin } = getBillingStats({
      tagihan: { hariIni: ringkasan([]), umum: ringkasan([baris("u1", 500)], { terpotong: true }), penjamin: ringkasan([]) },
      summary: null,
      openShifts: [],
    });
    expect(tertunggak.jumlah).toBe("1+");
    expect(tertunggak.nilai.endsWith("500+")).toBe(true);
    expect(penjamin).toMatchObject({ jumlah: "0", ada: false });
  });

  it("tetap memberi nol bila tagihan belum dimuat", () => {
    expect(getBillingStats({ tagihan: null, summary: null, openShifts: [{ counter: "A" }, { counter: "A" }] })).toMatchObject({
      hariIni: { jumlah: "0", ada: false }, shiftAktif: { count: 2, counters: 1 },
    });
  });
});
