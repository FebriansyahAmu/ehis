import { useId, type RefObject } from "react";
import { BellRing, DoorClosed, DoorOpen, History, PhoneCall, UserCheck } from "lucide-react";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import { aksiTersedia, namaPasien, type Giliran } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type { SesiLoketDTO } from "@/lib/schemas/antrean/sesiLoket";
import { TombolAksi } from "./TombolAksi";
import { JENIS_SESI, fmtJam } from "./boardShared";

interface Props {
  sesi: SesiLoketDTO;
  sedang: AntreanDTO | null;
  giliran: Giliran;
  sibuk: string | null;
  judulRef: RefObject<HTMLHeadingElement | null>;
  onBerikutnya: () => void;
  onPanggil: (a: AntreanDTO) => void;
  onRespon: (a: AntreanDTO) => void;
  onRiwayat: () => void;
  onTutup: () => void;
}

export function LoketAktif({
  sesi,
  sedang,
  giliran,
  sibuk,
  judulRef,
  onBerikutnya,
  onPanggil,
  onRespon,
  onRiwayat,
  onTutup,
}: Props) {
  const id = useId();
  const { berikutnya, membantu, menunggu } = giliran;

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
              {sesi.petugas} · {JENIS_SESI[sesi.jenisPasien]} · sejak {fmtJam(sesi.dibukaAt)}
            </p>
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-slate-50 px-3 py-2">
          {sedang ? (
            <PasienDiLoket antrean={sedang} sibuk={sibuk} onPanggil={onPanggil} onRespon={onRespon} />
          ) : (
            <p className="py-1 text-xs text-muted-foreground">Belum ada pasien yang dipanggil di loket ini.</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 xl:shrink-0">
          <TombolAksi
            gaya="utama"
            ikon={PhoneCall}
            berjalan={sibuk === "berikutnya"}
            terkunci={!berikutnya || sibuk !== null}
            onClick={onBerikutnya}
            aria-describedby={`${id}-menunggu`}
          >
            {membantu ? `Bantu ${membantu}` : "Panggil berikutnya"}
            {berikutnya && <span className="tabular-nums opacity-80">{berikutnya.nomor}</span>}
          </TombolAksi>
          <span id={`${id}-menunggu`} className="text-[11px] text-muted-foreground tabular-nums">
            {menunggu > 0 ? `${menunggu} menunggu di loket ini` : "Antrean loket ini kosong"}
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

function PasienDiLoket({
  antrean: a,
  sibuk,
  onPanggil,
  onRespon,
}: { antrean: AntreanDTO } & Pick<Props, "sibuk" | "onPanggil" | "onRespon">) {
  const { ulang } = aksiTersedia(a);
  return (
    <>
      <span className="text-xl leading-none font-semibold text-blue-800 tabular-nums">{a.nomor}</span>
      <div className="min-w-0 flex-1 basis-40">
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {ulang ? "Sedang dipanggil" : "Sedang dilayani"} · {fmtJam(a.statusAt)}
          {ulang && a.panggilanKe > 1 && ` · ${a.panggilanKe}× dipanggil`}
        </p>
        <p className="truncate text-xs font-medium">{namaPasien(a)}</p>
      </div>
      <div className="flex items-center gap-1">
        {ulang && (
          <TombolAksi
            variant="ghost"
            ikon={BellRing}
            berjalan={sibuk === `panggil:${a.id}`}
            terkunci={sibuk !== null}
            onClick={() => onPanggil(a)}
            className="text-amber-800 hover:bg-amber-50 hover:text-amber-900"
          >
            Panggil ulang
          </TombolAksi>
        )}
        <TombolAksi
          gaya="utama"
          ikon={UserCheck}
          berjalan={sibuk === `layani:${a.id}`}
          terkunci={sibuk !== null}
          onClick={() => onRespon(a)}
        >
          {ulang ? "Respon" : "Lanjutkan"}
          <span className="sr-only"> kedatangan {a.nomor}</span>
        </TombolAksi>
      </div>
    </>
  );
}
