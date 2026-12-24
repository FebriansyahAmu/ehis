import { GalatSederhana } from "@/components/shared/GalatMuat";

export function LayarGalat({ judul, pesan, onUlang }: { judul: string; pesan: string; onUlang: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-slate-50 p-4">
      <GalatSederhana judul={judul} pesan={pesan} onUlang={onUlang} className="w-full max-w-sm" />
    </div>
  );
}
