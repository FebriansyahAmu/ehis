import { SENTUH } from "@/components/shared/landing/Segmen";
import { TandaDraf } from "@/components/shared/draf/TandaDraf";
import { TombolBuangIsian } from "@/components/shared/draf/TombolBuangIsian";
import { Button } from "@/components/ui/button";
import { sebutDraf, useDrafSejenis, type AcuanDraf, type RingkasanDraf } from "@/lib/draf/simpananDraf";

export function IsianTertahan({ jenis, onLanjut }: { jenis: readonly AcuanDraf[]; onLanjut: (draf: RingkasanDraf) => void }) {
  const tertahan = useDrafSejenis(jenis);
  if (tertahan.length === 0) return null;

  const buang = ({ kunci, subjek }: RingkasanDraf) =>
    jenis.filter((j) => j.kunci(subjek) === kunci).forEach((j) => j.buang(subjek));

  return (
    <section aria-label="Isian belum disimpan" className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-950 ring-1 ring-amber-200">
      <h3 className="font-semibold">Isian belum disimpan</h3>
      <ul className="mt-1.5 flex flex-col gap-1.5 pointer-coarse:gap-5">
        {tertahan.map((d) => (
          <li key={d.kunci} className="flex flex-wrap items-center gap-2">
            <TandaDraf />
            <span className="min-w-0 flex-1 basis-40">{sebutDraf(d)}</span>
            <TombolBuangIsian judul="Buang isian ini?" isian={[sebutDraf(d)]} onBuang={() => buang(d)} className={SENTUH}>
              Buang
            </TombolBuangIsian>
            <Button type="button" variant="outline" size="xs" onClick={() => onLanjut(d)} className={`${SENTUH} border-amber-300 bg-white`}>
              Lanjutkan
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
