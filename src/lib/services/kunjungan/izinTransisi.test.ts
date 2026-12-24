import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/actor";
import type { KunjunganActionName } from "@/lib/schemas/kunjungan";
import { pastikanBolehTransisi } from "./izinTransisi";

const pengguna = (izin: string[], isSuperuser = false) =>
  ({ isSuperuser, permissions: new Set(izin) }) as unknown as Actor;
const LOKET = pengguna(["registration.kunjungan:update"]);
const KLINIS = pengguna(["clinical.rekammedis:update"]);

const boleh = (actor: Actor, aksi: KunjunganActionName, status: string) => {
  try {
    pastikanBolehTransisi(actor, aksi, status);
    return true;
  } catch {
    return false;
  }
};

describe("pastikanBolehTransisi", () => {
  it.each<[KunjunganActionName, string, boolean]>([
    ["receive", "Queued", true],
    ["complete", "InService", true],
    ["reopen", "Completed", true],
    ["cancel", "Registered", true],
    ["cancel", "Queued", false],
    ["cancel", "InService", false],
    ["call", "Registered", false],
  ])("klinis: %s dari %s → %s", (aksi, status, hasil) => {
    expect(boleh(KLINIS, aksi, status)).toBe(hasil);
  });

  it("loket boleh semua aksi, akun tanpa izin tidak satu pun", () => {
    const semua = ["receive", "complete", "reopen", "cancel", "call", "recall", "checkIn"] as const;
    expect(semua.every((aksi) => boleh(LOKET, aksi, "Queued"))).toBe(true);
    expect(semua.some((aksi) => boleh(pengguna([]), aksi, "Registered"))).toBe(false);
  });

  it("superuser dan izin penuh tidak dibatasi", () => {
    expect(boleh(pengguna([], true), "cancel", "InService")).toBe(true);
    expect(boleh(pengguna(["*"]), "cancel", "InService")).toBe(true);
  });
});
