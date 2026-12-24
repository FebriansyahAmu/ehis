import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TABEL_BOLEH_BATAL, TABEL_CATATAN, TABEL_IKUT_ORDER } from "./tabelCatatan";

const FOLDER = "prisma/schema";
const MODEL = /^model \w+ \{\r?\n([\s\S]*?)^\}/gm;
const punya = (isi: string, bidang: string): boolean => new RegExp(`^\\s+${bidang}\\s`, "m").test(isi);

const tabelSkema = new Map(
  readdirSync(FOLDER)
    .filter((berkas) => berkas.endsWith(".prisma"))
    .flatMap((berkas) => [...readFileSync(join(FOLDER, berkas), "utf8").matchAll(MODEL)].map(([, isi]) => isi))
    .filter((isi) => isi.includes('@@schema("medicalrecord")') && punya(isi, "kunjunganId"))
    .map((isi) => [/@@map\("(\w+)"\)/.exec(isi)?.[1] ?? "", isi]),
);
const dihitung = Object.values(TABEL_CATATAN).flat();

describe("tabel rekam medis yang menahan pembatalan", () => {
  it("setiap tabel berkunjungan di skema sudah diputuskan: dihitung, ikut ordernya, atau boleh batal", () => {
    const diputuskan = [...dihitung.map(({ nama }) => nama), ...Object.keys(TABEL_IKUT_ORDER), ...TABEL_BOLEH_BATAL];
    expect(diputuskan.toSorted()).toEqual([...tabelSkema.keys()].toSorted());
  });

  it.each(dihitung)("$nama memakai kolom yang memang ada", ({ nama, bisaDihapus, bisaDibatalkan }) => {
    const isi = tabelSkema.get(nama) ?? "";
    expect(bisaDihapus).toBe(punya(isi, "deletedAt"));
    if (bisaDibatalkan) expect(punya(isi, "status")).toBe(true);
  });

  it("tabel yang ikut order menunjuk tabel order yang dihitung", () => {
    const induk = dihitung.filter(({ bisaDibatalkan }) => bisaDibatalkan).map(({ nama }) => nama);
    expect(induk).toEqual(expect.arrayContaining(Object.values(TABEL_IKUT_ORDER)));
  });
});
