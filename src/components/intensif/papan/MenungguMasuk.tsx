import { useId, useState, type ReactNode } from "react";
import { Clock, DoorOpen, FileWarning, Inbox, MessageSquareReply, TriangleAlert } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { pesanKirim } from "@/hooks/useKirim";
import { useSaat } from "@/hooks/useSaat";
import { catatTibaIntensif } from "@/lib/api/intensif/permintaan";
import { BAGIAN } from "@/lib/intensif/bagian";
import type { MenungguIntensifDTO } from "@/lib/schemas/intensif/papan";
import { fmtDurasi, menitSejak } from "@/lib/time/durasi";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { DialogJawaban } from "../masuk/DialogJawaban";
import { KetJawaban } from "../masuk/KetJawaban";
import { Avatar, ketIdentitas, TANPA_DPJP } from "./identitas";
import { DeretTanda, tandaKembali } from "./TandaPasien";

const TERKUNCI = "aria-disabled:cursor-wait aria-disabled:opacity-60";

const siapTiba = ({ perluJawaban, jawaban }: MenungguIntensifDTO): boolean => !perluJawaban || jawaban?.jawaban === "Terima";

interface AksiMenunggu {
  memproses: boolean;
  terkunci: boolean;
  onJawab: () => void;
  onTiba: () => void;
}

const KetPenjawab = ({ children }: { children: ReactNode }) => (
  <p className="border-t border-slate-100 px-3.5 py-2.5 text-[11px] leading-relaxed text-pretty text-slate-600">{children}</p>
);

function KakiKartu({ pasien, aksi: { memproses, terkunci, onJawab, onTiba } }: { pasien: MenungguIntensifDTO; aksi: AksiMenunggu }) {
  const { nama, ruanganNama, perluJawaban, bisaMenjawab, bisaTiba } = pasien;
  const siap = siapTiba(pasien);
  const bisaJawab = perluJawaban && bisaMenjawab;
  if (!siap && !bisaJawab) return <KetPenjawab>Dijawab dokter atau perawat {ruanganNama}. Kalau Anda bertugas di sana, minta admin menugaskan Anda di Mapping Hub.</KetPenjawab>;
  return (
    <footer className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 px-3 py-2">
      {bisaJawab && (
        <Button type="button" variant={siap ? "ghost" : "default"} size="xs" onClick={onJawab} aria-disabled={terkunci} className={cn(SENTUH, TERKUNCI)}>
          <MessageSquareReply aria-hidden="true" />{siap ? "Ubah jawaban" : "Jawab permintaan"}<span className="sr-only"> {nama}</span>
        </Button>
      )}
      {siap && bisaTiba && (
        <Button type="button" size="xs" onClick={onTiba} aria-disabled={terkunci} className={cn(SENTUH, TERKUNCI)}>
          {memproses ? <Spinner role={undefined} aria-hidden="true" /> : <DoorOpen aria-hidden="true" />}
          {memproses ? "Mencatat…" : "Pasien tiba"}<span className="sr-only"> {nama}</span>
        </Button>
      )}
    </footer>
  );
}

