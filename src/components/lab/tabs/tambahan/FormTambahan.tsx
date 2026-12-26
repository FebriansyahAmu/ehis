import { useId, useState } from "react";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import { KakiForm } from "@/components/shared/KakiForm";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Textarea } from "@/components/ui/textarea";
import { useAksi } from "@/hooks/useAksi";
import { CARA_MINTA, MAKS_ALASAN_TAMBAHAN, type TambahanLabBody, type TambahanLabDTO } from "@/lib/schemas/lab/tambahan";
import { TAMBAHAN_KOSONG, bodyTambahan, medanSalah, periksaTambahan, perluAlasan, tukarTes, type IsianTambahan } from "./isianTambahan";
import { PilihTes } from "./PilihTes";

const CARA = CARA_MINTA.map((nilai) => ({ nilai, label: nilai }));

interface Props {
  data: TambahanLabDTO;
  boleh: boolean;
  onMuat: () => Promise<void>;
  onBuat: (isi: TambahanLabBody) => Promise<void>;
}

export function FormTambahan({ data, boleh, onMuat, onBuat }: Props) {
  const uid = useId();
  const [isi, setIsi] = useState(TAMBAHAN_KOSONG);
  const [diperiksa, setDiperiksa] = useState(false);
  const { memproses, galat: galatSimpan, jalankan } = useAksi();

  const ubah = (perubahan: Partial<IsianTambahan>) => setIsi((lama) => ({ ...lama, ...perubahan }));
  const pilihan = data.tes.filter((t) => isi.tes.includes(t.id));
  const beralasan = perluAlasan(pilihan);
  const galat = periksaTambahan({ ...isi, tes: pilihan.map((t) => t.id) }, pilihan);
  const tampil = diperiksa ? galat : null;

  async function simpan() {
    setDiperiksa(true);
    const salah = medanSalah(galat);
    const body = bodyTambahan({ ...isi, tes: pilihan.map((t) => t.id) });
    if (salah || !body) {
      document.querySelector<HTMLElement>(`[data-medan="${uid}-${salah}"] :is(input, button, textarea)`)?.focus();
      return;
    }
    if (!(await jalankan(() => onBuat(body)))) return;
    setIsi(TAMBAHAN_KOSONG);
    setDiperiksa(false);
  }

  return (
    <form
      noValidate
      aria-label="Pemeriksaan tambahan baru"
      onSubmit={(e) => {
        e.preventDefault();
        void simpan();
      }}
      className="space-y-4"
    >
      <div data-medan={`${uid}-tes`}>
        <Medan id={`${uid}-tes`} label="Pemeriksaan" galat={tampil?.tes} ket={pilihan.length > 0 && `${pilihan.length} dipilih: ${pilihan.map((t) => t.nama).join(", ")}`}>
          {(atribut) => <PilihTes tes={data.tes} terpilih={isi.tes} atribut={atribut} onTukar={(id) => ubah({ tes: tukarTes(isi.tes, id) })} />}
        </Medan>
      </div>
      <div className="grid gap-4 @lg:grid-cols-2">
        <div data-medan={`${uid}-dokter`}>
          <Medan id={`${uid}-dokter`} label="Dokter yang meminta" galat={tampil?.dokter}>
            {(atribut) => (
              <PilihDokter
                id={atribut.id}
                daftar={{ data: data.dokter, galat: null, muat: onMuat }}
                pegawaiId={isi.dokter?.pegawaiId ?? ""}
                nama={isi.dokter?.nama ?? ""}
                salah={!!atribut["aria-invalid"]}
                describedBy={atribut["aria-describedby"]}
                onPilih={(dokter) => ubah({ dokter })}
              />
            )}
          </Medan>
        </div>
        <div data-medan={`${uid}-cara`}>
          <PilihanIsian
            judul="Cara permintaan"
            opsi={CARA}
            nilai={isi.cara}
            onUbah={(cara) => ubah({ cara })}
            galat={tampil?.cara}
            ket={isi.cara === "Telepon" ? "Bacakan ulang nama pasien dan pemeriksaannya ke dokter sebelum menutup telepon." : undefined}
            kolom="grid-cols-3"
          />
        </div>
      </div>
      {beralasan.length > 0 && (
        <div data-medan={`${uid}-alasan`}>
          <Medan
            id={`${uid}-alasan`}
            label="Kenapa sampelnya masih layak dipakai"
            galat={tampil?.alasan}
            ket={`Diminta untuk ${beralasan.map((t) => t.nama).join(", ")}`}
          >
            {(atribut) => (
              <Textarea
                {...atribut}
                rows={2}
                maxLength={MAKS_ALASAN_TAMBAHAN}
                value={isi.alasan}
                onChange={(e) => ubah({ alasan: e.target.value })}
                className="bg-white text-xs md:text-xs"
              />
            )}
          </Medan>
        </div>
      )}
      <KakiForm simpan="Buat order tambahan" galat={galatSimpan} memproses={memproses} terkunci={!boleh} />
    </form>
  );
}
