import { describe, expect, it } from "vitest";
import { bawaanIc, isianAwal, pasangIc, type IsianIc, type PeranTtd } from "./icForm";
import { PERAN_TTD, sidikTtd, tanpaTtd, ttdBasi } from "./tandaTangan";

const BUDI = { pegawaiId: "d1", nama: "dr. Budi", spesialistik: null, dpjp: true, diRuangan: true };

function ditandatangani(): IsianIc {
  const isian = { ...isianAwal(bawaanIc("Ns. Rina", BUDI)), tindakan: { nama: "Pasang WSD" }, keputusan: "setuju" as const };
  const ttd = Object.fromEntries(PERAN_TTD.map((p) => [p, { metode: "draw", data: "data:image/png;base64,x", sidik: sidikTtd(isian, p) }]));
  return { ...isian, ttd: ttd as IsianIc["ttd"] };
}

describe("ttdBasi", () => {
  it.each<[string, Partial<IsianIc>, readonly PeranTtd[]]>([
    ["isi tidak berubah", {}, []],
    ["waktu persetujuan diubah", { waktu: "2026-12-20T10:00" }, PERAN_TTD],
    ["alamat pemberi persetujuan diubah", { penandaAlamat: "Jl. Lain 9" }, PERAN_TTD],
    ["tindakan diganti", { tindakan: { nama: "Laparotomi" } }, PERAN_TTD],
    ["dokter diganti", { dokterPelaksana: "dr. Sari", dokterPelaksanaId: "d2" }, PERAN_TTD],
    ["keputusan diganti", { keputusan: "menolak" }, PERAN_TTD],
    ["saksi diganti", { saksiPetugas: "Ns. Dewi" }, ["saksi"]],
  ])("%s", (_, perubahan, basi) => {
    expect(ttdBasi({ ...ditandatangani(), ...perubahan })).toEqual(basi);
  });

  it("isi informasi yang diubah membatalkan semua tanda tangan, dan berlaku lagi bila dikembalikan", () => {
    const isian = ditandatangani();
    const diubah = { ...isian, informasi: { ...isian.informasi, risiko: { isi: "Perdarahan", dipahami: true } } };
    expect(ttdBasi(diubah)).toEqual(PERAN_TTD);
    expect(ttdBasi({ ...diubah, informasi: isian.informasi })).toEqual([]);
  });

  it("tanda tangan yang dihapus tidak dihitung", () => {
    const isian = { ...ditandatangani(), keputusan: "menolak" as const };
    expect(ttdBasi({ ...isian, ttd: tanpaTtd(isian.ttd, "dokter") })).toEqual(["penanda", "saksi"]);
  });
});

describe("pasangIc", () => {
  const terbaru = isianAwal(bawaanIc("Ns. Rina", BUDI));

  it("dokter bawaan mengisi form yang belum berdokter, tanpa mengganti pilihan petugas", () => {
    const kosong = isianAwal(bawaanIc(""));
    expect(pasangIc({ dasar: kosong, isian: kosong }, terbaru)).toMatchObject({ dokterPelaksanaId: "d1", saksiPetugas: "Ns. Rina" });
    const dipilih = { ...kosong, dokterPelaksana: "dr. Sari", dokterPelaksanaId: "d2" };
    expect(pasangIc({ dasar: kosong, isian: dipilih }, terbaru)).toMatchObject({ dokterPelaksana: "dr. Sari", dokterPelaksanaId: "d2" });
  });
});
