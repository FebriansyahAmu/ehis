import { KakiForm } from "@/components/shared/KakiForm";
import type { GalatIsian } from "@/lib/schemas/galatIsian";

export function KakiNode({ dirty, memproses, galat }: { dirty: boolean; memproses: boolean; galat: GalatIsian }) {
  const salah = Object.values(galat).filter((pesan) => pesan !== undefined);

  return (
    <div data-accent="teal" className="border-t border-slate-100 pt-3">
      <KakiForm
        simpan="Simpan perubahan"
        galat={salah.length > 1 ? `${salah.length} isian perlu diperbaiki` : salah[0] ?? null}
        memproses={memproses}
        terkunci={!dirty}
        batal={
          <p role="status" className="text-[11px] text-slate-600">
            {memproses ? "Menyimpan…" : dirty ? "Perubahan belum disimpan" : "Tidak ada perubahan"}
          </p>
        }
      />
    </div>
  );
}
