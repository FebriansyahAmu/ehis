"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight, CalendarClock, CalendarPlus, ClipboardList, Receipt, ShieldCheck, TriangleAlert, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { TandaDraf } from "@/components/shared/draf/TandaDraf";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { PatientMaster } from "@/lib/data";
import { cn } from "@/lib/ui/utils";
import { Catatan } from "../../kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { CatatanKelengkapan } from "../CatatanKelengkapan";
import { kunjunganStatusView } from "../config";
import { ketDaftar } from "../batasDaftar";
import { DRAF_DAFTAR, JUDUL_BUANG_DAFTAR } from "../modals/daftar-kunjungan/isianDaftar";
import { PENJAMIN_TAMPIL, inisial, kunjunganAktif, nadaGender, nadaKunjungan, rupiah, type TabDasbor } from "./dasborShared";

const UNIT_BERSYARAT = ["Rawat Jalan", "Rawat Inap"] as const;

export interface RingkasanDasbor {
  jadwalMendatang: number;
  jadwalBerikut: string | null;
  tagihanSisa: number;
  tagihanBelumLunas: number;
}

function Nomor({ label, children, salin }: { label: string; children: ReactNode; salin?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-0.5 text-xs font-medium text-slate-900 tabular-nums">
        <span className="truncate">{children}</span>
        {salin && <CopyValueButton value={salin} label={label} />}
      </dd>
    </div>
  );
}

function Ubin({
  ikon: Ikon, label, nilai, ket, aktif, nada, onClick,
}: {
  ikon: LucideIcon;
  label: string;
  nilai: ReactNode;
  ket: string;
  aktif: boolean;
  nada?: "rose" | "emerald";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      className={cn(
        "group flex min-w-0 items-start gap-2.5 rounded-lg p-2.5 text-left ring-1 ring-inset transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
        aktif ? "bg-emerald-50/70 ring-emerald-300" : "bg-slate-50 ring-slate-200/70 hover:bg-slate-100",
      )}
    >
      <Ikon aria-hidden="true" className={cn("mt-0.5 size-3.5 shrink-0", aktif ? "text-emerald-700" : "text-slate-500")} />
      <span className="min-w-0">
        <span className="block text-[11px] text-muted-foreground">{label}</span>
        <span
          className={cn(
            "block truncate text-sm font-semibold tabular-nums",
            nada === "rose" ? "text-rose-700" : nada === "emerald" ? "text-emerald-800" : "text-slate-900",
          )}
        >
          {nilai}
        </span>
        <span className="block truncate text-[11px] text-muted-foreground">{ket}</span>
      </span>
    </button>
  );
}

function AksiDaftar({
  idKeterangan, keterangan, terkunci, menyiapkan, onDaftar, onBuangIsian,
}: {
  idKeterangan: string;
  keterangan: string;
  terkunci: boolean;
  menyiapkan: boolean;
  onDaftar: () => void;
  onBuangIsian?: () => void;
}) {
  const [tanyaBuang, setTanyaBuang] = useState(false);

  return (
    <div className="flex shrink-0 flex-col items-start gap-1 @2xl:items-end">
      <div className="flex flex-wrap items-center gap-1.5">
        {onBuangIsian && (
          <Button type="button" variant="ghost" size="xs" onClick={() => setTanyaBuang(true)} disabled={menyiapkan} className={SENTUH}>
            Buang isian
          </Button>
        )}
        <Button
          type="button"
          size="xs"
          onClick={onDaftar}
          disabled={terkunci || menyiapkan}
          aria-describedby={idKeterangan}
          className={SENTUH}
        >
          {menyiapkan ? <Spinner aria-label="Memuat data terbaru pasien" /> : <CalendarPlus aria-hidden="true" />}
          {onBuangIsian ? "Lanjutkan pendaftaran" : "Daftar kunjungan"}
          {onBuangIsian && <TandaDraf />}
        </Button>
      </div>
      <p id={idKeterangan} className="max-w-56 text-[11px] text-muted-foreground @2xl:text-right">
        {keterangan}
      </p>
      {tanyaBuang && onBuangIsian && (
        <KonfirmasiBuang
          judul={JUDUL_BUANG_DAFTAR}
          isian={[DRAF_DAFTAR.nama]}
          onBatal={() => setTanyaBuang(false)}
          onBuang={() => {
            setTanyaBuang(false);
            onBuangIsian();
          }}
        />
      )}
    </div>
  );
}

