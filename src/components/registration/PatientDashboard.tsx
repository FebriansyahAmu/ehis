"use client";

import { useId, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { useSession } from "@/contexts/SessionContext";
import type { PatientMaster } from "@/lib/data";
import type { KunjunganDTO } from "@/lib/api/kunjungan";
import { consumeSpri } from "@/lib/api/spri/spri";
import { ApiError } from "@/lib/api/client";
import { localYmd } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { gantiParamUrl } from "@/hooks/useParamUrl";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import { belumDipakai, spriPerKunjungan } from "@/lib/spri/spriPasien";
import { hrefPasien } from "./pasien-list/pasienListShared";
import { parseIndoDate } from "./patient/config";
import { usePendaftaranAntrean } from "./patient/usePendaftaranAntrean";
import { useTabPasien } from "./patient/useTabPasien";
import { DRAF_DAFTAR, subjekDaftar } from "./patient/modals/daftar-kunjungan/isianDaftar";
import { DaftarKunjunganModal } from "./patient/modals/DaftarKunjunganModal";
import { batasDaftar } from "./patient/batasDaftar";
import { BilahPasien } from "./patient/dasbor/BilahPasien";
import { KartuIdentitas, type RingkasanDasbor } from "./patient/dasbor/KartuIdentitas";
import { KartuProfil } from "./patient/dasbor/KartuProfil";
import { PanelRiwayat } from "./patient/dasbor/PanelRiwayat";
import { PanelJadwal, type ItemJadwal, type StatusJadwal } from "./patient/dasbor/PanelJadwal";
import { PanelTagihan } from "./patient/dasbor/PanelTagihan";
import { PanelJaminan } from "./patient/dasbor/PanelJaminan";
import { UbahDataDialog } from "./patient/dasbor/UbahDataDialog";
import { useDataDasbor } from "./patient/dasbor/useDataDasbor";
import { fmtTanggal, kunjunganAktif, type TabDasbor } from "./patient/dasbor/dasborShared";

const TRIGGER = cn(
  "h-8 flex-none gap-1.5 rounded-md px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  "data-[state=active]:text-emerald-800 after:border-b-2 after:border-emerald-600 after:bg-transparent",
  "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
);

function Hitung({ n, nada = "slate" }: { n: number; nada?: "slate" | "rose" | "emerald" }) {
  if (!n) return null;
  return (
    <span
      className={cn(
        "rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
        nada === "rose" ? "bg-rose-100 text-rose-800" : nada === "emerald" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600",
      )}
    >
      {n}
    </span>
  );
}

function statusTanggal(ymd: string, hariIni: string): StatusJadwal {
  return ymd === hariIni ? "hariIni" : ymd > hariIni ? "mendatang" : "lewat";
}

const DEMO_STATUS: Record<string, StatusJadwal> = { Selesai: "selesai", Batal: "batal", "Tidak Hadir": "tidakHadir" };

export interface IdentitasPasien {
  pasien: PatientMaster;
  segar: boolean;
  galat: string | null;
  muat: () => Promise<void>;
}

export default function PatientDashboard({ identitas }: { identitas: IdentitasPasien }) {
  const idDasar = useId();
  const panelId = `${idDasar}-panel`;
  const router = useRouter();
  const { can, loading: sesiMemuat } = useSession();
  const data = useDataDasbor(identitas.pasien);
  const { isDb, pasien, jadwal: jadwalDb, spri } = data;
  const galat = identitas.galat ?? data.galat;
  const [tab, setTab] = useState<TabDasbor>("riwayat");
  useTabPasien(pasien);

  const searchParams = useSearchParams();
  const daftar = searchParams.get("daftar");
  const [spriId, setSpriId] = useState(() => {
    const spri = searchParams.get("spri");
    return daftar === "ranap" || DRAF_DAFTAR.baca(subjekDaftar(pasien.id, spri)) ? spri : null;
  });
  const [daftarBuka, setDaftarBuka] = useState(daftar === "ranap");
  const { antrean, memuatAntrean, tutupAntrean, pakaiAntrean } = usePendaftaranAntrean(searchParams.get("antrean"), pasien.id, daftar !== "nanti");
  const mintaDaftar = daftarBuka || antrean?.terbuka === true;
  const subjek = subjekDaftar(pasien.id, spriId);
  const adaIsian = useAdaDraf(DRAF_DAFTAR, subjek);
  const terbaru = identitas.segar && data.riwayatSegar && (spriId === null || spri.segar);

  const segarkan = () => Promise.all([identitas.muat(), data.muatAktivitas()]);

  async function ranapTerdaftar(kunjungan: KunjunganDTO) {
    await segarkan();
    if (!spriId) return;
    try {
      await consumeSpri(spriId, kunjungan.id);
      void spri.muat();
      toast.success("Admisi rawat inap dibuat", "SPRI ditandai dikonsumsi — keluar dari worklist admisi.");
    } catch (e) {
      toast.error("Gagal menautkan SPRI", e instanceof ApiError ? e.message : undefined);
    }
  }

  function antreanTerdaftar() {
    pakaiAntrean();
    gantiParamUrl({ antrean: null });
    return segarkan();
  }

  function tutupDaftar() {
    const spriDitahan = DRAF_DAFTAR.baca(subjek) ? spriId : null;
    const antreanMenunggu = antrean !== null && !antrean.terpakai;
    setDaftarBuka(false);
    tutupAntrean();
    setSpriId(spriDitahan);
    gantiParamUrl({ daftar: spriDitahan || antreanMenunggu ? "nanti" : null, spri: spriDitahan });
  }

  function buangIsianDaftar() {
    DRAF_DAFTAR.buang(subjek);
    tutupDaftar();
  }

  const ranapSpri = spri.data?.find((s) => s.id === spriId && belumDipakai(s));
  const spriByKunjungan = useMemo(() => spriPerKunjungan(spri.data ?? []), [spri.data]);

  const [ubah, setUbah] = useState<"ubah" | "lengkapi" | null>(null);
  const hariIni = localYmd(new Date());
  const jadwal = useMemo<ItemJadwal[]>(() => {
    if (isDb) {
      return [...(jadwalDb.data ?? [])]
        .sort((a, b) => urutJadwal(a.tanggal.slice(0, 10), b.tanggal.slice(0, 10), hariIni))
        .map((j) => ({
          key: j.id,
          tanggal: fmtTanggal(j.tanggal),
          poli: j.poliNama,
          dokter: j.dokterNama,
          noSurat: j.noReferensi,
          noSep: j.noSep || undefined,
          catatan: j.catatan || undefined,
          status: statusTanggal(j.tanggal.slice(0, 10), hariIni),
        }));
    }
    return pasien.riwayatKunjungan
      .filter((k) => k.jadwalKontrol)
      .map((k) => {
        const j = k.jadwalKontrol!;
        const ymd = localYmd(parseIndoDate(j.tanggal));
        const item: ItemJadwal = {
          key: `${k.noKunjungan}-${j.tanggal}`,
          tanggal: j.tanggal,
          jam: j.jam,
          poli: j.poli ?? j.unit,
          dokter: j.dokter,
          catatan: j.keterangan,
          status: DEMO_STATUS[j.status] ?? statusTanggal(ymd, hariIni),
        };
        return { ymd, item };
      })
      .sort((a, b) => urutJadwal(a.ymd, b.ymd, hariIni))
      .map((x) => x.item);
  }, [isDb, jadwalDb.data, pasien.riwayatKunjungan, hariIni]);

  const ringkas = useMemo<RingkasanDasbor>(() => {
    const atas = jadwal.filter((j) => j.status === "hariIni" || j.status === "mendatang");
    const belum = pasien.billing.filter((b) => b.status !== "Lunas" && b.totalBiaya > b.dibayar);
    return {
      jadwalMendatang: atas.length,
      jadwalBerikut: atas[0]?.tanggal ?? null,
      tagihanSisa: belum.reduce((s, b) => s + (b.totalBiaya - b.dibayar), 0),
      tagihanBelumLunas: belum.length,
    };
  }, [jadwal, pasien.billing]);

  const bolehDaftar = !sesiMemuat && !can("registration.kunjungan", "create")
    ? "Akun Anda tidak berwenang mendaftarkan kunjungan."
    : memuatAntrean ? "Menunggu data nomor antrean."
    : !terbaru && galat ? "Data terbaru pasien belum bisa dimuat." : null;
  const alasanUbah = !isDb
    ? "Pasien demo — data contoh tidak tersimpan di server."
    : !sesiMemuat && !can("registration.pasien", "update") ? "Akun Anda tidak berwenang mengubah data pasien." : null;
  const lengkapi = alasanUbah === null ? () => setUbah("lengkapi") : undefined;

  const pilihTab = (t: TabDasbor) => {
    setTab(t);
    document.getElementById(panelId)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50 text-foreground">
      <BilahPasien pasien={pasien} onBuka={(dto) => router.push(hrefPasien(dto.id))} />

      <main className="@container relative min-h-0 flex-1 overflow-y-auto">
        <div data-accent="emerald" className="flex w-full flex-col gap-4 p-4 sm:p-6">
          <div role="status" className="empty:hidden">
            {galat && (
              <GalatSederhana
                judul="Data terbaru pasien belum bisa dimuat"
                pesan={`Yang tampil bisa jadi data lama. ${galat}`}
                onUlang={() => void Promise.all([identitas.muat(), data.muatSemua()])}
              />
            )}
          </div>

          <KartuIdentitas
            patient={pasien}
            ringkas={ringkas}
            tab={tab}
            onTab={pilihTab}
            panelId={panelId}
            onDaftar={() => setDaftarBuka(true)}
            onBuangIsian={adaIsian ? buangIsianDaftar : undefined}
            bolehDaftar={bolehDaftar}
            menyiapkan={mintaDaftar && !terbaru && !galat}
            onLengkapi={lengkapi}
          />

          <div className="grid items-start gap-4 @5xl:grid-cols-[minmax(0,1fr)_21rem] @7xl:grid-cols-[minmax(0,1fr)_24rem]">
            <section id={panelId} aria-label="Aktivitas pasien" className="min-w-0 scroll-mt-4">
              <Card className={cn(KARTU, "@container gap-0 rounded-xl shadow-xs")}>
                <Tabs value={tab} onValueChange={(v) => setTab(v as TabDasbor)} className="gap-0">
                  <div className="overflow-x-auto border-b border-slate-100 px-4 [scrollbar-width:none]">
                    <TabsList variant="line" aria-label="Aktivitas pasien" className="h-auto w-max gap-1 p-0 py-1.5">
                      <TabsTrigger value="riwayat" className={TRIGGER}>
                        Riwayat <Hitung n={pasien.riwayatKunjungan.length} />
                      </TabsTrigger>
                      <TabsTrigger value="jadwal" className={TRIGGER}>
                        Jadwal kontrol <Hitung n={ringkas.jadwalMendatang} nada="emerald" />
                      </TabsTrigger>
                      <TabsTrigger value="tagihan" className={TRIGGER}>
                        Tagihan <Hitung n={ringkas.tagihanBelumLunas} nada="rose" />
                      </TabsTrigger>
                      <TabsTrigger value="jaminan" className={TRIGGER}>
                        Jaminan
                      </TabsTrigger>
                    </TabsList>
                  </div>
                  <div className="p-4">
                    <TabsContent value="riwayat">
                      <PanelRiwayat idDasar={idDasar} kunjungan={pasien.riwayatKunjungan} spriByKunjungan={spriByKunjungan} />
                    </TabsContent>
                    <TabsContent value="jadwal">
                      <PanelJadwal
                        items={jadwal}
                        memuat={isDb && !jadwalDb.data && !jadwalDb.galat}
                        galat={jadwalDb.data ? null : jadwalDb.galat}
                        onUlang={() => void jadwalDb.muat()}
                        demo={!isDb}
                      />
                    </TabsContent>
                    <TabsContent value="tagihan">
                      <PanelTagihan tagihan={pasien.billing} kunjungan={pasien.riwayatKunjungan} />
                    </TabsContent>
                    <TabsContent value="jaminan">
                      <PanelJaminan patient={pasien} />
                    </TabsContent>
                  </div>
                </Tabs>
              </Card>
            </section>

            <aside aria-label="Profil pasien" className="min-w-0">
              <KartuProfil patient={pasien} onUbah={() => setUbah("ubah")} alasanTakBisaUbah={alasanUbah} />
            </aside>
          </div>
        </div>
      </main>

      {isDb && (
        <UbahDataDialog
          open={ubah !== null}
          onOpenChange={(buka) => setUbah(buka ? "ubah" : null)}
          patientId={pasien.id}
          lengkapi={ubah === "lengkapi"}
          onTersimpan={() => void identitas.muat()}
        />
      )}

      {mintaDaftar && terbaru && (
        <DaftarKunjunganModal
          subjek={subjek}
          patient={pasien}
          onLengkapi={lengkapi}
          kodebooking={spriId ? undefined : antrean?.kodebooking}
          batas={spriId || antrean ? undefined : batasDaftar(kunjunganAktif(pasien))}
          initial={spriId ? { unit: "Rawat Inap", caraMasuk: "Dari IGD" } : antrean?.initial}
          spriDpjp={
            ranapSpri
              ? {
                  nama: ranapSpri.dpjpNama,
                  smf: ranapSpri.smfSpesialistik,
                  noReferensi: ranapSpri.noReferensi,
                  diagKode: ranapSpri.diagAwalKode,
                  diagNama: ranapSpri.diagAwalNama,
                  bed: ranapSpri.bed,
                }
              : undefined
          }
          onClose={tutupDaftar}
          onRegistered={spriId ? ranapTerdaftar : antreanTerdaftar}
        />
      )}
    </div>
  );
}

function urutJadwal(a: string, b: string, hariIni: string): number {
  const aAtas = a >= hariIni;
  const bAtas = b >= hariIni;
  if (aAtas !== bAtas) return aAtas ? -1 : 1;
  return aAtas ? a.localeCompare(b) : b.localeCompare(a);
}
