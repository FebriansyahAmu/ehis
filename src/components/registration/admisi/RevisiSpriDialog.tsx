import { useId, useState } from "react";
import { ArrowRight, FilePen, RotateCw } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAksi } from "@/hooks/useAksi";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { ApiError } from "@/lib/api/client";
import { editSpri, type SpriDTO } from "@/lib/api/spri/spri";
import { pasangPerubahan, samaIsi } from "@/lib/draf/gabungIsian";
import { EditSpriInput, SpriJenisPerawatan } from "@/lib/schemas/disposisi/disposisi";
import { galatIsian } from "@/lib/schemas/galatIsian";
import {
  dariSpri, keRevisi, peringatanDpjp, perubahanSpri, tujuanSpri, type IsianRevisi, type PerubahanSpri,
} from "@/lib/spri/revisiSpri";
import { localYmd } from "@/lib/time/localTime";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { useDokterSpri } from "./useDokterSpri";

const JENIS = SpriJenisPerawatan.options.map((nilai) => ({ nilai, label: nilai }));
const BAGIAN = "flex min-w-0 flex-col gap-4 rounded-xl bg-white p-4";
const TEKS = "min-h-16 bg-white text-base md:text-xs";

function DaftarPerubahan({ perubahan }: { perubahan: readonly PerubahanSpri[] }) {
  return (
    <section aria-labelledby="perubahan-spri" className={BAGIAN}>
      <h3 id="perubahan-spri" className="text-xs font-semibold text-slate-900">Yang berubah</h3>
      {perubahan.length === 0 ? (
        <p className="text-xs text-slate-600">Belum ada yang diubah.</p>
      ) : (
        <dl className="grid gap-x-4 gap-y-2 text-xs @md:grid-cols-[auto_minmax(0,1fr)]">
          {perubahan.map(({ medan, dari, ke }) => (
            <div key={medan} className="contents">
              <dt className="text-slate-600">{medan}</dt>
              <dd className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-slate-900">
                {ke === undefined ? "Diubah" : (
                  <>
                    <span className="text-slate-600">{dari}</span>
                    <ArrowRight aria-label="menjadi" className="size-3 shrink-0 text-slate-500" />
                    <span className="font-medium">{ke}</span>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export function RevisiSpriDialog({ spri, onTutup, onTersimpan, onMuatTerbaru }: {
  spri: SpriDTO;
  onTutup: () => void;
  onTersimpan: () => void;
  onMuatTerbaru: () => Promise<void>;
}) {
  const id = useId();
  const hariIni = localYmd(new Date());
  const terbaru = dariSpri(spri);
  const [draf, setDraf] = useState({ dasar: terbaru, isian: terbaru });
  const [versiBasi, setVersiBasi] = useState<number | null>(null);
  const { semua, aktif, pilihan } = useDokterSpri(spri.dpjpPegawaiId);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id);
  const penyegaran = useAksi();
  const isian = pasangPerubahan(draf, terbaru);

  const dokter = aktif?.find((d) => d.pegawaiId === isian.dpjpPegawaiId);
  const tujuan = tujuanSpri(spri, dokter);
  const perubahan = perubahanSpri(spri, isian, tujuan);

  function ubah(patch: Partial<IsianRevisi>) {
    setDraf({ dasar: terbaru, isian: { ...isian, ...patch } });
    lupakanGalat(patch);
    penyegaran.lupakanGalat();
  }

  async function simpan() {
    await editSpri(spri.id, keRevisi(isian, spri.version));
    toast.success("SPRI diperbarui", spri.namaPasien);
    onTersimpan();
  }

  function kirimRevisi() {
    penyegaran.lupakanGalat();
    void kirim(
      galatIsian(EditSpriInput.safeParse(keRevisi(isian, spri.version))),
      simpan,
      (e) => setVersiBasi(e instanceof ApiError && e.code === "CONFLICT_VERSION" ? spri.version : null),
    );
  }

  async function muatTerbaru() {
    if (await penyegaran.jalankan(onMuatTerbaru)) lupakanGalat();
  }

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={FilePen}
      judul="Revisi SPRI"
      deskripsi={`${spri.namaPasien} · No. RM ${spri.noRM} · ${spri.noReferensi ? `No. referensi ${spri.noReferensi}` : "Belum ada No. referensi"}`}
      simpan="Simpan revisi"
      siap={perubahan.length > 0 && !penyegaran.memproses}
      memproses={memproses}
      galat={penyegaran.galat ?? pesan}
      belumDisimpan={samaIsi(isian, terbaru) ? [] : ["Perubahan SPRI"]}
      onSimpan={kirimRevisi}
      tombolLain={versiBasi === spri.version && (
        <Button type="button" variant="outline" size="xs" onClick={() => void muatTerbaru()} aria-disabled={penyegaran.memproses} className={SENTUH}>
          {penyegaran.memproses ? <Spinner aria-hidden="true" /> : <RotateCw aria-hidden="true" />}
          {penyegaran.memproses ? "Memuat…" : "Muat data terbaru"}
        </Button>
      )}
      className="sm:max-w-xl"
    >
      <div className="flex flex-col gap-3">
        {spri.noReferensi && (
          <Catatan className="bg-sky-50 text-sky-950">
            Perubahan dikirim ke BPJS lebih dulu. Bila BPJS menolak, SPRI ini tidak berubah.
          </Catatan>
        )}

        <div className={BAGIAN}>
          <div data-medan={kunciMedan(id, "dpjpPegawaiId")} className="flex flex-col gap-2">
            <Medan
              id={`${id}-dpjp`}
              label="DPJP rawat inap"
              galat={galat.dpjpPegawaiId}
              ket={`Poli tujuan: ${tujuan.poli ?? "belum ada"}`}
            >
              {(atribut) => (
                <PilihDokter
                  id={atribut.id}
                  daftar={pilihan}
                  pegawaiId={isian.dpjpPegawaiId}
                  nama={tujuan.dpjp}
                  onPilih={({ pegawaiId }) => ubah({ dpjpPegawaiId: pegawaiId })}
                  salah={Boolean(atribut["aria-invalid"])}
                  describedBy={atribut["aria-describedby"]}
                />
              )}
            </Medan>
            {peringatanDpjp(spri, isian, tujuan, semua).map((isi) => <Catatan key={isi} nada="amber">{isi}</Catatan>)}
          </div>

          <div data-medan={kunciMedan(id, "tglRencanaRawat")}>
            <Medan
              id={`${id}-tanggal`}
              label="Tanggal rencana rawat"
              galat={galat.tglRencanaRawat}
              ket={isian.tglRencanaRawat < hariIni ? "Tanggal ini sudah lewat." : undefined}
            >
              {(atribut) => (
                <PilihTanggal
                  id={atribut.id}
                  value={isian.tglRencanaRawat}
                  onChange={(tglRencanaRawat) => ubah({ tglRencanaRawat })}
                  min={hariIni}
                  hariIni={hariIni}
                  invalid={atribut["aria-invalid"]}
                  describedBy={atribut["aria-describedby"]}
                  className="w-full sm:w-60"
                />
              )}
            </Medan>
          </div>

          <div data-medan={kunciMedan(id, "jenisPerawatan")}>
            <PilihanIsian
              judul="Jenis perawatan"
              opsi={JENIS}
              nilai={isian.jenisPerawatan}
              onUbah={(jenisPerawatan) => ubah({ jenisPerawatan })}
              galat={galat.jenisPerawatan}
              kolom="grid-cols-1 @sm:grid-cols-2 @lg:grid-cols-3"
            />
          </div>
        </div>

        <div className={BAGIAN}>
          <div data-medan={kunciMedan(id, "indikasi")}>
            <Medan id={`${id}-indikasi`} label="Indikasi rawat inap" galat={galat.indikasi}>
              {(atribut) => (
                <Textarea
                  {...atribut}
                  value={isian.indikasi}
                  onChange={(e) => ubah({ indikasi: e.target.value })}
                  maxLength={2000}
                  className={TEKS}
                />
              )}
            </Medan>
          </div>
          <div data-medan={kunciMedan(id, "keterangan")}>
            <Medan id={`${id}-keterangan`} label="Keterangan (boleh kosong)" galat={galat.keterangan}>
              {(atribut) => (
                <Textarea
                  {...atribut}
                  value={isian.keterangan}
                  onChange={(e) => ubah({ keterangan: e.target.value })}
                  maxLength={2000}
                  className={TEKS}
                />
              )}
            </Medan>
          </div>
        </div>

        <DaftarPerubahan perubahan={perubahan} />
      </div>
    </KerangkaDialog>
  );
}
