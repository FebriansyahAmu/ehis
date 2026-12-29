import { potongCocok } from "@/lib/master/wilayah/cari";

export function TeksCocok({ teks, kata }: { teks: string; kata: string }) {
  const [awal, cocok, akhir] = potongCocok(teks, kata);
  if (!cocok) return teks;
  return (
    <>
      {awal}
      <mark className="rounded-xs bg-amber-200 text-slate-900">{cocok}</mark>
      {akhir}
    </>
  );
}
