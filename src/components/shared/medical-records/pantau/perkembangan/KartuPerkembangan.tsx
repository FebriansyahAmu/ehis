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
import { IsiCatatan } from "./IsiCatatan";
import { DRAF_PERKEMBANGAN } from "./isianPerkembangan";

interface Props {
  kunjunganId: string;
  lembar: LembarPantauDTO;
  perkembangan: PerkembanganDTO;
  bolehMenulis: boolean;
  dirawat: boolean;
  onBukaCppt: () => void;
  onTersimpan: () => void;
}

function SatuCatatan({ catatan }: { catatan: CpptEntryDTO }) {
  return (
    <li className="py-2.5 first:pt-0 last:pb-0">
      <p className="mb-1 text-xs font-medium text-slate-900 tabular-nums">{catatan.waktu} <span className="font-normal text-slate-600">{catatan.penulis}</span></p>
      <IsiCatatan catatan={catatan} />
    </li>
  );
}

export function KartuPerkembangan({ kunjunganId, lembar, perkembangan: { penulis, catatan }, bolehMenulis, dirawat, onBukaCppt, onTersimpan }: Props) {
  const [menulis, setMenulis] = useState(false);
  const adaDraf = useAdaDraf(DRAF_PERKEMBANGAN, kunjunganId);
  const [terbaru, ...sebelumnya] = catatan;

  return (
    <BagianKartu
      judul="Perkembangan pasien"
      ket="Catatan dokter selama lembar ini, sama dengan yang ada di CPPT"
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
      {terbaru ? <ul><SatuCatatan catatan={terbaru} /></ul> : <p className="text-xs text-slate-600">Belum ada catatan dokter di lembar ini.</p>}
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
              {sebelumnya.map((satu) => <SatuCatatan key={satu.id} catatan={satu} />)}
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
