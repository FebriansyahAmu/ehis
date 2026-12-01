"use client";

// Kecelakaan Kerja (JKK · BPJS Ketenagakerjaan) — PP 82/2019 · Permenaker 5/2021 jo 1/2025.
// Penjamin utama = BPJS TK lewat e-PLKK (BPJS TK tidak menerbitkan SEP); SEP KK-PAK hanya jejak
// PENETAPAN penjamin (PMK 141/2018, bukan CoB) bila pasien juga peserta JKN. Kejadian saat dinas /
// berangkat-pulang kerja yang berupa kecelakaan lalu lintas → KLL_KK (Jasa Raharja + BPJS TK).
// Lihat docs/KECELAKAAN-KERJA-JKK.md.

import { useEffect, useState } from "react";
import { Building2, Car, FileClock, HardHat, Hospital, Route, ShieldCheck, Signpost, Timer, TriangleAlert } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MEDAN_INPUT, PilihanRadio } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";
import { Bagian, Catatan, DaftarKendaraan, PilihanStatus, type Nada } from "./kecelakaanShared";
import {
  JENIS_PEKERJAAN, LINGKUP_KERJA_OPTS, MAKS, MEKANISME_KK, PENJAMIN_LABEL, STATUS_LAPORAN_KK, STATUS_PENJAMINAN_KK,
  deriveLaka, type KecelakaanDraft, type LingkupKerja, type SetDraft,
} from "./kecelakaanTypes";
import { batasLaporKk, sekarang, type NadaBatas } from "./kecelakaanWaktu";

const NADA_BATAS: Record<NadaBatas, Nada> = { kosong: "slate", aman: "emerald", segera: "amber", lewat: "rose" };

/** Jam dinding sekarang, diperbarui tiap menit (hitung mundur batas lapor). */
function useJamBerjalan() {
  const [kini, setKini] = useState(sekarang);
  useEffect(() => {
    const t = setInterval(() => setKini(sekarang()), 60_000);
    return () => clearInterval(t);
  }, []);
  return kini;
}

function Teks({
  id, label, value, onChange, placeholder, maxLength, angka = false, className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  maxLength: number;
  angka?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <label htmlFor={id} className="text-[11px] font-medium text-slate-600">{label}</label>
      <Input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        autoComplete="off"
        spellCheck={angka ? false : undefined}
        inputMode={angka ? "numeric" : undefined}
        className={cn(MEDAN_INPUT, angka && "tabular-nums")}
      />
    </div>
  );
}

