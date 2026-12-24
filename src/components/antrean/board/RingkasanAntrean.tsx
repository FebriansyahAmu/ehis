import { UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { ringkasPapan, type RingkasanPapan } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { fmtDurasi, type HariPapan } from "./boardShared";

interface Props {
  daftar: AntreanDTO[];
  sekarang: number;
  hari: HariPapan;
}

const asalNomor = ({ anjungan, loket, online }: RingkasanPapan): string =>
  [
    [anjungan, "dari anjungan"],
    [loket, "dari loket"],
    [online, "online"],
  ]
    .filter(([jumlah]) => jumlah !== 0)
    .map((bagian) => bagian.join(" "))
    .join(", ") || "belum ada nomor";

export function RingkasanAntrean({ daftar, sekarang, hari }: Props) {
  const r = ringkasPapan(daftar, sekarang);
  return (
    <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4">
      <UbinAngka
        label={hari.ini ? "Antrean hari ini" : "Jumlah antrean"}
        nilai={r.total}
        ket={asalNomor(r)}
      />
      {hari.ini ? <UbinHariIni r={r} /> : <UbinHariLain r={r} />}
      <UbinAngka
        label="Diteruskan ke poli"
        nilai={r.diteruskan}
        nada={r.diteruskan > 0 ? "emerald" : undefined}
        ket={r.gugur > 0 ? `${r.gugur} batal atau tidak hadir` : "tanpa pembatalan"}
      />
    </dl>
  );
}

function UbinHariIni({ r }: { r: RingkasanPapan }) {
  return (
    <>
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
    </>
  );
}

function UbinHariLain({ r }: { r: RingkasanPapan }) {
  return (
    <>
      <UbinAngka label="Belum check-in" nilai={r.booking} ket="sudah didaftarkan, belum datang" />
      <UbinAngka
        label="Berhenti di loket"
        nilai={r.total - r.booking - r.diteruskan - r.gugur}
        ket="belum didaftarkan ke poli"
      />
    </>
  );
}