export function KartuIdentitas({
  patient, ringkas, tab, onTab, panelId, onDaftar, onBuangIsian, bolehDaftar, menyiapkan, onLengkapi,
}: {
  patient: PatientMaster;
  ringkas: RingkasanDasbor;
  tab: TabDasbor;
  onTab: (t: TabDasbor) => void;
  panelId: string;
  onDaftar: () => void;
  onBuangIsian?: () => void;
  bolehDaftar: string | null;
  menyiapkan: boolean;
  onLengkapi?: () => void;
}) {
  const aktif = kunjunganAktif(patient);
  const status = aktif ? kunjunganStatusView(aktif) : null;
  const pj = PENJAMIN_TAMPIL[patient.penjamin.tipe] ?? { label: patient.penjamin.tipe, tone: "slate" as const };
  const alergi = (patient.alergi ?? []).filter(Boolean);
  const gol = patient.golonganDarah && patient.golonganDarah !== "-" ? patient.golonganDarah : null;
  const jumlahAktif = patient.riwayatKunjungan.filter((k) => k.status === "Aktif").length;
  const terjadwal = patient.riwayatKunjungan.filter((k) => k.fase === "Terjadwal").at(-1);
  const terakhir = patient.riwayatKunjungan[0];

  return (
    <Card className={cn(KARTU, "gap-4 rounded-xl p-4 shadow-xs sm:p-5")}>
      <div className="flex flex-col gap-4 @2xl:flex-row @2xl:items-start">
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <span aria-hidden="true" className={cn("grid size-12 shrink-0 place-items-center rounded-xl text-base font-semibold", nadaGender(patient.gender))}>
            {inisial(patient.name)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="text-lg leading-tight font-semibold text-slate-900">{patient.name}</h1>
              {aktif && status && <BadgeNada tone={nadaKunjungan(aktif)} titik>{status.label}</BadgeNada>}
            </div>
            <p className="mt-0.5 text-xs text-slate-600">
              {patient.age} th · {patient.gender === "P" ? "Perempuan" : "Laki-laki"}
              {gol && ` · Gol. darah ${gol}`}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1">
              <BadgeNada tone={pj.tone}>{pj.label}</BadgeNada>
              {!patient.idSatusehat && <BadgeNada tone="slate">Belum terhubung SatuSehat</BadgeNada>}
            </div>
          </div>
        </div>

        <AksiDaftar
          idKeterangan={`${panelId}-kunci`}
          keterangan={bolehDaftar ?? ketDaftar(aktif)}
          terkunci={bolehDaftar !== null}
          menyiapkan={menyiapkan}
          onDaftar={onDaftar}
          onBuangIsian={onBuangIsian}
        />
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-slate-50 p-3 @lg:grid-cols-4">
        <Nomor label="No. RM" salin={patient.noRM}>{patient.noRM}</Nomor>
        <Nomor label="NIK">{patient.nik || "—"}</Nomor>
        <Nomor label="IHS SatuSehat" salin={patient.idSatusehat}>{patient.idSatusehat || "—"}</Nomor>
        <Nomor label="Terdaftar">{patient.terdaftar || "—"}</Nomor>
      </dl>

      {alergi.length > 0 && (
        <Catatan nada="rose" ikon={TriangleAlert} judul={`Alergi (${alergi.length})`} >
          <ul className="mt-1 flex flex-wrap gap-1">
            {alergi.map((a) => (
              <li key={a} className="rounded bg-white px-1.5 py-0.5 text-[11px] font-medium text-rose-900 ring-1 ring-rose-200 ring-inset">
                {a}
              </li>
            ))}
          </ul>
        </Catatan>
      )}

      <CatatanKelengkapan unit={UNIT_BERSYARAT} kelengkapan={patient.kelengkapan} onLengkapi={onLengkapi} />

      {aktif && (
        <Catatan
          nada="amber"
          judul={`Kunjungan aktif · ${aktif.unit}`}
          aksi={
            aktif.detailPath && (
              <Button asChild variant="outline" size="xs" className={cn(SENTUH, "shrink-0 bg-white")}>
                <Link href={aktif.detailPath}>
                  Buka kunjungan
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            )
          }
        >
          <span className="tabular-nums">{aktif.noKunjungan}</span> · {aktif.tanggal}
          {aktif.dokter && aktif.dokter !== "—" && ` · ${aktif.dokter}`}. Pendaftaran baru terkunci sampai kunjungan ini selesai
          atau dibatalkan.
        </Catatan>
      )}

      <div className="grid grid-cols-2 gap-2 @3xl:grid-cols-4">
        <Ubin
          ikon={ClipboardList}
          label="Kunjungan"
          nilai={patient.riwayatKunjungan.length}
          ket={
            jumlahAktif ? `${jumlahAktif} sedang dilayani`
              : terjadwal ? `booking ${terjadwal.tanggal}`
              : terakhir ? `terakhir ${terakhir.tanggal}` : "belum pernah"
          }
          aktif={tab === "riwayat"}
          nada={jumlahAktif ? "emerald" : undefined}
          onClick={() => onTab("riwayat")}
        />
        <Ubin
          ikon={CalendarClock}
          label="Jadwal kontrol"
          nilai={ringkas.jadwalMendatang}
          ket={ringkas.jadwalBerikut ? `berikut ${ringkas.jadwalBerikut}` : "tidak ada yang mendatang"}
          aktif={tab === "jadwal"}
          nada={ringkas.jadwalMendatang ? "emerald" : undefined}
          onClick={() => onTab("jadwal")}
        />
        <Ubin
          ikon={Receipt}
          label="Sisa tagihan"
          nilai={rupiah(ringkas.tagihanSisa)}
          ket={ringkas.tagihanBelumLunas ? `${ringkas.tagihanBelumLunas} belum lunas` : "semua lunas"}
          aktif={tab === "tagihan"}
          nada={ringkas.tagihanSisa > 0 ? "rose" : undefined}
          onClick={() => onTab("tagihan")}
        />
        <Ubin
          ikon={ShieldCheck}
          label="Jaminan"
          nilai={pj.label}
          ket={patient.penjamin.kelas ? `kelas ${patient.penjamin.kelas}` : patient.penjamin.nomor || "tanpa nomor"}
          aktif={tab === "jaminan"}
          onClick={() => onTab("jaminan")}
        />
      </div>
    </Card>
  );
}
