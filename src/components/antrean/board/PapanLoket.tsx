import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UserCheck } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { DRAF_PASIEN_BARU, type PasienBaruPrefill } from "@/components/registration/pasien-baru/isianPasienBaru";
import { PasienBaruModal } from "@/components/registration/pasien-baru/PasienBaruModal";
import {
  aksiTersedia,
  penghentian,
  urlKunjungan,
  urlPendaftaran,
  urutkanPapan,
  type IzinLoket,
} from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";
import { AntreanSheet } from "./AntreanSheet";
import type { AksiPapan } from "./AntreanTable";
import { BatalModal } from "./BatalModal";
import { KartuDaftar } from "./KartuDaftar";
import { PanelLoket } from "./PanelLoket";
import { PasienDiLoket } from "./PasienDiLoket";
import { RiwayatLoketSheet } from "./RiwayatLoketSheet";
import { TombolAksi } from "./TombolAksi";
import { useSekarang, type HariPapan } from "./boardShared";
import { useAksiLoket } from "./useAksiLoket";
import { useDialogAntrean } from "./useDialogAntrean";
import type { Papan, PapanAntrean } from "./usePapanAntrean";

const PRAISI_BPJS: PasienBaruPrefill = { penjamin: { tipe: "BPJS_Non_PBI", nama: "BPJS Kesehatan Non-PBI" } };
const subjekDraf = (a: AntreanDTO | null) => `antrean:${a?.id ?? ""}`;

interface Props {
  papan: Papan;
  hari: HariPapan;
  muat: PapanAntrean["muat"];
  terima: PapanAntrean["terima"];
}

export function PapanLoket({ papan, hari, muat, terima }: Props) {
  const can = useCan();
  const router = useRouter();
  const sekarang = useSekarang();
  const loket = useAksiLoket({ terima, muat });
  const detail = useDialogAntrean(papan.antrean);
  const pembatalan = useDialogAntrean(papan.antrean);
  const pasienBaru = useDialogAntrean(papan.antrean);
  const [riwayat, setRiwayat] = useState(false);
  const pilihPosRef = useRef<HTMLButtonElement>(null);
  const sesudahDetail = useRef<(() => void) | null>(null);

  const semua = useMemo(() => urutkanPapan(papan.antrean), [papan.antrean]);
  const sesi = papan.sesi.find((s) => s.milikSaya) ?? null;
  const izin: IzinLoket = {
    melayani: hari.ini && can("antrean.loket", "create") && can("antrean.antrean", "update"),
    membatalkan: hari.ini && can("antrean.antrean", "delete"),
    ubahKunjungan: can("registration.kunjungan", "update"),
  };
  const henti = (a: AntreanDTO) => penghentian(a, izin);

  function tutupDetail(lanjut: () => void) {
    if (!detail.terbuka) return lanjut();
    sesudahDetail.current = lanjut;
    detail.tutup();
  }

  function mintaBukaLoket() {
    toast.info("Buka loket dahulu", "Pilih pos dan loket tempat Anda bertugas, lalu tekan Buka loket.");
    tutupDetail(() => pilihPosRef.current?.focus());
  }

  function daftarkan(noRm: string, a: AntreanDTO) {
    router.push(urlPendaftaran(noRm, a.id));
  }

  async function layani(a: AntreanDTO) {
    const dilayani = a.status === "DipanggilAdmisi" ? await loket.layani(a) : a;
    if (!dilayani) return;
    const kunjungan = urlKunjungan(dilayani, "penjamin");
    if (kunjungan) router.push(kunjungan);
    else if (dilayani.pasien) daftarkan(dilayani.pasien.noRm, dilayani);
    else pasienBaru.buka(dilayani);
  }

  async function daftarkanPasienBaru(noRm: string, a: AntreanDTO) {
    pasienBaru.tutup();
    await loket.tautkan(a, noRm);
    daftarkan(noRm, a);
  }

  async function hentikan(kerja: Promise<AntreanDTO | null>) {
    const dihentikan = await kerja;
    if (!dihentikan) return;
    DRAF_PASIEN_BARU.buang(subjekDraf(dihentikan));
    pembatalan.tutup();
  }

  const aksi: AksiPapan = {
    sesi,
    sibuk: loket.sibuk,
    bolehMelayani: izin.melayani,
    henti,
    onDetail: detail.buka,
    onHadir: (a) => void loket.hadir(a),
    onPanggil: (a) => (sesi ? void loket.panggil(a) : mintaBukaLoket()),
    onRespon: (a) => (sesi ? tutupDetail(() => void layani(a)) : mintaBukaLoket()),
    onHentikan: (a) => tutupDetail(() => pembatalan.buka(a)),
  };
  const dibatalkan = pembatalan.antrean;
  const didaftarkan = pasienBaru.antrean;

  function pasienDiLoket(a: AntreanDTO) {
    const { ulang } = aksiTersedia(a);
    return (
      <PasienDiLoket antrean={a} nomor={a.nomor} dipanggil={ulang} sibuk={loket.sibuk} onPanggil={aksi.onPanggil}>
        <TombolAksi
          gaya="utama"
          ikon={UserCheck}
          berjalan={loket.sibuk === `layani:${a.id}`}
          terkunci={loket.sibuk !== null}
          onClick={() => aksi.onRespon(a)}
        >
          {ulang ? "Respon" : "Lanjutkan"}
          <span className="sr-only"> kedatangan {a.nomor}</span>
        </TombolAksi>
      </PasienDiLoket>
    );
  }

  return (
    <>
      {izin.melayani && (
        <PanelLoket
          layanan="Admisi"
          pos={papan.pos}
          terbuka={papan.sesi}
          semua={semua}
          sesi={sesi}
          aksi={loket}
          pilihPosRef={pilihPosRef}
          onRiwayat={() => setRiwayat(true)}
          pasien={pasienDiLoket}
        />
      )}
      <KartuDaftar semua={semua} sekarang={sekarang} hari={hari} aksi={aksi} />

      <AntreanSheet
        antrean={detail.antrean}
        open={detail.terbuka}
        sekarang={sekarang}
        aksi={aksi}
        onTutup={detail.tutup}
        onCloseAutoFocus={(e) => {
          const lanjut = sesudahDetail.current;
          if (!lanjut) return;
          e.preventDefault();
          sesudahDetail.current = null;
          lanjut();
        }}
      />
      {sesi && <RiwayatLoketSheet sesi={sesi} open={riwayat} onOpenChange={setRiwayat} />}
      {dibatalkan && (
        <BatalModal
          key={pembatalan.urutan}
          antrean={dibatalkan}
          henti={henti(dibatalkan)}
          open={pembatalan.terbuka}
          berjalan={loket.sibuk === `batal:${dibatalkan.id}`}
          onOpenChange={(buka) => !buka && pembatalan.tutup()}
          onBatal={(alasan) => void hentikan(loket.batalkan(dibatalkan, alasan))}
          onTidakHadir={() => void hentikan(loket.tidakHadir(dibatalkan))}
        />
      )}
      <PasienBaruModal
        open={pasienBaru.terbuka}
        subjek={subjekDraf(didaftarkan)}
        prefill={didaftarkan?.caraBayar === "BPJS" ? PRAISI_BPJS : undefined}
        onClose={pasienBaru.tutup}
        onSuccess={(noRm) => didaftarkan && void daftarkanPasienBaru(noRm, didaftarkan)}
      />
    </>
  );
}
