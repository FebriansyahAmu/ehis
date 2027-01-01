import { useCallback, useId, useState } from "react";
import { CalendarClock, ChevronDown, Plus, Trash2 } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { DaftarKet } from "@/components/shared/medical-records/mutasi/IsiLembar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { useMuat } from "@/hooks/useMuat";
import { useSaat } from "@/hooks/useSaat";
import { hapusPertemuan, listPertemuan } from "@/lib/api/batasTerapi/pertemuan";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import { MAKS_ALASAN, type PertemuanDTO } from "@/lib/schemas/batasTerapi/pertemuan";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { DialogPertemuan } from "./DialogPertemuan";
import { DRAF_PERTEMUAN, jadwalBerikutnya } from "./isianPertemuan";

function Pengingat({ pertemuan }: { pertemuan: readonly PertemuanDTO[] }) {
  const jadwal = jadwalBerikutnya(pertemuan, useSaat());
  if (!jadwal) return null;
  return (
    <p className={cn("mx-4 mb-3 flex items-start gap-2 rounded-lg px-3 py-2 text-xs/relaxed tabular-nums", jadwal.lewat ? "bg-amber-50 text-amber-950" : "bg-sky-50 text-sky-950")}>
      <CalendarClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
      {jadwal.lewat
        ? `Pertemuan berikutnya dijadwalkan ${waktuSingkat(jadwal.pada)}, tetapi belum ada catatannya.`
        : `Pertemuan berikutnya ${waktuSingkat(jadwal.pada)}.`}
    </p>
  );
}

function Baris({ pertemuan: p, terkunci, onHapus }: { pertemuan: PertemuanDTO; terkunci: boolean; onHapus: () => void }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex w-full items-start gap-3 px-4 py-3 text-left outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-medium text-slate-900 tabular-nums">{waktuSingkat(p.waktu)}</span>
          <span className="block text-[11px]/relaxed wrap-anywhere text-slate-600">{p.peserta}. Dicatat {p.oleh}</span>
        </span>
        <ChevronDown aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-slate-500 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col items-start gap-2 px-4 pb-3">
        <DaftarKet
          baris={[
            ["Disampaikan", p.informasi],
            ["Keluarga", p.pertanyaan],
            ["Keputusan", p.keputusan],
            ["Berikutnya", p.berikutnyaAt && waktuSingkat(p.berikutnyaAt)],
          ]}
        />
        {p.bisaDihapus && !terkunci && (
          <Button type="button" variant="ghost" size="xs" onClick={onHapus} className={cn(SENTUH, "-ml-2 text-rose-700 hover:bg-rose-50 hover:text-rose-800")}><Trash2 aria-hidden="true" /> Hapus catatan</Button>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function PertemuanKeluarga({ kunjunganId, terkunci }: { kunjunganId: string; terkunci: boolean }) {
  const id = useId();
  const bolehMencatat = useCan()("clinical.rekammedis", "create") && !terkunci;
  const berdraf = useAdaDraf(DRAF_PERTEMUAN, kunjunganId);
  const [mencatat, setMencatat] = useState(false);
  const [dihapus, setDihapus] = useState<PertemuanDTO | null>(null);
  const { data, terkini, galat, muat, ganti } = useMuat(useCallback((signal: AbortSignal) => listPertemuan(kunjunganId, signal), [kunjunganId]));

  function pasang(ubah: (lama: readonly PertemuanDTO[]) => PertemuanDTO[]) {
    if (ganti(ubah(terkini.current ?? [])) || !data) void muat();
  }

  async function hapus(pertemuan: PertemuanDTO, alasan: string) {
    await hapusPertemuan(kunjunganId, pertemuan.id, { alasan });
    pasang((lama) => lama.filter((p) => p.id !== pertemuan.id));
    toast.success("Catatan pertemuan dihapus");
  }

  return (
    <Card className={cn(KARTU, "min-w-0")}>
      <section aria-labelledby={id}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div className="min-w-0">
            <h3 id={id} className="text-[13px] font-semibold text-slate-900">
              Pertemuan keluarga {data && data.length > 0 && <span className="font-normal text-muted-foreground tabular-nums">{data.length}</span>}
            </h3>
            {data?.length === 0 && <p className="text-[11px]/relaxed text-slate-600">Belum ada pertemuan yang dicatat</p>}
          </div>
          {bolehMencatat && (
            <Button type="button" size="xs" variant={berdraf ? "default" : "outline"} onClick={() => setMencatat(true)} className={cn(SENTUH, berdraf && TOMBOL_UTAMA)}>
              <Plus aria-hidden="true" /> {berdraf ? "Lanjutkan catatan" : "Catat pertemuan"}
            </Button>
          )}
        </div>
        <GalatMuatan sebutan="Pertemuan keluarga" adaData={!!data} galat={galat} onUlang={() => void muat()} />
        {!data && !galat && <Skeleton aria-label="Memuat pertemuan keluarga" className="mx-4 mb-4 h-14 rounded-lg" />}
        {data && <Pengingat pertemuan={data} />}
        {data && data.length > 0 && (
          <ol className="divide-y divide-slate-100 border-t border-slate-100">
            {data.map((p) => <li key={p.id}><Baris pertemuan={p} terkunci={terkunci} onHapus={() => setDihapus(p)} /></li>)}
          </ol>
        )}
      </section>
      {mencatat && (
        <DialogPertemuan
          kunjunganId={kunjunganId}
          onTersimpan={(tersimpan) => {
            pasang((lama) => [tersimpan, ...lama.filter((p) => p.id !== tersimpan.id)].toSorted((a, b) => Date.parse(b.waktu) - Date.parse(a.waktu)));
            setMencatat(false);
            toast.success("Pertemuan keluarga tersimpan");
          }}
          onTutup={() => setMencatat(false)}
        />
      )}
      {dihapus && (
        <DialogAlasan
          judul="Hapus catatan pertemuan ini?"
          deskripsi={`Pertemuan ${waktuSingkat(dihapus.waktu)}. Catatannya disembunyikan dari halaman ini, tetapi tetap tersimpan bersama alasannya.`}
          simpan="Hapus catatan"
          maks={MAKS_ALASAN}
          onKirim={(alasan) => hapus(dihapus, alasan)}
          onTutup={() => setDihapus(null)}
        />
      )}
    </Card>
  );
}
