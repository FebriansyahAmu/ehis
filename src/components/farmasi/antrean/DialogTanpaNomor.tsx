import { useRef, useState, type RefObject } from "react";
import { ArrowRight, Ticket } from "lucide-react";
import { TombolAksi } from "@/components/antrean/board/TombolAksi";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { CetakNomorFarmasi } from "@/components/cetakan/strukAntrean/CetakNomorFarmasi";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { namaPoli } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { cn } from "@/lib/ui/utils";
import { TiketFarmasi } from "./TiketFarmasi";
import type { BeriNomor } from "./useBeriNomor";

export type CaraTelaah = "bernomor" | "tanpaNomor";

const TOMBOL = cn(SENTUH, "h-9 text-xs");
const KAKI = "sm:*:flex-1";

interface AksiProps {
  antrean: AntreanDTO;
  onTutup: () => void;
  onTelaah: (cara: CaraTelaah) => void;
}

interface Props extends AksiProps {
  open: boolean;
  nomor: BeriNomor;
}

export function DialogTanpaNomor({ open, nomor, ...aksi }: Props) {
  const pemicuRef = useRef<HTMLElement | null>(null);
  const utamaRef = useRef<HTMLButtonElement>(null);
  const terbit = aksi.antrean.nomorFarmasi;
  const menerbitkan = nomor.sibuk !== null;

  function fokusAwal(e: Event) {
    pemicuRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    e.preventDefault();
    utamaRef.current?.focus();
  }

  function kembalikanFokus(e: Event) {
    e.preventDefault();
    pemicuRef.current?.focus();
  }

  return (
    <Dialog open={open} onOpenChange={(buka) => !buka && !menerbitkan && aksi.onTutup()}>
      <DialogContent
        data-accent="emerald"
        showCloseButton={!menerbitkan}
        onOpenAutoFocus={fokusAwal}
        onCloseAutoFocus={kembalikanFokus}
        className="gap-5 rounded-2xl border-0 sm:max-w-md"
      >
        <DialogHeader className="gap-1.5 pr-6 text-left">
          <DialogTitle className="text-base leading-snug tabular-nums">
            {terbit ? `Nomor ${terbit} sudah terbit` : "Pasien belum mengambil nomor farmasi"}
          </DialogTitle>
          <DialogDescription className="text-xs/relaxed">
            {terbit
              ? "Pasien sudah masuk antrean farmasi dan bisa dipanggil saat obatnya siap."
              : "Tanpa nomor, pasien tidak bisa dipanggil saat obatnya siap. Berikan nomornya sekarang, atau tunda telaah sampai pasien mengambilnya di anjungan."}
          </DialogDescription>
        </DialogHeader>
        <TiketFarmasi antrean={aksi.antrean} />
        {terbit ? (
          <AksiTerbit {...aksi} nomorFarmasi={terbit} />
        ) : (
          <AksiBelumBernomor {...aksi} nomor={nomor} menerbitkan={menerbitkan} utamaRef={utamaRef} />
        )}
        <p role="status" className="sr-only">
          {menerbitkan ? "Nomor sedang diterbitkan" : terbit && `Nomor farmasi ${terbit} sudah terbit`}
        </p>
      </DialogContent>
    </Dialog>
  );
}

function AksiTerbit({ antrean, nomorFarmasi, onTelaah }: AksiProps & { nomorFarmasi: string }) {
  const { pasien } = antrean;
  return (
    <DialogFooter className={KAKI}>
      {pasien && (
        <CetakNomorFarmasi
          variant="secondary"
          size="sm"
          className={TOMBOL}
          nomor={nomorFarmasi}
          nama={pasien.nama}
          noRm={pasien.noRm}
          poli={namaPoli(antrean)}
        >
          Cetak struk
        </CetakNomorFarmasi>
      )}
      <TombolAksi autoFocus size="sm" gaya="utama" ikon={ArrowRight} className={TOMBOL} onClick={() => onTelaah("bernomor")}>
        Telaah resep
      </TombolAksi>
    </DialogFooter>
  );
}

interface BelumBernomorProps extends AksiProps {
  nomor: BeriNomor;
  menerbitkan: boolean;
  utamaRef: RefObject<HTMLButtonElement | null>;
}

function AksiBelumBernomor({ antrean, nomor, menerbitkan, utamaRef, onTutup, onTelaah }: BelumBernomorProps) {
  const [galat, setGalat] = useState<string | null>(null);
  const tundaDulu = (
    <Button
      ref={nomor.bolehBeri ? undefined : utamaRef}
      type="button"
      size="sm"
      variant="secondary"
      disabled={menerbitkan}
      className={TOMBOL}
      onClick={onTutup}
    >
      Tunda dulu
    </Button>
  );
  const tanpaNomor = (
    <Button type="button" size="sm" variant="ghost" className={TOMBOL} onClick={() => onTelaah("tanpaNomor")}>
      Telaah tanpa nomor
    </Button>
  );

  async function beri() {
    setGalat(null);
    try {
      await nomor.beri(antrean);
    } catch (e) {
      setGalat(pesanGalat(e));
    }
  }

  if (!nomor.bolehBeri) {
    return (
      <>
        <Catatan>
          Akun Anda tidak bisa memberi nomor. Arahkan pasien ke anjungan farmasi, atau minta petugas loket farmasi.
        </Catatan>
        <DialogFooter className={KAKI}>
          {tanpaNomor}
          {tundaDulu}
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      {galat && (
        <Alert className="rounded-xl border-0 bg-rose-50 p-3 text-rose-900">
          <AlertTitle className="text-xs font-semibold">Nomor belum bisa diberikan</AlertTitle>
          <AlertDescription className="text-xs/relaxed text-current">{galat}</AlertDescription>
        </Alert>
      )}
      <DialogFooter className={KAKI}>
        {galat && tanpaNomor}
        {tundaDulu}
        <TombolAksi
          ref={utamaRef}
          size="sm"
          gaya="utama"
          ikon={Ticket}
          berjalan={menerbitkan}
          className={TOMBOL}
          onClick={() => void beri()}
        >
          {menerbitkan ? "Menerbitkan…" : galat ? "Coba lagi" : "Berikan nomor"}
        </TombolAksi>
      </DialogFooter>
    </>
  );
}
