import { labelUnit } from "@/lib/kunjungan/labelUnit";
import type { EfekSampingLamaDTO } from "@/lib/schemas/farmasi/klinis";
import { tanggalInstan } from "@/lib/time/localTime";
import type { AlatKartu } from "../KartuKlinis";
import { KartuEfekSamping } from "./KartuEfekSamping";

const tidakTersedia = () => Promise.reject(new Error("Catatan kunjungan lain hanya bisa dibaca"));
const HANYA_BACA: AlatKartu = { bolehTulis: false, bolehHapus: false, onLanjut: tidakTersedia, onHapus: tidakTersedia, onHapusLanjutan: tidakTersedia };

export function EfekSampingLama({ daftar }: { daftar: readonly EfekSampingLamaDTO[] }) {
  if (daftar.length === 0) return null;
  return (
    <section aria-labelledby="efek-samping-lama" className="space-y-3 border-t border-slate-200 pt-4">
      <div>
        <h4 id="efek-samping-lama" className="text-sm font-semibold text-slate-900">Dari kunjungan lain</h4>
        <p className="text-xs/relaxed text-slate-600">Selama masih dicurigai, obatnya memberi peringatan saat diresepkan lagi. Tindak lanjutnya dicatat di kunjungan asalnya.</p>
      </div>
      <ul className="space-y-3">
        {daftar.map(({ kunjungan: { noKunjungan, unit, waktu }, ...catatan }) => (
          <KartuEfekSamping key={catatan.id} catatan={catatan} alat={HANYA_BACA} kunjungan={`${labelUnit(unit)} ${tanggalInstan(waktu)}, ${noKunjungan}`} />
        ))}
      </ul>
    </section>
  );
}
