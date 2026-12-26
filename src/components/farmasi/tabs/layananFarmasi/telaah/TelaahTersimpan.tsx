import { CheckCircle2, CircleSlash, CornerUpLeft } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { TELAAH_GROUPS, type FarmasiOrder, type TelaahData, type TelaahGroupKey } from "@/components/farmasi/farmasiShared";
import { RincianGinjal } from "@/components/shared/ginjal/RingkasanGinjal";
import { Info } from "../layananShared";

const LULUS_KEY: Record<TelaahGroupKey, keyof TelaahData["checks"]> = {
  administrasi: "administratif",
  farmasetik:   "farmasetis",
  klinis:       "klinis",
};

export default function TelaahTersimpan({ order, telaah }: { order: FarmasiOrder; telaah: TelaahData }) {
  const setuju = telaah.result === "Disetujui";

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "flex flex-wrap items-start gap-3 rounded-xl border px-4 py-3",
          setuju ? "border-emerald-200 bg-emerald-50/60" : "border-rose-200 bg-rose-50/60",
        )}
      >
        {setuju
          ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-emerald-600" />
          : <CornerUpLeft aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-rose-600" />}
        <div className="min-w-0 flex-1">
          <p className={cn("text-sm font-semibold", setuju ? "text-emerald-900" : "text-rose-900")}>
            {setuju ? "Resep disetujui" : "Resep dikembalikan ke dokter"}
          </p>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {telaah.apoteker || "Apoteker"} · pukul {telaah.waktu}
          </p>
        </div>
      </div>

      {(telaah.alasanKembali || telaah.catatan) && (
        <dl className="grid gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 @2xl:grid-cols-2">
          {telaah.alasanKembali && <Info label="Alasan dikembalikan">{telaah.alasanKembali}</Info>}
          {telaah.catatan && <Info label="Catatan apoteker">{telaah.catatan}</Info>}
        </dl>
      )}

      {telaah.alasanAlergi && (
        <section aria-labelledby="telaah-alergi" className="rounded-xl border border-rose-200 bg-rose-50/60 px-4 py-3 text-xs/relaxed text-rose-950">
          <h3 id="telaah-alergi" className="font-semibold">Disetujui walau cocok dengan alergi pasien</h3>
          <ul>
            {telaah.alergi.map(({ namaObat, allergen, dasar }) => (
              <li key={`${namaObat}-${allergen}`}>{namaObat}: alergi {allergen}{dasar === "golongan" && " (satu golongan)"}</li>
            ))}
          </ul>
          <p className="mt-1.5"><span className="font-medium">Alasan:</span> {telaah.alasanAlergi}</p>
        </section>
      )}

      {telaah.fungsiGinjal && (
        <section aria-labelledby="telaah-ginjal" className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs/relaxed text-slate-700">
          <h3 id="telaah-ginjal" className="font-semibold text-slate-900">Fungsi ginjal saat ditelaah</h3>
          <RincianGinjal fungsi={telaah.fungsiGinjal} />
        </section>
      )}

      {telaah.substitusi && telaah.substitusi.length > 0 && (
        <section aria-labelledby="telaah-sub" className="rounded-xl border border-slate-200 bg-white px-4 py-3">
          <h3 id="telaah-sub" className="text-xs font-semibold text-slate-900">Substitusi generik</h3>
          <ul className="mt-2 space-y-1.5">
            {telaah.substitusi.map((s) => (
              <li key={s.itemId} className="text-xs text-slate-700">
                <span className="text-slate-500 line-through">{s.namaAsli}</span>{" → "}
                <span className="font-semibold text-slate-900">{s.namaGenerik}</span>
                {s.alasan && <span className="text-slate-500"> · {s.alasan}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3 @3xl:grid-cols-3">
        {TELAAH_GROUPS.map((g) => {
          const lulus = telaah.checks[LULUS_KEY[g.key]];
          const raw = telaah.answers?.[g.key];
          const ans = raw && Object.keys(raw).length > 0 ? raw : undefined;
          return (
            <section key={g.key} aria-labelledby={`tt-${g.key}`} className="rounded-xl border border-slate-200 bg-white">
              <header className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
                <h3 id={`tt-${g.key}`} className="flex-1 text-xs font-semibold text-slate-900">{g.label}</h3>
                <span className={cn("text-[11px] font-semibold", lulus ? "text-emerald-700" : "text-amber-700")}>
                  {lulus ? "Lengkap" : "Tidak lengkap"}
                </span>
              </header>
              <ul className="space-y-1 px-4 py-2.5">
                {g.items.map((it) => {
                  // Telaah lama tanpa jawaban per butir → ikut status lulus aspek.
                  const ya = ans ? !!ans[it.linkId] : lulus;
                  return (
                    <li key={it.linkId} className="flex items-start gap-2 text-[11px] text-slate-700">
                      {ya
                        ? <CheckCircle2 aria-hidden="true" className="mt-px size-3.5 shrink-0 text-emerald-600" />
                        : <CircleSlash aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-600" />}
                      <span>{it.text}<span className="sr-only">{ya ? " — ya" : " — tidak"}</span></span>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      {telaah.lasaKonfirmasi !== undefined && (
        <p className="text-[11px] text-slate-500">
          Konfirmasi LASA: <span className="font-medium text-slate-700">{telaah.lasaKonfirmasi ? "dilakukan" : "belum"}</span>
          {" · "}{order.items.filter((i) => i.isLASA).length} obat LASA
        </p>
      )}
    </div>
  );
}
