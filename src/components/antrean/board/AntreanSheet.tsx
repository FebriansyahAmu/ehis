import type { ReactNode } from "react";
import Link from "next/link";
import { BellRing, FolderOpen, LogIn, PhoneCall, UserCheck, XCircle } from "lucide-react";
import { CopyButton } from "@/components/bpjs/shared/CopyButton";
import { UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { teksTanggal } from "@/lib/antrean/apm/tiket";
import {
  aksiTersedia,
  lamaTunggu,
  namaDokter,
  namaPasien,
  namaPoli,
  sebutanHenti,
  urlKunjungan,
} from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { AksiPapan } from "./AntreanTable";
import { RiwayatTask } from "./RiwayatTask";
import { TombolAksi } from "./TombolAksi";
import {
  BayarBadge,
  JenisBadge,
  SUMBER_LABEL,
  StatusBadge,
  fmtDurasi,
  fmtJam,
  nadaTunggu,
  tanggalPesan,
} from "./boardShared";

interface Props {
  antrean: AntreanDTO | null;
  open: boolean;
  sekarang: number;
  aksi: Omit<AksiPapan, "onDetail">;
  onTutup: () => void;
  onCloseAutoFocus: (e: Event) => void;
}

export function AntreanSheet({ antrean: a, open, sekarang, aksi, onTutup, onCloseAutoFocus }: Props) {
  return (
    <Sheet open={open && a !== null} onOpenChange={(buka) => !buka && onTutup()}>
      <SheetContent
        data-accent="emerald"
        onCloseAutoFocus={onCloseAutoFocus}
        className="w-full gap-0 overflow-y-auto border-0 p-0 text-foreground sm:max-w-md"
      >
        {a && (
          <>
            <SheetHeader className="gap-1 p-4 pr-12">
              <SheetDescription className="text-[11px]">
                {SUMBER_LABEL[a.sumber]}, {teksTanggal(a.tanggal)}
              </SheetDescription>
              <SheetTitle className="flex min-w-0 items-baseline gap-2 text-sm">
                <span className="text-base font-semibold tabular-nums">{a.nomor}</span>
                <span className="truncate">{namaPasien(a)}</span>
              </SheetTitle>
              <div className="flex flex-wrap items-center gap-1">
                <StatusBadge status={a.status} />
                <JenisBadge jenis={a.jenisPasien} />
                <BayarBadge caraBayar={a.caraBayar} />
                {a.prioritas && <BadgeNada tone="amber">Prioritas</BadgeNada>}
              </div>
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                Kode booking <span className="font-medium text-foreground">{a.kodebooking}</span>
                <CopyButton value={a.kodebooking} label={`kode booking ${a.kodebooking}`} />
              </p>
            </SheetHeader>
            <Isi antrean={a} sekarang={sekarang} />
            <Aksi antrean={a} aksi={aksi} />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Isi({ antrean: a, sekarang }: { antrean: AntreanDTO; sekarang: number }) {
  const tunggu = lamaTunggu(a, sekarang);
  const nada = tunggu === null ? "slate" : nadaTunggu(tunggu);
  const dipesan = tanggalPesan(a);
  return (
    <div className="flex flex-col gap-5 px-4 pb-4">
      <dl className="grid grid-cols-3 gap-2">
        {tunggu === null ? (
          <UbinAngka
            label={dipesan ? "Dipesan" : "Ambil nomor"}
            nilai={dipesan ?? fmtJam(a.createdAt)}
            ket={dipesan ? `jam ${fmtJam(a.createdAt)}` : "jam ambil"}
          />
        ) : (
          <UbinAngka
            label="Lama tunggu"
            nilai={fmtDurasi(tunggu)}
            nada={nada === "slate" ? undefined : nada}
            ket={`sejak ${fmtJam(a.statusAt)}`}
          />
        )}
        <UbinAngka label="Estimasi poli" nilai={fmtJam(a.estimasiAt)} ket="perkiraan dilayani" />
        <UbinAngka
          label="Panggilan"
          nilai={a.dipanggilAt ? `${a.panggilanKe}×` : "—"}
          ket={a.dipanggilAt ? `terakhir ${fmtJam(a.dipanggilAt)}` : "belum dipanggil"}
        />
      </dl>

      <section className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold">Kunjungan</h3>
        <dl className="flex flex-col divide-y divide-slate-100 rounded-xl bg-slate-50 px-3">
          <Baris label="No. RM">
            {a.pasien?.noRm ?? <span className="text-amber-800">Belum punya, didaftarkan saat respon</span>}
          </Baris>
          <Baris label="Poli">{namaPoli(a)}</Baris>
          <Baris label="Nomor poli">{a.nomorPoli ?? "Terbit sesudah didaftarkan"}</Baris>
          <Baris label="Dokter">{namaDokter(a)}</Baris>
          <Baris label="Cara bayar">{a.caraBayar === "BPJS" ? "BPJS Kesehatan" : "Umum"}</Baris>
          <Baris label="Antrean loket">{a.loket?.nama ?? "—"}</Baris>
          {a.nomorFarmasi && <Baris label="Nomor farmasi">{a.nomorFarmasi}</Baris>}
          <Baris label="Loket pemanggil">{a.loketPemanggil?.nama ?? "—"}</Baris>
          {a.alasanBatal && <Baris label="Alasan">{a.alasanBatal}</Baris>}
        </dl>
      </section>

      <RiwayatTask jenisPasien={a.jenisPasien} tasks={a.tasks} />
    </div>
  );
}

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-baseline gap-3 py-2">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="text-xs wrap-break-word tabular-nums">{children}</dd>
    </div>
  );
}

function Aksi({ antrean: a, aksi }: { antrean: AntreanDTO; aksi: Props["aksi"] }) {
  const { hadir, panggil, ulang, respon } = aksiTersedia(a);
  const henti = sebutanHenti(aksi.henti(a));
  const melayani = aksi.bolehMelayani && (hadir || panggil || respon);
  const alamatKunjungan = urlKunjungan(a);
  if (!henti && !melayani && !alamatKunjungan) return null;
  const terkunci = aksi.sibuk !== null;
  const memanggil = aksi.sibuk === `panggil:${a.id}`;
  return (
    <SheetFooter className="mt-auto flex-row flex-wrap items-center justify-end gap-2 p-4 pt-0">
      {henti && (
        <TombolAksi
          size="sm"
          variant="ghost"
          ikon={XCircle}
          terkunci={terkunci}
          onClick={() => aksi.onHentikan(a)}
          className="mr-auto h-8 text-xs text-rose-700 hover:bg-rose-50 hover:text-rose-800"
        >
          {henti}
        </TombolAksi>
      )}
      {alamatKunjungan && (
        <Button size="sm" variant="ghost" asChild className="h-8 text-xs">
          <Link href={alamatKunjungan}>
            <FolderOpen aria-hidden="true" />
            Buka kunjungan
          </Link>
        </Button>
      )}
      {melayani && hadir && (
        <TombolAksi
          size="sm"
          gaya="utama"
          ikon={LogIn}
          berjalan={aksi.sibuk === `hadir:${a.id}`}
          terkunci={terkunci}
          onClick={() => aksi.onHadir(a)}
          className="h-8 text-xs"
        >
          Pasien hadir
        </TombolAksi>
      )}
      {melayani && ulang && (
        <TombolAksi
          size="sm"
          variant="secondary"
          ikon={BellRing}
          berjalan={memanggil}
          terkunci={terkunci}
          onClick={() => aksi.onPanggil(a)}
          className="h-8 text-xs"
        >
          Panggil ulang
        </TombolAksi>
      )}
      {melayani && panggil && (
        <TombolAksi
          size="sm"
          gaya="utama"
          ikon={PhoneCall}
          berjalan={memanggil}
          terkunci={terkunci}
          onClick={() => aksi.onPanggil(a)}
          className="h-8 text-xs"
        >
          Panggil ke loket
        </TombolAksi>
      )}
      {melayani && respon && (
        <TombolAksi
          size="sm"
          gaya="utama"
          ikon={UserCheck}
          berjalan={aksi.sibuk === `layani:${a.id}`}
          terkunci={terkunci}
          onClick={() => aksi.onRespon(a)}
          className="h-8 text-xs"
        >
          {ulang ? "Respon kedatangan" : "Lanjutkan pendaftaran"}
        </TombolAksi>
      )}
    </SheetFooter>
  );
}
