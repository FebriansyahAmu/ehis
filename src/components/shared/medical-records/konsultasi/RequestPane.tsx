import { useId, useState } from "react";
import { Send, X } from "lucide-react";
import { TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { cariSmf } from "@/lib/konsultasi/smf";
import { galatIsian, type GalatIsian } from "@/lib/schemas/galatIsian";
import { KonsultasiCreateInput, KonsultasiUrgency } from "@/lib/schemas/konsultasi/konsultasi";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import { isiKonsultasi, KONSULTASI_KOSONG, type IsianKonsultasi } from "./isianKonsultasi";
import { URGENCY_CONFIG } from "./konsultasiShared";
import { PilihSmf } from "./PilihSmf";
import { useKonsultan } from "./useKonsultan";

const SBAR = [
  { medan: "situation", label: "S: kondisi pasien saat ini", rows: 3 },
  { medan: "background", label: "B: riwayat, diagnosis, dan pemeriksaan (opsional)", rows: 3 },
  { medan: "assessment", label: "A: penilaian Anda (opsional)", rows: 2 },
  { medan: "recommendation", label: "R: yang diminta dari konsultan", rows: 2 },
] as const;

const URGENSI = KonsultasiUrgency.options.map((nilai) => ({ nilai, label: nilai, ket: `Dijawab ${URGENCY_CONFIG[nilai].time}` }));

const ketTujuan = (nama: string | undefined, jumlah: number | null, dituju: boolean): string => {
  if (!nama) return "Pilih SMF dulu";
  if (dituju) return `Dokter ini dan dokter SMF ${nama} bisa menerima konsultasinya`;
  if (jumlah === null) return `Kosongkan bila semua dokter SMF ${nama} boleh menerima`;
  return jumlah > 0 ? `Dikosongkan = ${jumlah} dokter SMF ${nama} bisa menerima` : `Belum ada dokter ${nama} yang akunnya bisa menjawab konsultasi. Pilih dokter yang akan menjawab.`;
};

interface Props {
  dokterPeminta: string;
  onKirim: (isi: KonsultasiCreateInput, dokter: string | null) => Promise<void>;
  onCancel: () => void;
}

export default function RequestPane({ dokterPeminta, onKirim, onCancel }: Props) {
  const uid = useId();
  const [isian, setIsian] = useState(KONSULTASI_KOSONG);
  const { smfId, dokter, urgency } = isian;
  const { daftar, kelompok, jumlahSmf } = useKonsultan(smfId);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid);
  const namaSmf = cariSmf(smfId)?.nama;

  function ubah(patch: Partial<IsianKonsultasi>) {
    setIsian((lama) => ({ ...lama, ...patch }));
    lupakanGalat("dokter" in patch || "smfId" in patch ? { ...patch, konsultanPegawaiId: null } : patch);
  }

  function simpan() {
    const isi = isiKonsultasi(isian);
    const tanpaPenjawab: GalatIsian = smfId && !dokter && jumlahSmf === 0 ? { konsultanPegawaiId: "Pilih dokter yang akan menjawab" } : {};
    void kirim({ ...tanpaPenjawab, ...galatIsian(KonsultasiCreateInput.safeParse(isi)) }, () => onKirim(isi, dokter?.nama ?? null));
  }

  return (
    <form
      noValidate
      data-accent="emerald"
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
      className="flex h-full flex-col overflow-hidden bg-white text-foreground"
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-4 py-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-slate-900">Permintaan konsultasi baru</h3>
          <p className="truncate text-xs text-slate-600">Dari {dokterPeminta}, format SBAR</p>
        </div>
        <Button type="button" variant="ghost" size="icon-xs" onClick={onCancel} className={SENTUH}>
          <X aria-hidden="true" /><span className="sr-only">Tutup</span>
        </Button>
      </header>

      <div className="@container relative min-h-0 flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 @lg:grid-cols-2">
            <div data-medan={kunciMedan(uid, "smfId")} className="min-w-0">
              <Medan id={`${uid}-smf`} label="SMF tujuan" galat={galat.smfId}>
                {(atribut) => <PilihSmf atribut={atribut} nilai={smfId} onPilih={(pilihan) => ubah({ smfId: pilihan, dokter: null })} />}
              </Medan>
            </div>
            <div data-medan={kunciMedan(uid, "konsultanPegawaiId")} className="min-w-0">
              <Medan
                id={`${uid}-dokter`}
                label={jumlahSmf === 0 && smfId ? "Dokter yang dituju" : "Dokter yang dituju (opsional)"}
                galat={galat.konsultanPegawaiId}
                ket={ketTujuan(namaSmf, jumlahSmf, dokter !== null)}
              >
                {(atribut) => (
                  <div className="flex items-center gap-1">
                    <PilihDokter
                      id={atribut.id}
                      daftar={daftar}
                      kelompok={kelompok}
                      pegawaiId={dokter?.pegawaiId ?? ""}
                      nama={dokter?.nama ?? ""}
                      salah={!!atribut["aria-invalid"]}
                      describedBy={atribut["aria-describedby"]}
                      onPilih={({ pegawaiId, nama }) => ubah({ dokter: { pegawaiId, nama } })}
                    />
                    {dokter && (
                      <Button type="button" variant="ghost" size="icon-xs" onClick={() => ubah({ dokter: null })} className={SENTUH}>
                        <X aria-hidden="true" /><span className="sr-only">Kosongkan dokter yang dituju</span>
                      </Button>
                    )}
                  </div>
                )}
              </Medan>
            </div>
          </div>

          <PilihanIsian judul="Urgensi" opsi={URGENSI} nilai={urgency} onUbah={(pilihan) => ubah({ urgency: pilihan })} kolom="grid-cols-1 @sm:grid-cols-3" />

          {SBAR.map(({ medan, label, rows }) => (
            <div key={medan} data-medan={kunciMedan(uid, medan)}>
              <Medan id={`${uid}-${medan}`} label={label} galat={galat[medan]}>
                {(atribut) => <Textarea {...atribut} rows={rows} value={isian[medan]} onChange={(e) => ubah({ [medan]: e.target.value })} className="text-xs md:text-xs" />}
              </Medan>
            </div>
          ))}
        </div>
      </div>

      <footer className="flex shrink-0 flex-col gap-2 border-t border-slate-200 px-4 py-3">
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{pesan}</p>
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="ghost" size="xs" onClick={onCancel} aria-disabled={memproses} className={SENTUH}>Batal</Button>
          <Button type="submit" size="xs" aria-disabled={memproses} className={cn(SENTUH, TOMBOL_UTAMA)}>
            {memproses ? <Spinner aria-hidden="true" /> : <Send aria-hidden="true" />}
            {memproses ? "Mengirim…" : "Kirim permintaan"}
          </Button>
        </div>
      </footer>
    </form>
  );
}
