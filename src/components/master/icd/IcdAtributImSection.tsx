"use client";

// Bagian form "Atribut Kemenkes · IM" di detail kode ICD IM: CODE2 + flag berkas Kemenkes
// (validcode · accpdx · asterisk · im) sebagai shadcn Switch berlabel (Label htmlFor ↔ id).
// Asterisk hanya relevan untuk diagnosis (berkas prosedur selalu 0) → disembunyikan untuk
// ICD-9 IM. Kombinasi janggal (judul kategori / asterisk yang ditandai boleh utama) disorot
// sebagai catatan amber — tampak saja, tanpa live region (bukan galat simpan).

import { useId } from "react";
import { AlertTriangle, FileBadge, WandSparkles } from "lucide-react";
import { Field, SectionGroup, TextInput } from "@/components/master/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/ui/utils";
import { isIcdDiagnosis, type IcdItem } from "@/lib/master/icdMock";

const HEAD_TEAL = { bg: "bg-teal-50", text: "text-teal-800" };

type FlagKey = "validCode" | "accPdx" | "asterisk" | "im";

interface FlagDef {
  key: FlagKey;
  label: string;
  kolom: string;
  desc: (diagnosis: boolean) => string;
  hanyaDiagnosis?: boolean;
}

const FLAGS: FlagDef[] = [
  {
    key: "validCode",
    label: "Valid untuk koding",
    kolom: "validcode",
    desc: () => "Mati = judul kategori; tidak dipakai saat koding klaim.",
  },
  {
    key: "accPdx",
    label: "Boleh jadi utama",
    kolom: "accpdx",
    desc: (dx) => (dx ? "Boleh dipakai sebagai diagnosa utama." : "Boleh dipakai sebagai prosedur utama."),
  },
  {
    key: "asterisk",
    label: "Kode asterisk (*)",
    kolom: "asterisk",
    desc: () => "Kode manifestasi — berpasangan dengan kode dagger, tidak boleh jadi utama.",
    hanyaDiagnosis: true,
  },
  {
    key: "im",
    label: "Khas IM",
    kolom: "im",
    desc: () => "Kode tambahan/modifikasi Indonesia (tidak ada di ICD WHO).",
  },
];

export default function IcdAtributImSection({
  draft, onPatch,
}: {
  draft: IcdItem;
  onPatch: (p: Partial<IcdItem>) => void;
}) {
  const idBase = useId();
  const diagnosis = isIcdDiagnosis(draft.jenis);
  const kode2Turunan = draft.kode.replace(/\./g, "").toUpperCase();
  const bisaIsiKode2 = kode2Turunan !== "" && kode2Turunan !== (draft.kode2 ?? "");

  const catatan: string[] = [];
  if (draft.validCode === false && draft.accPdx === true)
    catatan.push("Judul kategori ditandai boleh jadi utama — judul kategori tidak dipakai koding.");
  if (diagnosis && draft.asterisk === true && draft.accPdx === true)
    catatan.push("Kode asterisk ditandai boleh jadi utama — E-Klaim menolak asterisk sebagai diagnosa utama.");

  return (
    <SectionGroup
      title="Atribut Kemenkes · IM"
      desc="Kolom berkas ICD IM: CODE2 · validcode · accpdx · asterisk · im"
      icon={<FileBadge size={11} />}
      accent={HEAD_TEAL}
    >
      <div className="flex flex-col gap-3">
        <Field label="CODE2 · kode tanpa titik" hint="Ikut dicari di daftar (mis. C431 menemukan C43.1)">
          <div className="flex flex-wrap items-center gap-1.5">
            <TextInput
              value={draft.kode2 ?? ""}
              onChange={(v) => onPatch({ kode2: v.toUpperCase() })}
              placeholder={diagnosis ? "C431" : "0001"}
              className="font-mono uppercase"
              maxW="max-w-[160px]"
              accent="teal"
            />
            {bisaIsiKode2 && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => onPatch({ kode2: kode2Turunan })}
                className="border-teal-200 bg-white text-teal-800 hover:bg-teal-50 hover:text-teal-900"
              >
                <WandSparkles aria-hidden="true" />
                Isi {kode2Turunan}
              </Button>
            )}
          </div>
        </Field>

        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {FLAGS.filter((f) => diagnosis || !f.hanyaDiagnosis).map((f) => {
            const id = `${idBase}-${f.key}`;
            const nyala = draft[f.key] === true;
            return (
              <li
                key={f.key}
                className={cn(
                  "flex items-start gap-3 rounded-lg px-3 py-2 ring-1 ring-inset transition-colors",
                  nyala ? "bg-teal-50/60 ring-teal-200" : "bg-slate-50/60 ring-slate-200",
                )}
              >
                <div className="min-w-0 flex-1">
                  <Label htmlFor={id} className="flex-wrap gap-1.5 text-xs font-semibold text-slate-900">
                    {f.label}
                    <span className="rounded bg-white px-1 py-px text-[10px] font-medium tabular-nums text-slate-500 ring-1 ring-slate-200 ring-inset">
                      {f.kolom} {nyala ? (f.key === "accPdx" ? "Y" : "1") : f.key === "accPdx" ? "N" : "0"}
                    </span>
                  </Label>
                  <p className="mt-1 text-[11px] leading-snug text-slate-600">{f.desc(diagnosis)}</p>
                </div>
                <Switch
                  id={id}
                  checked={nyala}
                  onCheckedChange={(v) => onPatch({ [f.key]: v } as Partial<IcdItem>)}
                  className="mt-0.5 data-[state=checked]:bg-teal-600"
                />
              </li>
            );
          })}
        </ul>

        {catatan.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900 ring-1 ring-amber-200 ring-inset">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
            <ul className="flex flex-col gap-0.5">
              {catatan.map((c) => <li key={c}>{c}</li>)}
            </ul>
          </div>
        )}
      </div>
    </SectionGroup>
  );
}