export function KKPanel({ idDasar: id, draft, setDraft }: { idDasar: string; draft: KecelakaanDraft; setDraft: SetDraft }) {
  const kini = useJamBerjalan();
  const set = <K extends keyof KecelakaanDraft>(k: K, v: KecelakaanDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const perjalanan = draft.lingkupKerja === "pp" || draft.lingkupKerja === "dinas";
  const laka = deriveLaka("kerja", draft.lingkupKerja, draft.kendaraan.length);
  const kllKk = laka.lakaLantas === "KLL_KK";
  const batas = batasLaporKk(draft.tanggal, draft.waktu, kini);
  const laporSelesai = draft.statusLaporanKk === "terkirim";

  return (
    <div className="flex flex-col gap-4">
      <Catatan nada="emerald" ikon={HardHat} judul="Penjamin utama: BPJS Ketenagakerjaan (JKK)">
        Biaya medis di PLKK sesuai kebutuhan medis tanpa batas nominal; hak klaim daluwarsa 5 tahun (PP 82/2019).
        BPJS TK tidak menerbitkan SEP — SEP hanya jejak penetapan penjamin bila pasien juga peserta JKN.
      </Catatan>

      <Bagian id={`${id}-prsh`} ikon={Building2} judul="Perusahaan & peserta" nada="emerald">
        <Teks
          id={`${id}-prsh-nama`}
          label="Nama perusahaan pemberi kerja"
          value={draft.namaPerusahaan}
          onChange={(v) => set("namaPerusahaan", v)}
          placeholder="PT / CV / UD / perorangan"
          maxLength={MAKS.namaPerusahaan}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Teks
            id={`${id}-npp`}
            label="NPP (No. pendaftaran perusahaan)"
            value={draft.npp}
            onChange={(v) => set("npp", v)}
            placeholder="mis. 12345678"
            maxLength={MAKS.npp}
            angka
          />
          <Teks
            id={`${id}-kpj`}
            label="No. KPJ (kartu peserta BPJS TK)"
            value={draft.noKpj}
            onChange={(v) => set("noKpj", v)}
            placeholder="mis. 21012345678"
            maxLength={MAKS.noKpj}
            angka
          />
        </div>
        <PilihanRadio
          id={`${id}-pekerjaan`}
          label="Jenis pekerjaan"
          opsi={JENIS_PEKERJAAN}
          value={draft.jenisPekerjaan}
          onChange={(v) => set("jenisPekerjaan", v)}
          bolehKosong
        />
        <Teks
          id={`${id}-area`}
          label="Unit / area kerja"
          value={draft.lokasiKerja}
          onChange={(v) => set("lokasiKerja", v)}
          placeholder="Divisi, area produksi, atau lokasi proyek"
          maxLength={MAKS.lokasiKerja}
        />
      </Bagian>

      <Bagian id={`${id}-lingkup`} ikon={Signpost} judul="Lingkup kejadian" nada="emerald">
        <PilihanRadio
          id={`${id}-lingkup-pilih`}
          label="Di mana kecelakaan terjadi"
          opsi={LINGKUP_KERJA_OPTS}
          value={draft.lingkupKerja}
          onChange={(v) => set("lingkupKerja", v as LingkupKerja)}
          varian="ikon"
          bolehKosong
        />
        <div className={cn("flex items-center gap-2 rounded-lg px-3 py-2 ring-1 ring-inset", kllKk ? "bg-amber-50 ring-amber-200" : "bg-emerald-50 ring-emerald-200")}>
          <ShieldCheck aria-hidden="true" className={cn("size-4 shrink-0", kllKk ? "text-amber-700" : "text-emerald-700")} />
          <div className="min-w-0 flex-1">
            <p className={cn("text-xs font-semibold", kllKk ? "text-amber-900" : "text-emerald-900")}>
              {PENJAMIN_LABEL[laka.penjamin ?? "2"]}
            </p>
            <p className="text-[11px] text-slate-600">
              {kllKk ? "Jasa Raharja menanggung lebih dulu (≤ Rp20 jt), sisanya BPJS TK." : "Ditentukan otomatis dari lingkup & kendaraan."}
            </p>
          </div>
        </div>
      </Bagian>

      {perjalanan && (
        <Bagian
          id={`${id}-kend`}
          ikon={Car}
          judul="Kendaraan terlibat"
          nada="amber"
          ket="Isi bila kejadian di perjalanan berupa kecelakaan lalu lintas."
        >
          <DaftarKendaraan
            items={draft.kendaraan}
            onChange={(k) => set("kendaraan", k)}
            kosongJudul="Tanpa kendaraan — bukan kecelakaan lalu lintas"
            kosongKet="Tambahkan kendaraan bila ada → kasus menjadi KLL + kecelakaan kerja (Jasa Raharja ikut menanggung)."
          />
        </Bagian>
      )}

      <Bagian id={`${id}-mek`} ikon={Route} judul="Mekanisme kecelakaan kerja" nada="emerald">
        <PilihanRadio
          id={`${id}-mekanisme`}
          label="Penyebab cedera"
          opsi={MEKANISME_KK}
          value={draft.mekanismeTrauma}
          onChange={(v) => set("mekanismeTrauma", v)}
          bolehKosong
        />
      </Bagian>

      <Bagian id={`${id}-plkk`} ikon={Hospital} judul="Fasilitas PLKK" nada="emerald">
        <PilihanRadio
          id={`${id}-plkk-pilih`}
          label="Status rumah sakit untuk kasus ini"
          opsi={[
            { value: "ya", label: "PLKK", ket: "ditagih langsung ke BPJS TK" },
            { value: "tidak", label: "Bukan PLKK", ket: "bayar dulu, lalu klaim ganti" },
          ]}
          value={draft.isPlkk ? "ya" : "tidak"}
          onChange={(v) => set("isPlkk", v === "ya")}
          varian="ikon"
          nada={draft.isPlkk ? "emerald" : "amber"}
        />
        {!draft.isPlkk && (
          <Catatan nada="amber">Simpan kuitansi dan dokumen medis — pasien/pemberi kerja mengajukan penggantian ke BPJS TK.</Catatan>
        )}
      </Bagian>

      <Bagian id={`${id}-kk1`} ikon={FileClock} judul="Laporan tahap I (Form KK1)" nada="emerald">
        <PilihanStatus
          id={`${id}-statuskk1`}
          label="Status pelaporan ke BPJS TK & Disnaker"
          opsi={STATUS_LAPORAN_KK}
          value={draft.statusLaporanKk}
          onChange={(v) => set("statusLaporanKk", v)}
        />
        {laporSelesai ? (
          <Catatan nada="emerald" ikon={Timer}>Laporan tahap I sudah terkirim. Tahap II (KK2/KK3) menyusul setelah pasien sembuh.</Catatan>
        ) : (
          <Catatan nada={NADA_BATAS[batas.nada]} ikon={batas.nada === "lewat" ? TriangleAlert : Timer} judul={batas.judul}>
            {batas.ket} Pemberi kerja wajib melapor ke BPJS TK & Disnaker maks 2×24 jam sejak kejadian.
          </Catatan>
        )}
      </Bagian>

      <Bagian id={`${id}-penetapan`} ikon={ShieldCheck} judul="Penetapan penjaminan JKK (e-PLKK)" nada="emerald">
        <PilihanStatus
          id={`${id}-statuspenetapan`}
          label="Hasil penetapan BPJS TK"
          opsi={STATUS_PENJAMINAN_KK}
          value={draft.statusPenjaminanKk}
          onChange={(v) => set("statusPenjaminanKk", v)}
        />
        {draft.statusPenjaminanKk === "dijamin" && (
          <Teks
            id={`${id}-nojaminan`}
            label="No. jaminan / kasus e-PLKK"
            value={draft.noJaminanKk}
            onChange={(v) => set("noJaminanKk", v)}
            placeholder="Nomor dari e-PLKK"
            maxLength={MAKS.noJaminanKk}
            angka
            className="sm:max-w-xs"
          />
        )}
        {draft.statusPenjaminanKk === "ditolak" ? (
          <Catatan nada="rose" ikon={TriangleAlert}>
            Ditetapkan bukan kecelakaan kerja → penjamin beralih ke JKN. Pastikan SEP BPJS Kesehatan aktif.
          </Catatan>
        ) : (
          <p className="text-[11px] text-muted-foreground">
            Penetapan dilakukan BPJS TK lewat e-PLKK; rumah sakit melapor & merawat.
          </p>
        )}
      </Bagian>
    </div>
  );
}
