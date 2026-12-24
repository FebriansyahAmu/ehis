import { useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { MonitorPlay, UserX, Users } from "lucide-react";
import { useCan } from "@/components/auth/Can";
import { PanelLoket } from "@/components/antrean/board/PanelLoket";
import { PasienDiLoket } from "@/components/antrean/board/PasienDiLoket";
import { RiwayatLoketSheet } from "@/components/antrean/board/RiwayatLoketSheet";
import { TombolAksi } from "@/components/antrean/board/TombolAksi";
import { sebutNomor } from "@/components/antrean/beranda/berandaUi";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { KerangkaDaftar, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KolomSaring } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { SENTUH, Segmen } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import {
  BATAS_TANPA_NOMOR,
  TAHAP_FARMASI,
  belumAmbilNomor,
  cariAntrean,
  cocokTahap,
  jumlahTahap,
  lamaTanpaNomor,
  obatDiDepoLain,
  type AntreanFarmasi as ItemAntrean,
  type SaringFarmasi,
} from "@/lib/antrean/farmasi/antreanFarmasi";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { diLoketIni, namaPasien } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { AksiTombol, type AksiResep } from "../landing/KartuResep";
import { berjalan, type ResepItem } from "../landing/farmasiLanding";
import { AturStruk } from "./AturStruk";
import { KartuAntrean, TAHAP_ANTREAN } from "./KartuAntrean";
import { useAksiFarmasi } from "./useAksiFarmasi";
import type { DataAntreanFarmasi } from "./useAntreanFarmasi";

interface Props {
  data: DataAntreanFarmasi;
  resep: readonly ResepItem[];
  aksiResep: AksiResep;
  sekarang: number;
  onTanpaNomor: () => void;
}

const TANPA_RESEP: ResepItem[] = [];

export function AntreanFarmasi({ data, resep, aksiResep, sekarang, onTanpaNomor }: Props) {
  const { loket, daftar, perKunjungan, galat, muat, terima } = data;
  const can = useCan();
  const aksi = useAksiFarmasi({ terima, muat });
  const [riwayat, setRiwayat] = useState(false);
  const pilihPosRef = useRef<HTMLButtonElement>(null);
  const resepKunjungan = useMemo(() => Map.groupBy(resep, (r) => r.kunjunganId), [resep]);
  const tanpaNomor = useMemo(
    () => [...perKunjungan].filter(([id, a]) => belumAmbilNomor(a) && resepKunjungan.get(id)?.some(berjalan)).length,
    [perKunjungan, resepKunjungan],
  );

  const tertahan = lamaTanpaNomor(perKunjungan.values(), sekarang);
  const bolehMemanggil = can("antrean.farmasi", "create") && can("antrean.farmasi", "update");
  const sesi = loket?.sesi.find((s) => s.milikSaya) ?? null;
  const posSaya = sesi && loket?.pos.find((p) => p.id === sesi.loket.posId);
  const resepDari = ({ kunjunganId }: AntreanDTO) => (kunjunganId && resepKunjungan.get(kunjunganId)) || TANPA_RESEP;
  const obatDi = (a: AntreanDTO) => obatDiDepoLain(resepDari(a), posSaya ?? undefined);

  function panggil(a: AntreanDTO) {
    if (sesi) return void aksi.panggil(a);
    toast.info("Buka loket dahulu", "Pilih loket farmasi tempat Anda bertugas, lalu tekan Buka loket.");
    pilihPosRef.current?.focus();
  }

  return (
    <section aria-label="Antrean farmasi rawat jalan" className="@container flex flex-col gap-3">
      {galat && (
        <GalatSederhana
          judul={loket ? "Antrean belum diperbarui, data di bawah mungkin tertinggal" : "Antrean farmasi belum bisa dimuat"}
          pesan={galat}
          onUlang={() => void muat("penuh")}
        />
      )}
      {!loket && !galat && <KerangkaDaftar baris={3} tinggi="h-28" />}
      {loket && (
        <>
          {bolehMemanggil && (
            <PanelLoket
              layanan="Farmasi"
              pos={loket.pos}
              terbuka={loket.sesi}
              semua={daftar.map((d) => d.antrean)}
              calon={daftar.map((d) => d.antrean).filter((a) => obatDi(a) === null)}
              sesi={sesi}
              aksi={aksi}
              pilihPosRef={pilihPosRef}
              onRiwayat={() => setRiwayat(true)}
              onLebihAwal={panggil}
              pasien={(a) => (
                <PasienDiLoket antrean={a} nomor={nomorTampil(a)} dipanggil sibuk={aksi.sibuk} onPanggil={panggil}>
                  {resepDari(a).map((r) => (
                    <AksiTombol key={r.id} it={r} aksi={aksiResep} />
                  ))}
                  <TombolAksi
                    variant="ghost"
                    ikon={UserX}
                    berjalan={aksi.sibuk === `lewati:${a.id}`}
                    terkunci={aksi.sibuk !== null}
                    onClick={() => void aksi.lewati(a)}
                  >
                    Lewati<span className="sr-only"> {nomorTampil(a)}, pasien belum datang</span>
                  </TombolAksi>
                </PasienDiLoket>
              )}
            />
          )}
          {tertahan.length > 0 && (
            <Catatan nada="amber">
              {sebutNomor(tertahan.map(namaPasien))} sudah selesai di poli {BATAS_TANPA_NOMOR} menit lebih, tetapi belum
              mengambil nomor farmasi.{" "}
              <Button variant="link" size="xs" onClick={onTanpaNomor} className={cn(SENTUH, "h-auto p-0 text-amber-900 underline")}>
                Lihat resepnya
              </Button>
            </Catatan>
          )}
          <DaftarAntrean
            daftar={daftar}
            tanpaNomor={tanpaNomor}
            onTanpaNomor={onTanpaNomor}
            lihatLayar={can("antrean.displayfarmasi", "read")}
            aturStruk={can("antrean.farmasi", "update")}
          >
            {(item) => (
              <KartuAntrean
                item={item}
                resep={resepDari(item.antrean)}
                obatDi={obatDi(item.antrean)}
                aksiResep={aksiResep}
                sekarang={sekarang}
                sibuk={aksi.sibuk}
                bolehMemanggil={bolehMemanggil}
                onPanggil={panggil}
                onLewati={diLoketIni(item.antrean, sesi) ? (a) => void aksi.lewati(a) : undefined}
              />
            )}
          </DaftarAntrean>
        </>
      )}
      {sesi && <RiwayatLoketSheet sesi={sesi} open={riwayat} onOpenChange={setRiwayat} />}
    </section>
  );
}

function DaftarAntrean({
  daftar,
  tanpaNomor,
  onTanpaNomor,
  lihatLayar,
  aturStruk,
  children,
}: {
  daftar: ItemAntrean[];
  tanpaNomor: number;
  onTanpaNomor: () => void;
  lihatLayar: boolean;
  aturStruk: boolean;
  children: (item: ItemAntrean) => ReactNode;
}) {
  const [saring, setSaring] = useState<SaringFarmasi>("berjalan");
  const [kata, setKata] = useState("");
  const dicari = cariAntrean(daftar, kata);
  const tampil = dicari.filter((item) => cocokTahap(item, saring));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-2.5 shadow-xs ring-1 ring-slate-200">
        <Segmen<SaringFarmasi>
          label="Saring tahap antrean"
          value={saring}
          onChange={setSaring}
          opsi={[
            { value: "berjalan", label: "Belum selesai", n: jumlahTahap(dicari, "berjalan") },
            ...TAHAP_FARMASI.map((value) => ({
              value,
              label: TAHAP_ANTREAN[value].label,
              dot: TAHAP_ANTREAN[value].dot,
              n: jumlahTahap(dicari, value),
            })),
          ]}
        />
        <KolomSaring
          id="cari-antrean-farmasi"
          value={kata}
          onChange={setKata}
          label="Cari antrean farmasi"
          placeholder="Nama, No. RM, nomor, atau poli"
        />
        {lihatLayar && (
          <Button asChild variant="ghost" size="xs" className={SENTUH}>
            <Link href="/ehis-antrian/display/farmasi" target="_blank" rel="noopener">
              <MonitorPlay aria-hidden="true" />
              Layar farmasi
              <span className="sr-only"> (tab baru)</span>
            </Link>
          </Button>
        )}
        {aturStruk && <AturStruk />}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
        <p role="status">{tampil.length} pasien rawat jalan</p>
        {tanpaNomor > 0 && (
          <Button variant="link" size="xs" onClick={onTanpaNomor} className={cn(SENTUH, "h-auto p-0 text-[11px] text-amber-800")}>
            {tanpaNomor} pasien dengan resep belum ambil nomor
          </Button>
        )}
      </div>

      {tampil.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @5xl:grid-cols-3">
          {tampil.map((item) => (
            <li key={item.antrean.id}>{children(item)}</li>
          ))}
        </ul>
      ) : (
        <div className="rounded-xl bg-white shadow-xs ring-1 ring-slate-200">
          {daftar.length === 0 ? (
            <KosongData
              ikon={Users}
              judul="Belum ada antrean farmasi hari ini"
              deskripsi="Pasien rawat jalan masuk ke sini setelah mengambil nomor di anjungan farmasi."
            />
          ) : (
            <SaringKosong
              pesan={kata.trim() ? `Tidak ada antrean yang cocok dengan “${kata.trim()}”` : "Tidak ada antrean di tahap ini"}
              onReset={() => {
                setSaring("berjalan");
                setKata("");
              }}
            />
          )}
        </div>
      )}
    </>
  );
}
