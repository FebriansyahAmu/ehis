import { describe, expect, it } from "vitest";
import { jadwalUji, slotUji } from "./contohUji";
import {
  bentrokPoliLain, bentrokSendiri, dayaTampung, gantiSesi, isianDari, periksaSesi, rapikanJam, sesiKosong, slotDari,
  terapkanIsian,
} from "./isianSesi";
import { cariJadwal } from "./pekan";

const ISIAN = { ...sesiKosong([1, 3]), jamMulai: "8", jamSelesai: "12.30", kuotaJkn: "20", kuotaNonJkn: "" };

describe("isian sesi", () => {
  it("jam boleh diketik singkat", () => {
    expect(["8", "08", "8.30", "08:30", "830", "0830", "17"].map(rapikanJam)).toEqual([
      "08:00", "08:00", "08:30", "08:30", "08:30", "08:30", "17:00",
    ]);
    expect(["", "25", "8:7", "2460", "jam 8"].map(rapikanJam)).toEqual([null, null, null, null, null]);
  });

  it("isian lengkap menghasilkan satu sesi per hari; kuota kosong = 0", () => {
    expect(periksaSesi(ISIAN)).toEqual({});
    expect(slotDari(ISIAN)).toEqual([
      { hari: 1, jamMulai: "08:00", jamSelesai: "12:30", kuotaJkn: 20, kuotaNonJkn: 0, menitPerPasien: 10 },
      { hari: 3, jamMulai: "08:00", jamSelesai: "12:30", kuotaJkn: 20, kuotaNonJkn: 0, menitPerPasien: 10 },
    ]);
  });

  it("menyebut isian yang salah", () => {
    expect(periksaSesi(sesiKosong())).toEqual({
      hari: "Pilih minimal satu hari",
      jamMulai: "Tulis jam seperti 08:00",
      jamSelesai: "Tulis jam seperti 12:00",
    });
    expect(periksaSesi({ ...ISIAN, jamSelesai: "08:00", kuotaJkn: "501", menitPerPasien: "" })).toEqual({
      jamSelesai: "Harus sesudah jam mulai",
      kuotaJkn: "Paling banyak 500",
      menitPerPasien: "Isi 1 sampai 240 menit",
    });
  });

  it("sesi yang diubah menggantikan yang lama dan boleh pindah hari", () => {
    const lama = [slotUji(1, "08:00", "12:00"), slotUji(1, "13:00", "15:00")];
    const pindah = slotDari({ ...isianDari(lama[0]), hari: [2] }, lama[0].id);
    expect(gantiSesi(lama, pindah, lama[0].id)).toEqual([lama[1], { ...lama[0], hari: 2 }]);
  });

  it("isian yang tidak disentuh mengikuti isi terbaru dari pengguna lain", () => {
    const dibuka = slotUji(1, "08:00", "12:00");
    const isian = { ...isianDari(dibuka), jamSelesai: "13:00" };
    const terkini = [{ ...dibuka, kuotaJkn: 35 }, slotUji(2, "08:00", "12:00")];
    expect(terapkanIsian(terkini, isian, dibuka)).toEqual([
      terkini[1],
      { ...dibuka, jamSelesai: "13:00", kuotaJkn: 35 },
    ]);
    expect(terapkanIsian(terkini, ISIAN)).toEqual([...terkini, ...slotDari(ISIAN)]);
  });

  it("jam bertumpuk dalam satu jadwal disebutkan", () => {
    const slots = gantiSesi([slotUji(1, "12:00", "14:00")], slotDari(ISIAN));
    expect(bentrokSendiri(slots)).toBe("Senin 08:00–12:30 bertumpuk dengan 12:00–14:00.");
    expect(bentrokSendiri(slotDari(ISIAN))).toBeNull();
  });

  it("memperingatkan dokter yang sama di poli lain, kecuali jadwalnya tidak aktif", () => {
    const lain = jadwalUji("d-1", "JAN", [slotUji(3, "10:00", "11:00")]);
    const cari = (semua: ReturnType<typeof jadwalUji>[], jadwalId?: string) =>
      bentrokPoliLain(semua, { dokterId: "d-1", jadwalId }, slotDari(ISIAN));
    expect(cari([lain])).toBe("Dokter ini juga praktik di JAN, Rabu 10:00–11:00.");
    expect(cari([lain], lain.id)).toBeNull();
    expect(cari([{ ...lain, status: "Cuti" }])).toBeNull();
    expect(cari([jadwalUji("d-2", "JAN", lain.slots)])).toBeNull();
  });

  it("daya tampung dihitung dari lama sesi", () => {
    expect(dayaTampung(ISIAN)).toEqual({ pasien: 27, kuota: 20 });
    expect(dayaTampung({ ...ISIAN, jamSelesai: "" })).toBeNull();
  });
});

describe("cari jadwal", () => {
  const JADWAL = [
    jadwalUji("dr. B", "MAT", [slotUji(3, "08:00", "12:00")]),
    jadwalUji("dr. C", "INT", []),
    jadwalUji("dr. A", "INT", [slotUji(3, "08:00", "12:00")], { status: "Cuti" }),
  ];
  const cari = (saring: Parameters<typeof cariJadwal>[1]["saring"], teks = "") =>
    cariJadwal(JADWAL, { cari: teks, saring, hari: 3 }).map((j) => j.dokter.nama);

  it("urut poli lalu dokter, dan mencari nama dokter atau poli", () => {
    expect(cari("semua")).toEqual(["dr. A", "dr. C", "dr. B"]);
    expect(cari("semua", " mat ")).toEqual(["dr. B"]);
  });

  it("menyaring praktik hari ini, belum ada jam, dan tidak praktik", () => {
    expect(cari("hariIni")).toEqual(["dr. B"]);
    expect(cari("kosong")).toEqual(["dr. C"]);
    expect(cari("libur")).toEqual(["dr. A"]);
  });
});
