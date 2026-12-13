"use client";

// Butir kesiapan pulang yang DIBACA dari rekam medis (bukan dicentang ulang) — single source:
// rekonsiliasi obat fase pulang (PKPO 4) · resep obat pulang · jadwal kontrol · resume medik
// (AKP 5.1, TTE DPJP) · tagihan · asal masuk (jalur darurat → LACE "A"). Tiap sumber dimuat
// terpisah (allSettled): satu gagal / tanpa izin → butir itu "tidak dapat dicek", lainnya tetap.

import { useEffect, useState } from "react";
import { getRekonsiliasi } from "@/lib/api/rekonsiliasi/rekonsiliasi";
import { listResep } from "@/lib/api/resep/resep";
import { listJadwalKontrol } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import { getAsalMasuk, getResumeMedik } from "@/lib/api/resumeMedik/resumeMedik";
import { getBillingRingkas } from "@/lib/api/billing/invoice";
import { useRecordVersion } from "@/lib/realtime/recordBus";
import { fmtKunciHari } from "./dpUi";

/** ok: true = terpenuhi · false = belum · null = tidak dapat dicek. */
export interface CekRme { ok: boolean | null; ket: string }

export interface RmeOtomatis {
  muat: boolean;
  rekon: CekRme;
  obatPulang: CekRme;
  kontrol: CekRme;
  resume: CekRme;
  tagihan: CekRme;
  /** Masuk lewat IGD (null = tidak terdeteksi). */
  asalIgd: boolean | null;
}

const TAK_DICEK: CekRme = { ok: null, ket: "Tidak dapat dicek" };
const AWAL: RmeOtomatis = { muat: true, rekon: TAK_DICEK, obatPulang: TAK_DICEK, kontrol: TAK_DICEK, resume: TAK_DICEK, tagihan: TAK_DICEK, asalIgd: null };
const DEMO: RmeOtomatis = {
  muat: false,
  rekon: { ok: true, ket: "Mode demo" },
  obatPulang: { ok: true, ket: "Mode demo" },
  kontrol: { ok: false, ket: "Mode demo — belum ada jadwal" },
  resume: { ok: false, ket: "Mode demo — belum TTE" },
  tagihan: { ok: null, ket: "Mode demo" },
  asalIgd: true,
};

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

export function useRmeOtomatis(kunjunganId: string, isPersisted: boolean): RmeOtomatis {
  const [hasil, setHasil] = useState<RmeOtomatis>(isPersisted ? AWAL : DEMO);
  const versiOrder = useRecordVersion(kunjunganId, "order");

  useEffect(() => {
    if (!isPersisted) return;
    const ac = new AbortController();
    const s = ac.signal;
    Promise.allSettled([
      getRekonsiliasi(kunjunganId, s),
      listResep(kunjunganId, s),
      listJadwalKontrol(kunjunganId, s),
      getResumeMedik(kunjunganId, s),
      getBillingRingkas(kunjunganId, s),
      getAsalMasuk(kunjunganId, s),
    ]).then(([rekon, resep, kontrol, resume, tagihan, asal]) => {
      if (s.aborted) return;
      const out: RmeOtomatis = { ...AWAL, muat: false };

      if (rekon.status === "fulfilled") {
        const pulang = rekon.value.find((r) => r.fase === "discharge");
        out.rekon = pulang
          ? { ok: pulang.selesai, ket: pulang.selesai ? `Selesai oleh ${pulang.petugas}` : "Dimulai, belum selesai" }
          : { ok: false, ket: "Belum ada rekonsiliasi fase pulang" };
      }
      if (resep.status === "fulfilled") {
        const pulang = resep.value.filter((r) => r.isObatPulang && r.status !== "Dibatalkan");
        const item = pulang.reduce((n, r) => n + r.items.length, 0);
        out.obatPulang = pulang.length
          ? { ok: true, ket: `${pulang.length} resep · ${item} obat dikirim ke farmasi` }
          : { ok: false, ket: "Belum ada resep obat pulang" };
      }
      if (kontrol.status === "fulfilled") {
        const k = kontrol.value[0];
        out.kontrol = k
          ? { ok: true, ket: `${fmtKunciHari(k.tanggal)} · ${k.poliNama}${kontrol.value.length > 1 ? ` (+${kontrol.value.length - 1})` : ""}` }
          : { ok: false, ket: "Belum ada jadwal kontrol" };
      }
      if (resume.status === "fulfilled") {
        const r = resume.value;
        out.resume = !r
          ? { ok: false, ket: "Resume medik belum dibuat" }
          : r.tteSignedAt
            ? { ok: true, ket: `Ditandatangani ${r.tteSignedBy ?? "DPJP"}` }
            : { ok: false, ket: "Sudah dibuat, belum ditandatangani DPJP" };
      }
      if (tagihan.status === "fulfilled") {
        const b = tagihan.value;
        const umum = b.penjaminTipe === "Umum";
        out.tagihan = b.subtotal <= 0
          ? { ok: null, ket: "Belum ada tagihan" }
          : umum
            ? b.sisa > 0 ? { ok: false, ket: `Sisa ${rupiah.format(b.sisa)}` } : { ok: true, ket: "Lunas" }
            : { ok: true, ket: `Ditanggung ${b.penjaminTipe.replace(/_/g, " ")} — proses klaim` };
      }
      if (asal.status === "fulfilled" && asal.value.terdeteksi) out.asalIgd = asal.value.asalMasuk === "IGD";

      setHasil(out);
    });
    return () => ac.abort();
  }, [kunjunganId, isPersisted, versiOrder]);

  return hasil;
}
