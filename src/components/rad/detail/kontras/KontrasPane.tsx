"use client";

// Tab "Alergi Kontras": 1) riwayat reaksi pasien → 2) skrining & keputusan → 3) pemberian & observasi.
// Dokumen order ini, tetapi reaksi milik pasien (terlihat di semua order). Semua tulis mengembalikan
// keadaan terbaru dari server. Tetap terpasang saat pindah tab supaya isian tidak hilang.

import { useState } from "react";
import { History, Plus, ShieldAlert, Syringe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { useKirimanTersimpan } from "@/hooks/useKirimanTersimpan";
import { golonganDari, zatDari, type Rute } from "@/lib/radiologi/kontras/katalogKontras";
import type { KontrasDTO } from "@/lib/schemas/rad/kontras";
import { cn } from "@/lib/ui/utils";
import type { useRadRoster } from "../../useRadRoster";
import { Kosong } from "../AkuisisiPane";
import { DRAF_PEMBERIAN, DRAF_SKRINING } from "../isianRad";
import { dibatalkan, sudahTerbit, type DetailRad } from "../radDetail";
import { Bagian } from "./kontrasUi";
import { Acuan, AlergiLain, RencanaKontras } from "./PanelAcuan";
import { DaftarPemberian, FormPemberian, TombolCatatPemberian } from "./Pemberian";
import { HapusDialog, ReaksiDialog, type AwalReaksi, type SasaranHapus } from "./ReaksiDialog";
import { namaZatReaksi, RiwayatReaksi } from "./RiwayatReaksi";
import { FormSkrining, SkriningTersimpan } from "./Skrining";

const RUTE_KATALOG: Record<string, Rute> = { IV_Iodinasi: "IV", Gadolinium: "IV", Oral: "Oral", Rektal: "Rektal" };

interface Props {
  detail: DetailRad;
  roster: ReturnType<typeof useRadRoster>;
  ditugaskan: boolean;
  pegawaiId: string | null;
  atasNamaAkun: boolean;
  onData: (d: KontrasDTO) => void;
  onKeIdentitas: () => void;
  onSegar: () => Promise<void>;
}

export function KontrasPane(p: Props) {
  if (p.detail.kontras === "galat") {
    return (
      <Kosong judul="Data kontras gagal dimuat" ikon={Syringe}>
        <p>Riwayat reaksi tidak bisa ditampilkan. Tanyakan langsung ke pasien sebelum memberi kontras.</p>
        <Button size="xs" className={cn(SENTUH, "mt-2")} onClick={() => void p.onSegar()}>Muat ulang</Button>
      </Kosong>
    );
  }
  return <Isi {...p} data={p.detail.kontras} />;
}

function Isi({ detail, data, roster, ditugaskan, pegawaiId, atasNamaAkun, onData, onKeIdentitas }: Props & { data: KontrasDTO }) {
  const { order } = detail;
  const rencana = order.acuan.find((a) => a.kontras && golonganDari(a.kontras.jenis))?.kontras ?? null;
  const batal = dibatalkan(order.status);
  const tulis = !batal && ditugaskan;
  const { skrining } = data;

  const [isiSkrining, setIsiSkrining] = useState(() => DRAF_SKRINING.baca(order.id) !== null);
  const [isiPemberian, setIsiPemberian] = useState(() => DRAF_PEMBERIAN.baca(order.id) !== null);
  const [reaksi, setReaksi] = useState<AwalReaksi | null>(null);
  const [hapus, setHapus] = useState<SasaranHapus | null>(null);
  useKirimanTersimpan(
    { draf: DRAF_SKRINING, subjek: order.id, nama: "Skrining kontras", sesudah: () => setIsiSkrining(false) },
    (id) => id === skrining?.id,
  );
  useKirimanTersimpan(
    { draf: DRAF_PEMBERIAN, subjek: order.id, nama: "Pemberian kontras", sesudah: () => setIsiPemberian(false) },
    (id) => data.pemberian.some((p) => p.id === id),
  );

  const golonganRencana = rencana ? golonganDari(rencana.jenis) : null;
  const catatRiwayat = () => setReaksi({ pemberian: null, golongan: skrining?.isian.golongan ?? golonganRencana, zat: null });

  // Label kontras di daftar alergi dianggap terurai bila sudah ada reaksi tercatat segolongan.
  const perluRinci = data.alergi.filter((a) => a.kontras && !data.reaksi.some((r) => a.kontras!.golongan === null || r.golongan === a.kontras!.golongan));
  const alergiLain = data.alergi.filter((a) => !a.kontras);
  const basi = !!skrining && data.reaksi.some((r) => r.jenis === "Hipersensitivitas" && r.golongan === skrining.isian.golongan && r.createdAt > skrining.createdAt);
  const formSkrining = !batal && (isiSkrining || (!skrining && !!rencana && !sudahTerbit(order.status)));

  const alasanBelum = !skrining ? "Simpan skrining dulu."
    : basi ? "Nilai ulang skrining dulu."
      : skrining.keputusan !== "lanjut" ? "Keputusan skrining bukan lanjut dengan kontras."
        : !order.verifikasi ? "identitas" : null;

  return (
    <div className="@container">
      <div className="grid gap-3 @4xl:grid-cols-[minmax(0,1fr)_19rem] @4xl:gap-4">
        <div className="flex min-w-0 flex-col gap-3">
          {!ditugaskan && !batal && (
            <p className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 ring-1 ring-amber-200 ring-inset">
              <ShieldAlert aria-hidden="true" className="size-3.5 shrink-0 text-amber-600" />Anda belum ditugaskan ke Radiologi, jadi belum bisa menyimpan. Hubungi admin.
            </p>
          )}

          <Bagian
            judul="Riwayat reaksi kontras" ket="Milik pasien, terlihat di semua order radiologi."
            aksi={tulis && <Button variant="outline" size="xs" className={cn(SENTUH, "bg-white")} onClick={catatRiwayat}><History aria-hidden="true" />Catat riwayat</Button>}
          >
            <RiwayatReaksi
              reaksi={data.reaksi} perluRinci={perluRinci} tulis={tulis}
              onRinci={(a) => setReaksi({ pemberian: null, golongan: a.kontras?.golongan ?? null, zat: a.kontras?.zat ?? null })}
              onHapus={(r) => setHapus({ jenis: "reaksi", id: r.id, nama: namaZatReaksi(r), ikutAlergi: r.jenis === "Hipersensitivitas" })}
            />
          </Bagian>

          <Bagian judul="Skrining sebelum kontras">
            {formSkrining ? (
              <FormSkrining
                detail={detail} data={data} golonganRencana={golonganRencana} roster={roster} pegawaiId={pegawaiId} atasNamaAkun={atasNamaAkun} ditugaskan={ditugaskan}
                onData={onData} onRinci={catatRiwayat} onTutup={isiSkrining ? () => setIsiSkrining(false) : undefined}
              />
            ) : skrining ? (
              <SkriningTersimpan detail={detail} s={skrining} basi={basi} onUlang={tulis ? () => setIsiSkrining(true) : undefined} />
            ) : (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="flex-1 basis-60 text-xs text-slate-600">{rencana ? "Tidak diisi pada order ini." : "Pemeriksaan ini tidak berkontras. Isi hanya bila dokter memutuskan memakai kontras."}</p>
                {tulis && <Button variant="outline" size="xs" className={cn(SENTUH, "bg-white")} onClick={() => setIsiSkrining(true)}><Plus aria-hidden="true" />Isi skrining</Button>}
              </div>
            )}
          </Bagian>

          <Bagian
            judul="Pemberian dan observasi" ket="Amati pasien minimal 30 menit setelah kontras."
            aksi={tulis && !alasanBelum && !isiPemberian && <TombolCatatPemberian onClick={() => setIsiPemberian(true)} />}
          >
            <div className="flex flex-col gap-3">
              {data.pemberian.length > 0 && (
                <DaftarPemberian
                  orderId={order.id} daftar={data.pemberian} tulis={tulis} onData={onData}
                  onReaksi={(x) => setReaksi({ pemberian: x, golongan: x.golongan, zat: x.zat })}
                  onHapus={(x) => setHapus({ jenis: "pemberian", id: x.id, nama: zatDari(x.zat)?.nama ?? x.zat, ikutAlergi: false })}
                />
              )}
              {isiPemberian && skrining && !alasanBelum ? (
                <FormPemberian
                  orderId={order.id} data={data} skrining={skrining} onData={onData} onTutup={() => setIsiPemberian(false)}
                  dosisBawaan={golonganRencana === skrining.isian.golongan ? (rencana?.dosisMl ?? null) : null}
                  ruteBawaan={golonganRencana === skrining.isian.golongan && rencana ? (RUTE_KATALOG[rencana.jenis] ?? "") : ""}
                />
              ) : (alasanBelum ? !batal : data.pemberian.length === 0) && (
                <p className="text-xs text-slate-600">
                  {alasanBelum === "identitas"
                    ? <>Identitas pasien belum diverifikasi. <Button variant="link" size="xs" className="h-auto px-0" onClick={onKeIdentitas}>Verifikasi sekarang</Button></>
                    : alasanBelum ?? "Belum ada kontras yang dicatat."}
                </p>
              )}
            </div>
          </Bagian>
        </div>

        <aside aria-label="Rencana dan acuan kontras" className="flex min-w-0 flex-col gap-3">
          <RencanaKontras acuan={order.acuan} />
          <AlergiLain alergi={alergiLain} />
          <Acuan />
        </aside>
      </div>

      <ReaksiDialog awal={reaksi} orderId={order.id} tercatat={data.reaksi} onData={onData} onTutup={() => setReaksi(null)} />
      <HapusDialog sasaran={hapus} orderId={order.id} onData={onData} onTutup={() => setHapus(null)} />
    </div>
  );
}
