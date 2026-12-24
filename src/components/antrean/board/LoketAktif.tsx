import { useId, type ReactNode, type RefObject } from "react";
import { DoorClosed, DoorOpen, History, PhoneCall } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { nomorDiLoket, type Giliran } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { LayananLoket } from "@/lib/schemas/antrean/nilai";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { TombolAksi } from "./TombolAksi";
import { JENIS_SESI, fmtJam } from "./boardShared";

const TEKS: Record<LayananLoket, { menunggu: string; kosong: string }> = {
  Admisi: { menunggu: "menunggu di loket ini", kosong: "Antrean loket ini kosong" },
  Farmasi: { menunggu: "nomor siap dipanggil", kosong: "Belum ada nomor yang obatnya siap" },
};

interface Props {
  sesi: SesiLoketDTO;
  giliran: Giliran;
  sibuk: string | null;
  judulRef: RefObject<HTMLHeadingElement | null>;
  onBerikutnya: () => void;
  onLebihAwal?: (a: AntreanDTO) => void;
  onRiwayat: () => void;
  onTutup: () => void;
  children: ReactNode;
}

export function LoketAktif({
  sesi,
  giliran,
  sibuk,
  judulRef,
  onBerikutnya,
  onLebihAwal,
  onRiwayat,
  onTutup,
  children,
}: Props) {
  const id = useId();
  const { berikutnya, membantu, menunggu, lebihAwal } = giliran;
  const teks = TEKS[sesi.layanan];
  const jumlahMenunggu = menunggu > 0 ? `${menunggu} ${teks.menunggu}` : teks.kosong;
  const keterangan = [
    sesi.petugas,
    sesi.layanan === "Admisi" && JENIS_SESI[sesi.jenisPasien],
    `sejak ${fmtJam(sesi.dibukaAt)}`,
  ].filter(Boolean);

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:gap-4">
        <div className="flex min-w-0 items-center gap-3 xl:w-72 xl:shrink-0">
          <span aria-hidden="true" className="relative flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <DoorOpen className="size-4" />
            <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-emerald-700">Loket dibuka</p>
            <h2 id={`${id}-judul`} ref={judulRef} tabIndex={-1} className="truncate text-sm font-semibold outline-none">
              {sesi.loket.pos}, {sesi.loket.nama}
            </h2>
            <p className="truncate text-[11px] text-muted-foreground tabular-nums">
              {keterangan.join(" · ")}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-slate-50 px-3 py-2">
          {children ?? (
            <p className="py-1 text-xs text-muted-foreground">Belum ada pasien yang dipanggil di loket ini.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 xl:shrink-0">
          {lebihAwal && onLebihAwal ? (
            <TombolAksi
              variant="outline"
              ikon={PhoneCall}
              berjalan={sibuk === `panggil:${lebihAwal.antrean.id}`}
              terkunci={sibuk !== null}
              onClick={() => onLebihAwal(lebihAwal.antrean)}
              aria-describedby={`${id}-menunggu`}
            >
              Panggil lebih awal
              <span className="tabular-nums opacity-80">{nomorDiLoket(lebihAwal.antrean, sesi.layanan)}</span>
            </TombolAksi>
          ) : (
            <TombolAksi
              gaya="utama"
              ikon={PhoneCall}
              berjalan={sibuk === "berikutnya"}
              terkunci={!berikutnya || sibuk !== null}
              onClick={onBerikutnya}
              aria-describedby={`${id}-menunggu`}
            >
              {membantu ? `Bantu ${membantu}` : "Panggil berikutnya"}
              {berikutnya && <span className="tabular-nums opacity-80">{nomorDiLoket(berikutnya, sesi.layanan)}</span>}
            </TombolAksi>
          )}
          <span id={`${id}-menunggu`} className="text-[11px] text-muted-foreground tabular-nums">
            {lebihAwal ? `${lebihAwal.jumlah} nomor menunggu telaah` : jumlahMenunggu}
          </span>
          <TombolAksi variant="ghost" ikon={History} onClick={onRiwayat} aria-haspopup="dialog">
            Riwayat loket
          </TombolAksi>
          <TombolAksi
            variant="ghost"
            ikon={DoorClosed}
            berjalan={sibuk === "tutup"}
            terkunci={sibuk !== null}
            onClick={onTutup}
            className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
          >
            Tutup loket
          </TombolAksi>
        </div>
      </section>
    </Card>
  );
}
