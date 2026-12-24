import { describe, expect, it } from "vitest";
import { statusRJ } from "./statusAntreanRJ";

describe("status kunjungan di worklist poli", () => {
  it("pasien yang belum sampai di poli tidak bisa dipanggil", () => {
    expect(statusRJ({ status: "Registered", statusAntrean: "Booked" })).toBe("Belum_Hadir");
    expect(statusRJ({ status: "Registered", statusAntrean: "MenungguAdmisi" })).toBe("Belum_Hadir");
    expect(statusRJ({ status: "Registered", statusAntrean: "MenungguPoli" })).toBe("Order_Masuk");
  });

  it("kunjungan tanpa antrean tetap bisa dipanggil", () => {
    expect(statusRJ({ status: "Registered", statusAntrean: null })).toBe("Order_Masuk");
    expect(statusRJ({ status: "Registered" })).toBe("Order_Masuk");
  });

  it("sesudah dipanggil, status mengikuti kunjungan", () => {
    expect(statusRJ({ status: "Queued", callState: "Dipanggil" })).toBe("Dipanggil");
    expect(statusRJ({ status: "Queued", callState: "Menunggu" })).toBe("Order_Masuk");
    expect(statusRJ({ status: "InService", statusAntrean: "DilayaniPoli" })).toBe("Dilayani");
    expect(statusRJ({ status: "Cancelled", statusAntrean: "Booked" })).toBe("Dikembalikan_Admisi");
    expect(statusRJ({ status: "Completed" })).toBe("Selesai");
  });
});
