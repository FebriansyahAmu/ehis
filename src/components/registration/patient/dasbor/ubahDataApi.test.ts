import { describe, expect, it } from "vitest";
import { INITIAL_FORM } from "../../pasien-baru/pasienBaruTypes";
import { medanBerubah, pasangPerubahan } from "./ubahDataApi";

const AWAL = { ...INITIAL_FORM, namaLengkap: "SITI", noHp: "0811", pekerjaan: "Guru", provinsi: "Jawa Barat", kota: "Bandung", kecamatan: "Coblong" };

describe("pasangPerubahan", () => {
  it("memasang isian yang diubah di atas data terbaru tanpa menimpa ubahan petugas lain", () => {
    const form = { ...AWAL, noHp: "0822" };
    const terbaru = { ...AWAL, pekerjaan: "Dosen" };
    const hasil = pasangPerubahan({ awal: AWAL, form }, terbaru);
    expect(hasil).toMatchObject({ noHp: "0822", pekerjaan: "Dosen" });
    expect(medanBerubah(terbaru, hasil)).toEqual(["noHp"]);
  });

  it("memasang wilayah sebagai satu kesatuan", () => {
    const form = { ...AWAL, kota: "Bogor", kodeWilayah: "32.01" };
    const terbaru = { ...AWAL, provinsi: "Banten", kota: "Serang", kecamatan: "Cipocok" };
    expect(pasangPerubahan({ awal: AWAL, form }, terbaru)).toMatchObject({
      provinsi: "Jawa Barat", kota: "Bogor", kecamatan: "Coblong", kodeWilayah: "32.01",
    });
  });

  it("mengembalikan data terbaru bila tidak ada yang diubah", () => {
    const terbaru = { ...AWAL, noHp: "0833" };
    expect(pasangPerubahan({ awal: AWAL, form: AWAL }, terbaru)).toEqual(terbaru);
  });
});
