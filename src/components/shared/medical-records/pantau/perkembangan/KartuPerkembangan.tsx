import { useState } from "react";
import { ChevronDown, PenLine } from "lucide-react";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import type { CpptEntryDTO } from "@/lib/schemas/cppt/cppt";
import type { LembarPantauDTO, PerkembanganDTO } from "@/lib/schemas/intensif/pantau";
import { cn } from "@/lib/ui/utils";
import { DialogPerkembangan } from "./DialogPerkembangan";
import { bagianCatatan, HurufBagian, IsiCatatan } from "./IsiCatatan";
import { DRAF_PERKEMBANGAN } from "./isianPerkembangan";
import { useLipatPerkembangan } from "./lipatPerkembangan";

interface Props {
  kunjunganId: string;
  lembar: LembarPantauDTO;
  perkembangan: PerkembanganDTO;
  bolehMenulis: boolean;
  dirawat: boolean;
  onBukaCppt: () => void;
  onTersimpan: () => void;
}

function JamCatatan({ waktu, terbaru }: { waktu: string; terbaru: boolean }) {
  return <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums", terbaru ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700")}>{waktu}</span>;
}

function SatuCatatan({ catatan, terbaru = false }: { catatan: CpptEntryDTO; terbaru?: boolean }) {
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <p className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <JamCatatan waktu={catatan.waktu} terbaru={terbaru} />
        <span className="font-medium text-slate-900">{catatan.penulis}</span>
        {terbaru && <span className="text-[11px] text-emerald-800">Terbaru</span>}
      </p>
      <IsiCatatan catatan={catatan} />
    </li>
  );
}

function RingkasCatatan({ catatan }: { catatan: CpptEntryDTO }) {
  const bagian = bagianCatatan(catatan);
  const utama = bagian.find(({ kunci }) => kunci === "asesmen") ?? bagian[0];
  return (
    <p className="flex min-w-0 items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-900">
      <JamCatatan waktu={catatan.waktu} terbaru />
      <span className="hidden shrink-0 font-medium @xl:inline">{catatan.penulis}</span>
      {utama && (
        <>
          <HurufBagian {...utama} />
          <span className="min-w-0 truncate"><span className="sr-only">{utama.label}: </span>{utama.isi}</span>
        </>
      )}
    </p>
  );
}

const kunciCatatan = ({ id, version }: CpptEntryDTO): string => `${id}:${version}`;

export function KartuPerkembangan({ kunjunganId, lembar, perkembangan: { penulis, catatan }, bolehMenulis, dirawat, onBukaCppt, onTersimpan }: Props) {
  const [menulis, setMenulis] = useState(false);
  const adaDraf = useAdaDraf(DRAF_PERKEMBANGAN, kunjunganId);
  const lipat = useLipatPerkembangan();
  const [terbaru, ...sebelumnya] = catatan;

  return (
    <BagianKartu
      judul="Perkembangan pasien"
      ket={lipat.buka && "Catatan dokter selama lembar ini, sama dengan yang ada di CPPT"}
      lipat={lipat}
      ringkas={terbaru && <RingkasCatatan catatan={terbaru} />}
      aksi={(
        <div className="flex flex-wrap justify-end gap-1.5">
          <Button type="button" variant="ghost" size="xs" className={SENTUH} onClick={onBukaCppt}>Buka CPPT</Button>
          {bolehMenulis && penulis && (dirawat || adaDraf) && (
            <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setMenulis(true)}>
              <PenLine aria-hidden="true" />{adaDraf ? "Lanjutkan catatan" : "Tulis perkembangan"}
            </Button>
          )}
        </div>
      )}
    >
      {terbaru ? <ul><SatuCatatan key={kunciCatatan(terbaru)} catatan={terbaru} terbaru /></ul> : <p className="text-xs text-slate-600">Belum ada catatan dokter di lembar ini.</p>}
      {sebelumnya.length > 0 && (
        <Collapsible className="mt-2">
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" size="xs" className={cn(SENTUH, "group -ml-2 text-slate-700")}>
              Catatan sebelumnya <span className="tabular-nums">{sebelumnya.length}</span>
              <ChevronDown aria-hidden="true" className="transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="mt-1 divide-y divide-slate-100 border-t border-slate-100 pt-2.5">
              {sebelumnya.map((satu) => <SatuCatatan key={kunciCatatan(satu)} catatan={satu} />)}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
      {menulis && penulis && (
        <DialogPerkembangan
          kunjunganId={kunjunganId}
          dokter={penulis}
          lembar={lembar}
          onTersimpan={() => {
            setMenulis(false);
            onTersimpan();
          }}
          onTutup={() => setMenulis(false)}
        />
      )}
    </BagianKartu>
  );
}
