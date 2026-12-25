import { Receipt } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MEDAN_INPUT } from "@/components/registration/pasien-baru/pasienBaruShared";
import { cn } from "@/lib/ui/utils";
import { Bagian, PilihanStatus } from "./kecelakaanShared";
import { MAKS, STATUS_KLAIM, type JenisKecelakaan, type KecelakaanDraft, type SetDraft } from "./kecelakaanTypes";

const LABEL_KLAIM: Record<JenisKecelakaan, string> = {
  kll: "Klaim santunan Jasa Raharja",
  kerja: "Klaim JKK BPJS Ketenagakerjaan",
  lainnya: "Klaim asuransi / penjamin",
};

export function StatusKlaimBagian({ idDasar, draft, setDraft }: { idDasar: string; draft: KecelakaanDraft; setDraft: SetDraft }) {
  return (
    <Bagian id={`${idDasar}-klaim`} ikon={Receipt} judul="Status klaim">
      <PilihanStatus
        id={`${idDasar}-statusklaim`}
        label={LABEL_KLAIM[draft.jenis]}
        opsi={STATUS_KLAIM}
        value={draft.statusKlaim}
        onChange={(v) => setDraft((d) => ({ ...d, statusKlaim: v }))}
      />
      {(draft.statusKlaim === "proses" || draft.statusKlaim === "selesai") && (
        <div className="flex min-w-0 flex-col gap-1 sm:max-w-xs">
          <label htmlFor={`${idDasar}-noklaim`} className="text-[11px] font-medium text-slate-600">Nomor klaim</label>
          <Input
            id={`${idDasar}-noklaim`}
            value={draft.nomorKlaim}
            onChange={(e) => setDraft((d) => ({ ...d, nomorKlaim: e.target.value }))}
            placeholder="Dari Jasa Raharja / BPJS TK / asuransi"
            maxLength={MAKS.nomorKlaim}
            autoComplete="off"
            spellCheck={false}
            className={cn(MEDAN_INPUT, "tabular-nums")}
          />
        </div>
      )}
    </Bagian>
  );
}