function KartuMenunggu({ pasien, saat, aksi }: { pasien: MenungguIntensifDTO; saat: number; aksi: AksiMenunggu | null }) {
  const { kunjunganId, nama, dpjpNama, asal, ruanganNama, bedNama, sejakAt, lembarTransfer, jawaban } = pasien;
  const idNama = `menunggu-${kunjunganId}`;
  return (
    <article aria-labelledby={idNama} className="flex h-full flex-col rounded-xl bg-white shadow-xs">
      <header className="flex items-start gap-2.5 px-3.5 pt-3">
        <Avatar nama={nama} />
        <div className="min-w-0 flex-1">
          <h3 id={idNama} className="truncate text-[13px] font-semibold text-slate-900">{nama}</h3>
          <p className="truncate text-[11px] text-slate-500 tabular-nums">{ketIdentitas(pasien)}</p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-amber-800 tabular-nums">
          <Clock aria-hidden="true" className="size-3" />
          <time dateTime={sejakAt} title={waktuSingkat(sejakAt)}><span className="sr-only">Menunggu </span>{fmtDurasi(menitSejak(sejakAt, saat))}</time>
        </span>
      </header>
      <dl className="grid flex-1 grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3 gap-y-1 px-3.5 py-2.5 text-[11px]">
        <dt className="text-slate-500">Asal</dt>
        <dd className="truncate text-slate-800">{asal}</dd>
        <dt className="text-slate-500">Tujuan</dt>
        <dd className="flex min-w-0 flex-wrap items-center gap-x-1.5 font-medium text-slate-800 tabular-nums">
          <span className="truncate">{ruanganNama}{bedNama && `, ${bedNama}`}</span>
          {!bedNama && <span className="inline-flex items-center gap-1 text-amber-800"><TriangleAlert aria-hidden="true" className="size-3" />Bed belum dipesan</span>}
        </dd>
        <dt className="text-slate-500">DPJP</dt>
        <dd className="truncate text-slate-800">{dpjpNama ?? TANPA_DPJP}</dd>
        {lembarTransfer === false && (
          <>
            <dt className="text-slate-500">Transfer</dt>
            <dd className="inline-flex items-center gap-1 text-amber-800"><FileWarning aria-hidden="true" className="size-3 shrink-0" />Lembar transfer belum diisi</dd>
          </>
        )}
      </dl>
      {pasien.kembaliJam !== null && <div className="px-3.5 pb-2.5"><DeretTanda tanda={tandaKembali(pasien)} /></div>}
      {jawaban && <KetJawaban jawaban={jawaban} menungguTiba className="mx-3 mb-2.5" />}
      {aksi ? <KakiKartu pasien={pasien} aksi={aksi} /> : <KetPenjawab>Peran akun Anda tidak memberi izin menjawab permintaan ini.</KetPenjawab>}
    </article>
  );
}

export function MenungguMasuk({ menunggu, onBerubah }: { menunggu: readonly MenungguIntensifDTO[]; onBerubah: () => Promise<void> }) {
  const idJudul = useId();
  const bolehUbah = useCan()("clinical.intensif", "create");
  const saat = useSaat();
  const [diproses, setDiproses] = useState<string | null>(null);
  const [dijawab, setDijawab] = useState<MenungguIntensifDTO | null>(null);

  async function tiba({ kunjunganId, mutasiId, nama, ruanganNama, bedNama }: MenungguIntensifDTO) {
    setDiproses(kunjunganId);
    try {
      await catatTibaIntensif(kunjunganId, mutasiId);
      toast.success(`${nama} masuk ${ruanganNama}`, bedNama ?? undefined);
    } catch (e) {
      toast.error(`${nama} belum bisa dicatat masuk`, pesanKirim(e));
    }
    await onBerubah();
    setDiproses(null);
  }

  const terkunci = diproses !== null;
  const aksiUntuk = (pasien: MenungguIntensifDTO): AksiMenunggu => ({
    memproses: diproses === pasien.kunjunganId,
    terkunci,
    onJawab: () => !terkunci && setDijawab(pasien),
    onTiba: () => !terkunci && void tiba(pasien),
  });

  return (
    <>
      {menunggu.length > 0 && (
        <section
          id={BAGIAN.menunggu}
          tabIndex={-1}
          aria-labelledby={idJudul}
          className="scroll-mt-4 rounded-xl bg-amber-50/70 shadow-xs ring-1 ring-amber-200/80 outline-none"
        >
          <header className="flex items-center gap-3 px-4 pt-3.5 pb-3">
            <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
              <Inbox className="size-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 id={idJudul} className="text-sm font-semibold text-amber-950">Menunggu masuk <span className="tabular-nums">({menunggu.length})</span></h2>
              <p className="text-xs text-amber-900">Permintaan dari admisi, IGD, dan bangsal. Pasien masuk sesudah diterima dan tiba di ruangan.</p>
            </div>
          </header>
          <ul className="grid grid-cols-1 gap-2.5 px-3 pb-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
            {menunggu.map((p) => <li key={p.kunjunganId}><KartuMenunggu pasien={p} saat={saat} aksi={bolehUbah ? aksiUntuk(p) : null} /></li>)}
          </ul>
        </section>
      )}
      {dijawab && <DialogJawaban pasien={dijawab} onTutup={() => setDijawab(null)} onBerubah={onBerubah} />}
    </>
  );
}
