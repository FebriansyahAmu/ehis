import { UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { ringkasPapan } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { fmtDurasi } from "./boardShared";

export function RingkasanAntrean({ daftar, sekarang }: { daftar: AntreanDTO[]; sekarang: number }) {
  const r = ringkasPapan(daftar, sekarang);
  return (
    <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4">
      <UbinAngka label="Antrean hari ini" nilai={r.total} ket={`${r.total - r.online} dari anjungan, ${r.online} online`} />
      <UbinAngka
        label="Menunggu admisi"
        nilai={r.menunggu}
        nada={r.terlama >= 60 ? "rose" : r.menunggu > 0 ? "amber" : undefined}
        ket={r.menunggu > 0 ? `terlama ${fmtDurasi(r.terlama)}` : "tidak ada yang menunggu"}
      />
      <UbinAngka
        label="Dipanggil"
        nilai={r.dipanggil}
        ket={r.dipanggilUlang > 0 ? `${r.dipanggilUlang} sudah dipanggil ulang` : "menunggu pasien datang"}
      />
      <UbinAngka
        label="Diteruskan ke poli"
        nilai={r.diteruskan}
        nada={r.diteruskan > 0 ? "emerald" : undefined}
        ket={r.gugur > 0 ? `${r.gugur} batal atau tidak hadir` : "tanpa pembatalan"}
      />
    </dl>
  );
}
