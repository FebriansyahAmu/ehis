import { useState } from "react";
import { ArrowRight, Ban, CheckCircle2, Inbox } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { usePembatalan } from "@/components/shared/kunjungan/usePembatalan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { pesanKirim } from "@/hooks/useKirim";
import { useSaat } from "@/hooks/useSaat";
import { transitionKunjungan } from "@/lib/api/kunjungan";
import { selesaikanMutasi } from "@/lib/api/mutasi";
import type { MenungguIntensifDTO } from "@/lib/schemas/intensif/papan";
import { fmtDurasi, menitSejak } from "@/lib/time/durasi";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";

const terima = ({ kunjunganId, cara }: MenungguIntensifDTO): Promise<unknown> =>
  cara.jenis === "admisi" ? transitionKunjungan(kunjunganId, "receive", cara.kunjungan.version) : selesaikanMutasi(kunjunganId, cara.mutasiId);

function Baris({ pasien, saat, bolehUbah, memproses, onTerima, onBatalkan }: {
  pasien: MenungguIntensifDTO;
  saat: number;
  bolehUbah: boolean;
  memproses: boolean;
  onTerima: () => void;
  onBatalkan: () => void;
}) {
  const { kunjunganId, nama, noRm, gender, usia, dpjpNama, asal, ruanganNama, bedKode, sejakAt, cara, bisaDiterima } = pasien;
  const idNama = `menunggu-${kunjunganId}`;
  return (
    <article aria-labelledby={idNama} className="flex flex-col gap-3 p-3 @2xl:flex-row @2xl:items-center">
      <div className="min-w-0 flex-1">
        <h3 id={idNama} className="truncate text-sm font-semibold text-slate-900">{nama}</h3>
        <p className="truncate text-[11px] text-slate-500 tabular-nums">{[noRm, gender, usia].filter(Boolean).join(" · ")}</p>
      </div>
      <div className="min-w-0 flex-1 text-xs text-slate-700">
        <p className="flex items-center gap-1.5">
          <span className="truncate">{asal}</span>
          <ArrowRight aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
          <span className="sr-only">ke</span>
          <span className="truncate font-medium text-slate-900 tabular-nums">{ruanganNama}, {bedKode ?? "bed belum dipesan"}</span>
        </p>
        <p className="truncate text-[11px] text-slate-500">{dpjpNama ?? "DPJP belum ditetapkan"}</p>
      </div>
      <p className="shrink-0 text-xs text-slate-600 tabular-nums">
        <time dateTime={sejakAt} title={waktuSingkat(sejakAt)}>Menunggu {fmtDurasi(menitSejak(sejakAt, saat))}</time>
      </p>
      {bolehUbah && (
        <div className="flex shrink-0 items-center gap-1.5 @2xl:justify-end">
          {cara.jenis === "admisi" && (
            <Button type="button" variant="ghost" size="xs" onClick={onBatalkan} className={cn(SENTUH, "text-rose-700 hover:bg-rose-50 hover:text-rose-800")}>
              <Ban aria-hidden="true" />Batalkan<span className="sr-only"> kunjungan {nama}</span>
            </Button>
          )}
          {bisaDiterima ? (
            <Button type="button" size="xs" onClick={onTerima} aria-disabled={memproses} className={cn(SENTUH, "aria-disabled:cursor-wait aria-disabled:opacity-60")}>
              {memproses ? <Spinner role={undefined} aria-hidden="true" /> : <CheckCircle2 aria-hidden="true" />}
              {memproses ? "Menerima…" : "Terima"}<span className="sr-only"> {nama}</span>
            </Button>
          ) : (
            <p className="text-[11px] text-slate-600">Kepindahannya dikonfirmasi petugas {asal}</p>
          )}
        </div>
      )}
    </article>
  );
}

export function MenungguMasuk({ menunggu, onBerubah }: { menunggu: readonly MenungguIntensifDTO[]; onBerubah: () => void }) {
  const bolehUbah = useCan()("clinical.rekammedis", "update");
  const saat = useSaat();
  const [diproses, setDiproses] = useState<string | null>(null);
  const { batalkan, dialog } = usePembatalan(menunggu.flatMap(({ cara }) => (cara.jenis === "admisi" ? cara.kunjungan : [])), onBerubah);

  async function proses(pasien: MenungguIntensifDTO) {
    if (diproses) return;
    setDiproses(pasien.kunjunganId);
    try {
      await terima(pasien);
      toast.success(`${pasien.nama} diterima di ${pasien.ruanganNama}`, pasien.bedKode ?? undefined);
    } catch (e) {
      toast.error(`${pasien.nama} belum bisa diterima`, pesanKirim(e));
    } finally {
      setDiproses(null);
      onBerubah();
    }
  }

  return (
    <>
      {menunggu.length === 0 ? (
        <Empty className="rounded-xl bg-white p-8 shadow-xs">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Inbox aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-sm">Tidak ada pasien yang menunggu masuk</EmptyTitle>
            <EmptyDescription className="text-xs">Pasien dari admisi, IGD, dan bangsal yang dipesankan ruangan intensif tampil di sini</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl bg-white shadow-xs">
          {menunggu.map((p) => (
            <li key={p.kunjunganId}>
              <Baris
                pasien={p}
                saat={saat}
                bolehUbah={bolehUbah}
                memproses={diproses === p.kunjunganId}
                onTerima={() => void proses(p)}
                onBatalkan={() => batalkan(p.kunjunganId)}
              />
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </>
  );
}
