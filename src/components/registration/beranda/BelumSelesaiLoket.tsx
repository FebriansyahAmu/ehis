import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, XCircle } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { usePembatalan } from "@/components/shared/kunjungan/usePembatalan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { nomorSepTerbit, pilahTindakLanjut, type BelumSelesai } from "@/lib/kunjungan/belumSelesai";
import { bolehTransisi } from "@/lib/kunjungan/izinTransisi";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";

const TAMPIL_AWAL = 5;

interface Props {
  data: BelumSelesai;
  onBerubah: () => void;
}

export function BelumSelesaiLoket({ data: { daftar, lebih }, onBerubah }: Props) {
  const id = useId();
  const can = useCan();
  const { batalkan, dialog } = usePembatalan(daftar, onBerubah);
  const tindakLanjut = pilahTindakLanjut(daftar);

  return (
    <section
      aria-labelledby={`${id}-judul`}
      data-accent="teal"
      className="flex flex-col gap-3 rounded-xl bg-amber-50 p-3.5 text-foreground"
    >
      <div className="flex items-start gap-2.5">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
          <CalendarClock className="size-4" />
        </span>
        <div className="min-w-0">
          <h2 id={`${id}-judul`} className="text-[13px] font-semibold tabular-nums">
            {daftar.length}
            {lebih && "+"} kunjungan hari sebelumnya belum ditutup
          </h2>
          <p className="text-xs/relaxed text-slate-700">
            Selama belum ditutup, pasiennya tidak bisa check-in atau didaftarkan untuk hari ini.
            {lebih && ` Yang tampil ${daftar.length} terlama.`}
          </p>
        </div>
      </div>

      <Kelompok
        judul="Menunggu dokter menekan Selesaikan"
        ket="Pasien sudah dilayani. Ingatkan dokter polinya untuk menutup rekam medisnya."
        daftar={tindakLanjut.selesaikan}
      />
      <Kelompok
        judul="Tidak pernah dilayani"
        ket="Batalkan bila pasien memang tidak datang atau pulang sebelum dilayani."
        daftar={tindakLanjut.batalkan}
        aksi={(k) =>
          bolehTransisi(can, "cancel", k.status) && (
            <Button
              variant="ghost"
              size="xs"
              className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}
              onClick={() => batalkan(k.id)}
            >
              <XCircle aria-hidden="true" />
              Batalkan<span className="sr-only"> kunjungan {k.pasien.nama}</span>
            </Button>
          )
        }
      />
      {dialog}
    </section>
  );
}

interface KelompokProps {
  judul: string;
  ket: string;
  daftar: KunjunganListItemDTO[];
  aksi?: (kunjungan: KunjunganListItemDTO) => ReactNode;
}

function Kelompok({ judul, ket, daftar, aksi }: KelompokProps) {
  const [semua, setSemua] = useState(false);
  if (daftar.length === 0) return null;
  const tampil = semua ? daftar : daftar.slice(0, TAMPIL_AWAL);
  const sisa = daftar.length - tampil.length;

  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold tabular-nums">
        {judul} <span className="font-normal text-slate-600">({daftar.length})</span>
      </h3>
      <p className="text-[11px] text-slate-600">{ket}</p>
      <ul className="flex flex-col divide-y divide-slate-100 rounded-lg bg-white">
        {tampil.map((k) => (
          <li key={k.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2">
            <Identitas kunjungan={k} />
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="xs" className={SENTUH}>
                <Link href={`/ehis-registration/pasien/${encodeURIComponent(k.pasien.noRm)}/kunjungan/${k.id}`}>
                  Buka kunjungan<span className="sr-only"> {k.pasien.nama}</span>
                  <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
              {aksi?.(k)}
            </div>
          </li>
        ))}
      </ul>
      {sisa > 0 && (
        <Button variant="ghost" size="xs" className={cn(SENTUH, "self-start")} onClick={() => setSemua(true)}>
          Tampilkan {sisa} lainnya
        </Button>
      )}
    </div>
  );
}

function Identitas({ kunjungan }: { kunjungan: KunjunganListItemDTO }) {
  const { pasien, poli, waktuKunjungan } = kunjungan;
  return (
    <div className="min-w-0 flex-1 basis-56">
      <p className="flex items-center gap-1.5 text-xs font-semibold">
        <span className="truncate">{pasien.nama}</span>
        {nomorSepTerbit(kunjungan) && (
          <span className="shrink-0 rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-900">
            SEP terbit
          </span>
        )}
      </p>
      <p className="truncate text-[11px] text-slate-600 tabular-nums">
        {[pasien.noRm, poli, teksTanggal(localYmd(waktuKunjungan))].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}
