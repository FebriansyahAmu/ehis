import { describe, expect, it } from "vitest";
import type { CPPTEntry } from "@/lib/data";
import { EMPTY_FORM, entryToForm } from "./cpptForm";
import { catatanBerubah, editBerubah, sebutIsian, selaraskanEdit, type IsianCppt } from "./drafCppt";

const ENTRI: CPPTEntry = {
  id: "c1", waktu: "08:00", profesi: "Perawat", penulis: "Ns. Rina", jenisCatatan: "SOAP", subjektif: "Nyeri", planning: "Observasi",
};
const KOSONG = { ...EMPTY_FORM, profesi: null };
const isi = (isian: Partial<ReturnType<typeof entryToForm>> = {}): IsianCppt => ({
  baru: KOSONG,
  edit: { entri: ENTRI, isian: { ...entryToForm(ENTRI), ...isian } },
});

describe("draf CPPT", () => {
  it("membuka catatan lama tanpa mengubahnya bukan isian", () => {
    expect(editBerubah(isi())).toBe(false);
    expect(sebutIsian(isi())).toEqual({ baru: [], edit: [] });
  });

  it("menyebut catatan baru dan perubahan catatan lama secara terpisah", () => {
    const keduanya = { ...isi({ planning: "Rujuk" }), baru: { ...KOSONG, asesmen: "Membaik" } };
    expect(sebutIsian(keduanya)).toEqual({ baru: ["Catatan CPPT baru"], edit: ["Perubahan catatan Ns. Rina, 08:00"] });
  });

  it("memasang perubahan di atas isi catatan terbaru", () => {
    const terbaru = { ...ENTRI, subjektif: "Nyeri berkurang" };
    const hasil = selaraskanEdit(isi({ planning: "Rujuk" }), [terbaru]);
    expect(hasil.edit?.entri).toBe(terbaru);
    expect(hasil.edit?.isian).toMatchObject({ subjektif: "Nyeri berkurang", planning: "Rujuk" });
    expect(catatanBerubah(isi().edit, hasil.edit)).toBe(true);
    expect(catatanBerubah(isi().edit, isi().edit)).toBe(false);
  });

  it("mempertahankan perubahan bila catatannya sudah dihapus", () => {
    const awal = isi({ planning: "Rujuk" });
    expect(selaraskanEdit(awal, [])).toBe(awal);
  });
});
