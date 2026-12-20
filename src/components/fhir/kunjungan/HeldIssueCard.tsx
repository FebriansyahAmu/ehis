"use client";

// Kartu item DITAHAN di grid resource kunjungan (agar tak terkesan hilang):
//   - HeldReason   : kotak alasan di kartu resource yang payload-nya tersusun tapi ditahan gerbang (`held`) —
//                    kartu itu tetap bisa "Coba kirim".
//   - HeldIssueCard: item ditahan yang payload-nya BELUM bisa disusun (kode kosong, di luar playbook, menunggu
//                    keputusan…) — hanya alasan + jenis data; tidak ada yang bisa dikirim.

import { CircleSlash } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Issue } from "@/lib/fhir/links/types";
import { Pill, TONE_SOFT } from "../fhirShared";
import { groupTone, metaOf } from "../resource/resourceCatalog";
import { ISSUE_CODE } from "./IssuePanel";

/** Jenis resource utama Issue (`"Observation, CarePlan"` → Observation). */
export const issueResourceType = (i: Issue) => i.resourceType.split(/[,\s]+/)[0] || "Resource";

export function HeldPill() {
  return <Pill label="Ditahan" tone="amber" />;
}

export function HeldReason({ issue }: { issue: Issue }) {
  const code = ISSUE_CODE[issue.code];
  return (
    <div className="flex flex-col gap-1 rounded-lg bg-amber-50/80 px-2.5 py-2 text-[11px] leading-snug text-amber-900">
      <span className="flex flex-wrap items-center gap-1.5">
        <span className="font-semibold">{issue.link}</span>
        <Pill label={code.label} tone={code.tone} />
      </span>
      <p className="line-clamp-3">{issue.message}</p>
    </div>
  );
}

export function HeldIssueCard({ issue }: { issue: Issue }) {
  const type = issueResourceType(issue);
  const m = metaOf(type);
  const Icon = m.icon;
  return (
    <article className="flex h-full w-full flex-col gap-2.5 rounded-2xl border border-dashed border-amber-300 bg-white p-3.5">
      <div className="flex items-start gap-2.5">
        <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl opacity-70", TONE_SOFT[groupTone(m.group)])}>
          <Icon size={16} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-400">{m.label}</p>
          <h4 className="text-[13px] font-semibold leading-snug text-slate-800">{issue.resourceType}</h4>
        </div>
        <HeldPill />
      </div>
      <HeldReason issue={issue} />
      <footer className="mt-auto flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[10.5px] text-slate-500">
        <CircleSlash size={12} className="shrink-0" aria-hidden />
        <span>Payload belum bisa disusun — lengkapi datanya agar bisa dikirim</span>
      </footer>
    </article>
  );
}
