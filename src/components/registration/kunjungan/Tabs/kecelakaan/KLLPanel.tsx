"use client";

// Kecelakaan Lalu Lintas (KLL) — penjamin utama PT Jasa Raharja (UU 34/1964 · PP 18/1965;
// plafon PMK 15/2017: perawatan ≤ Rp20 jt, meninggal/cacat tetap ≤ Rp50 jt). Klaim berjalan
// paralel dengan perawatan; laporan polisi bukan syarat mulai (kronologi = pengganti sementara).

import { Car, Handshake, Landmark, Route, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MEDAN_INPUT, PilihanRadio } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Bagian, Catatan, DaftarKendaraan, LangkahStatus, PilihanStatus } from "./kecelakaanShared";
import {
  MAKS, MEKANISME_KLL, PENJAMIN_LANJUTAN_OPTS, STATUS_JR, STATUS_LP,
  type KecelakaanDraft, type SetDraft,
} from "./kecelakaanTypes";

export function KLLPanel({ idDasar: id, draft, setDraft }: { idDasar: string; draft: KecelakaanDraft; setDraft: SetDraft }) {
  const set = <K extends keyof KecelakaanDraft>(k: K, v: KecelakaanDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  return (
    <div className="flex flex-col gap-4">
      <Catatan nada="amber" ikon={ShieldCheck} judul="Penjamin utama: PT Jasa Raharja">
        Biaya perawatan dijamin hingga <span className="font-semibold tabular-nums">Rp20 juta</span>; santunan
        meninggal/cacat tetap hingga <span className="font-semibold tabular-nums">Rp50 juta</span>. Klaim berjalan
        bersamaan dengan perawatan — laporan polisi bukan syarat untuk memulai.
      </Catatan>

      <Bagian id={`${id}-lp`} ikon={Landmark} judul="Laporan polisi">
        <PilihanStatus
          id={`${id}-statuslp`}
          label="Status laporan polisi (LP)"
          opsi={STATUS_LP}
          value={draft.statusLP}
          onChange={(v) => set("statusLP", v)}
        />
        {draft.statusLP === "ada" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor={`${id}-nolp`} className="text-[11px] font-medium text-slate-600">Nomor LP</label>
              <Input
                id={`${id}-nolp`}
                value={draft.noLapPol}
                onChange={(e) => set("noLapPol", e.target.value)}
                placeholder="LP/123/XII/2026/Polres"
                maxLength={MAKS.noLapPol}
                autoComplete="off"
                spellCheck={false}
                className={MEDAN_INPUT}
              />
            </div>
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor={`${id}-satuan`} className="text-[11px] font-medium text-slate-600">Satuan kepolisian</label>
              <Input
                id={`${id}-satuan`}
                value={draft.satuanPolisi}
                onChange={(e) => set("satuanPolisi", e.target.value)}
                placeholder="Polres / Polsek …"
                maxLength={MAKS.satuanPolisi}
                autoComplete="off"
                className={MEDAN_INPUT}
              />
            </div>
          </div>
        ) : (
          <Catatan nada="sky">
            LP belum ada — isi <span className="font-semibold">kronologi</span> di bagian waktu & tempat kejadian sebagai
            pengganti sementara. Nomor LP bisa disusulkan dan disinkronkan ke SEP nanti.
          </Catatan>
        )}
      </Bagian>

      <Bagian id={`${id}-mek`} ikon={Route} judul="Mekanisme cedera">
        <PilihanRadio
          id={`${id}-mekanisme`}
          label="Bagaimana pasien cedera"
          opsi={MEKANISME_KLL}
          value={draft.mekanismeTrauma}
          onChange={(v) => set("mekanismeTrauma", v)}
          bolehKosong
        />
      </Bagian>

      <Bagian
        id={`${id}-kend`}
        ikon={Car}
        judul="Kendaraan terlibat"
        ket={draft.kendaraan.length ? `${draft.kendaraan.length} kendaraan` : "Termasuk kendaraan pasien sendiri."}
      >
        <DaftarKendaraan
          items={draft.kendaraan}
          onChange={(k) => set("kendaraan", k)}
          kosongJudul="Belum ada kendaraan"
          kosongKet="Tambahkan kendaraan yang terlibat — dipakai di surat keterangan Jasa Raharja."
        />
      </Bagian>

      <Bagian id={`${id}-jr`} ikon={Handshake} judul="Penjamin lanjutan & koordinasi Jasa Raharja" nada="amber">
        <PilihanRadio
          id={`${id}-lanjutan`}
          label="Penjamin sesudah plafon Jasa Raharja habis"
          opsi={PENJAMIN_LANJUTAN_OPTS}
          value={draft.penjaminLanjutan || "-"}
          onChange={(v) => set("penjaminLanjutan", v === "-" ? "" : v)}
        />
        <LangkahStatus
          id={`${id}-koordinasi`}
          label="Koordinasi dengan Jasa Raharja"
          opsi={STATUS_JR}
          value={draft.statusKoordinasiJR}
          onChange={(v) => set("statusKoordinasiJR", v)}
        />
      </Bagian>
    </div>
  );
}
