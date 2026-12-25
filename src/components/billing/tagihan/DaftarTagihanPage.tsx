"use client";

import { useId } from "react";
import { Receipt, RotateCw } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong, TombolUnduh, UbinAngka, useStatusAksi } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { KolomCari } from "@/components/shared/daftar/KolomCari";
import { TombolLanjut } from "@/components/shared/daftar/TombolLanjut";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { RingkasanTagihanDTO } from "@/lib/api/billing/cariTagihan";
import { rp } from "@/lib/billing/rupiah";
import { MAKS_RINGKASAN, MIN_KATA } from "@/lib/billing/saringanTagihan";
import { cn } from "@/lib/ui/utils";
import { unduhTagihan } from "./csvTagihan";
import { SaringTagihan } from "./SaringTagihan";
import { SEMUA, jumlahSaringan, type SaringanLayar } from "./saringanLayar";
import { TabelTagihan } from "./TabelTagihan";
import { useDaftarTagihan, type DaftarTagihanDimuat } from "./useDaftarTagihan";

const ANGKA = new Intl.NumberFormat("id-ID");
const JAM = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function Ringkasan({
  ringkasan, status, galat, onUlang,
}: {
  ringkasan: RingkasanTagihanDTO | null;
  status: SaringanLayar["status"];
  galat: string | null;
  onUlang: () => void;
}) {
  if (galat) return <GalatSederhana judul="Jumlah dan nilai tagihan belum bisa dihitung" pesan={galat} onUlang={onUlang} />;
  if (!ringkasan) {
    return (
      <div aria-hidden="true" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} className="h-15 rounded-xl" />
        ))}
      </div>
    );
  }
  const { jumlah, total, sisa } = status === SEMUA ? ringkasan.semua : ringkasan.perStatus[status];
  return (
    <>
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <UbinAngka label="Kunjungan" nilai={ANGKA.format(jumlah)} />
        <UbinAngka label="Nilai tagihan" nilai={rp(total)} />
        <UbinAngka label="Belum dibayar" nilai={rp(sisa)} nada={sisa > 0 ? "rose" : undefined} />
      </dl>
      {ringkasan.terpotong && (
        <p className="text-xs text-muted-foreground">
          Angka dihitung dari {ANGKA.format(MAKS_RINGKASAN)} kunjungan terbaru. Pilih rentang tanggal untuk angka yang lengkap.
        </p>
      )}
    </>
  );
}

function teksStatus({ daftar, galat, mencari, sesuai }: DaftarTagihanDimuat): string {
  if (!daftar) return galat ? "Daftar tagihan belum bisa dimuat" : "Memuat daftar tagihan…";
  if (mencari) return "Mencari…";
  if (!sesuai) return "Hasil belum bisa dimuat";
  const jumlah = `${ANGKA.format(daftar.items.length)} tagihan ditampilkan`;
  return daftar.cursor ? `${jumlah} · masih ada lagi` : jumlah;
}

function Isi({ muatan, judul, bolehBayar }: { muatan: DaftarTagihanDimuat; judul: string; bolehBayar: boolean }) {
  const { daftar, galat, sesuai, saringan, q, hapusSaringan, menambah, muatLagi } = muatan;
  if (!daftar) return galat ? null : <KerangkaDaftar baris={8} tinggi="h-13" />;

  const { items, cursor } = daftar;
  if (items.length === 0 && sesuai && !cursor) {
    return q || jumlahSaringan(saringan) > 0 ? (
      <SaringKosong pesan="Tidak ada tagihan yang cocok dengan pencarian atau saringan ini." onReset={hapusSaringan} />
    ) : (
      <KosongData ikon={Receipt} judul="Belum ada tagihan" deskripsi="Tagihan muncul di sini sesudah pasien didaftarkan ke kunjungan." />
    );
  }
  return (
    <div className={cn("flex flex-col gap-3 transition-opacity", !sesuai && "opacity-60")}>
      {items.length > 0 && <TabelTagihan baris={items} bolehBayar={bolehBayar} judul={judul} />}
      {cursor && sesuai && <TombolLanjut kosong={items.length === 0} menambah={menambah} onMuat={() => void muatLagi()} />}
    </div>
  );
}

export default function DaftarTagihanPage() {
  const id = useId();
  const bolehBayar = useCan()("billing.kasir", "create");
  const { teks, umumkan } = useStatusAksi();
  const muatan = useDaftarTagihan();
  const { daftar, galat, memuat, mencari, sesuai, kata, ubahKata, kurang, q, cariSekarang } = muatan;
  const { saringan, ubah, hapusSaringan, ringkasan, galatRingkasan, muatRingkasan, muatSemua } = muatan;
  const jumlah = sesuai ? daftar?.items.length ?? 0 : 0;
  const status = teksStatus(muatan);

  function unduh() {
    if (!daftar) return;
    unduhTagihan(daftar.items);
    umumkan(`${jumlah} tagihan diunduh`);
  }

  return (
    <div data-accent="emerald" className="flex flex-col gap-4 p-4 text-foreground sm:p-5">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
          <Receipt className="size-4" />
        </span>
        <div className="min-w-0 flex-1 basis-60">
          <h1 className="text-sm font-semibold">Tagihan</h1>
          <p className="text-xs text-muted-foreground">Tagihan semua kunjungan, sisa yang belum dibayar, dan rinciannya</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-muted-foreground tabular-nums">
            {daftar && (
              <>
                Diperbarui <time dateTime={new Date(daftar.waktu).toISOString()}>{JAM.format(daftar.waktu)}</time>
              </>
            )}
          </span>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => {
              if (!memuat) muatSemua();
            }}
            aria-disabled={memuat}
            className={cn(SENTUH, "bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60")}
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> daftar tagihan</span>
          </Button>
        </div>
      </header>

      <GalatMuatan sebutan="Daftar tagihan" adaData={daftar !== null} galat={galat} onUlang={muatSemua} />

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
          <KepalaKartu judulId={`${id}-judul`} judul="Daftar tagihan" deskripsi="Kunjungan terbaru di atas. Pilih nama pasien untuk membuka rinciannya">
            <TombolUnduh onClick={unduh} jumlah={jumlah} />
            <span role="status" className="sr-only">
              {teks}
            </span>
          </KepalaKartu>

          <search aria-label="Cari dan saring tagihan" className="flex flex-col gap-2.5 px-4">
            <KolomCari
              label="Cari tagihan"
              placeholder="Nama pasien, No. RM, nomor kunjungan, atau nomor tagihan…"
              petunjuk={
                kurang
                  ? `Ketik paling sedikit ${MIN_KATA} huruf.`
                  : "Mencari di semua kunjungan. Tekan / untuk mencari dari mana saja."
              }
              perhatian={kurang}
              nilai={kata}
              onUbah={ubahKata}
              onCari={cariSekarang}
              mencari={mencari && q !== ""}
            />
            <SaringTagihan saringan={saringan} ubah={ubah} onHapus={hapusSaringan} ringkasan={ringkasan} />
          </search>

          <div className="flex flex-col gap-2 px-4">
            <Ringkasan ringkasan={ringkasan} status={saringan.status} galat={galatRingkasan} onUlang={() => void muatRingkasan()} />
            <p role="status" className="text-[11px] text-muted-foreground tabular-nums">
              {status}
            </p>
          </div>

          <div className="px-4">
            <Isi muatan={muatan} judul={`Daftar tagihan, ${status}`} bolehBayar={bolehBayar} />
          </div>
        </section>
      </Card>
    </div>
  );
}
