import { useId } from "react";
import { Droplets } from "lucide-react";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { Medan } from "@/components/shared/Medan";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { Input } from "@/components/ui/input";
import { useIsianBerwaktu } from "@/hooks/useIsianBerwaktu";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { kunciAsal } from "@/lib/cairan/asal";
import { BATAS_CAIRAN, type IOTipe } from "@/lib/schemas/intakeOutput/intakeOutput";
import { enterKe } from "@/lib/ui/enterLanjut";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { IsianWaktu } from "../ttv/IsianWaktu";
import { BarisVolume } from "./BarisVolume";
import { CairanBerjalan } from "./CairanBerjalan";
import {
  bisaTambah, buangBaris, cairanKosong, DRAF_CAIRAN, isiAsal, jumlahIsian, milikKategori, periksaCairan, samaIsianCairan, sesuaikanAsal, tambahBaris, ubahBaris, type IsianCairan,
} from "./isianCairan";
import { ARAH, KATEGORI, mL } from "./katalogCairan";
import { simpanCairan } from "./useCairan";
import { useCairanBerjalan } from "./useCairanBerjalan";

const keIsianBerikut = enterKe("input");

export function CatatCairan({ kunjunganId, onTutup }: { kunjunganId: string; onTutup: () => void }) {
  const id = useId();
  const { isian, berubah, lanjutan, ubah, mulaiDari, jamIsian } = useIsianBerwaktu(DRAF_CAIRAN, kunjunganId, cairanKosong(), samaIsianCairan);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(id);
  const { baris } = isian;
  const { berjalan, galat: galatBerjalan, muat } = useCairanBerjalan(kunjunganId, isian.waktu);
  const adaInfus = berjalan.obat.length > 0 || berjalan.terapi.some(({ jenis }) => jenis === "Cairan");
  const masuk = jumlahIsian(baris, "intake");
  const keluar = jumlahIsian(baris, "output");
  const ringkas = `Masuk ${mL(masuk)}, keluar ${mL(keluar)}`;

  function ubahIsian(perubahan: Partial<IsianCairan>, medan: string) {
    ubah(perubahan);
    lupakanGalat({ [medan]: true });
  }

  function mulaiUlang() {
    mulaiDari(cairanKosong());
    lupakanGalat();
  }

  function simpan() {
    const { galat: salah, isi } = periksaCairan({ ...isian, baris: sesuaikanAsal(baris, galat, berjalan.terapi) });
    void kirim(salah, async () => {
      if (!isi) return;
      const [pertama] = await simpanCairan(kunjunganId, isi, jamIsian());
      mulaiUlang();
      toast.success("Cairan tercatat", `${ringkas}, pukul ${pertama.waktu}`);
      onTutup();
    }, () => void muat());
  }

  const arah = (tipe: IOTipe) => (
    <fieldset disabled={memproses} className="min-w-0 rounded-xl bg-white p-3">
      <legend className="sr-only">Cairan {ARAH[tipe].toLowerCase()}</legend>
      <p aria-hidden="true" className="mb-2 flex items-baseline justify-between text-xs font-semibold text-slate-900 tabular-nums">
        {ARAH[tipe]}<span className="font-medium text-slate-600">{mL(tipe === "intake" ? masuk : keluar)}</span>
      </p>
      {tipe === "intake" && (
        <CairanBerjalan
          id={id}
          berjalan={berjalan}
          baris={baris}
          galat={galat}
          onIsi={(isi) => {
            ubah({ baris: isi.reduce((kini, { sumber, volume }) => isiAsal(kini, sumber, volume), [...baris]) });
            lupakanGalat(Object.fromEntries(isi.map(({ sumber }) => [kunciAsal(sumber.asal), true])));
          }}
          onBuang={(barisId) => ubahIsian({ baris: buangBaris(baris, barisId) }, barisId)}
        />
      )}
      <div className="space-y-2">
        {KATEGORI[tipe].map(({ nilai: kategori, label, jenis }) =>
          baris.filter(milikKategori(tipe, kategori)).map((satu, urutan) => (
            <BarisVolume
              key={satu.id}
              kunci={kunciMedan(id, satu.id)}
              baris={satu}
              label={kategori === "IV" && adaInfus ? `${label} lain` : label}
              jenis={jenis}
              tambahan={urutan > 0}
              galat={galat[satu.id]}
              onUbah={(perubahan) => ubahIsian({ baris: ubahBaris(baris, satu.id, perubahan) }, satu.id)}
              onTambah={bisaTambah(baris) ? () => ubah({ baris: tambahBaris(baris, { tipe, kategori }) }) : null}
              onBuang={() => ubahIsian({ baris: buangBaris(baris, satu.id) }, satu.id)}
            />
          )))}
      </div>
    </fieldset>
  );

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={Droplets}
      judul="Catat cairan"
      deskripsi="Isi volumenya saja, yang dikosongkan dilewati. Tulis 0 bila kateter atau drain sudah diperiksa dan tidak ada yang keluar."
      simpan="Simpan"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={[]}
      tombolLain={berubah && <span className="text-xs font-medium text-slate-700 tabular-nums">{ringkas}</span>}
      onSimpan={simpan}
      className="sm:max-w-4xl"
    >
      <div className="space-y-3" onKeyDown={keIsianBerikut}>
        {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Buang isian cairan?" isian={["Cairan yang belum disimpan"]} onUlang={mulaiUlang} />}
        <IsianWaktu id={id} medan="waktu" sebutan="Jam pencatatan" waktu={isian.waktu} galat={galat.waktu} onUbah={(waktu) => ubahIsian({ waktu }, "waktu")} />
        <GalatMuatan sebutan="Daftar infus yang berjalan" adaData={false} galat={galatBerjalan} onUlang={() => void muat()} />
        <div className="grid items-start gap-3 @3xl:grid-cols-2">
          {arah("intake")}
          {arah("output")}
        </div>
        <Medan id={`${id}-catatan`} label="Catatan (opsional)">
          {(atribut) => (
            <Input {...atribut} autoComplete="off" maxLength={BATAS_CAIRAN.teks} value={isian.catatan} onChange={(e) => ubah({ catatan: e.target.value })} className="h-8 bg-white text-xs md:text-xs" />
          )}
        </Medan>
      </div>
    </KerangkaDialog>
  );
}
