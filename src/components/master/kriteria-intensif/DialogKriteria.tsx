import { useId, useState } from "react";
import { ClipboardPen } from "lucide-react";
import { BagianMedan } from "@/components/farmasi/klinis/BagianMedan";
import { LencanaBatas } from "@/components/intensif/kriteria/kriteriaUi";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { uuidBaru } from "@/lib/core/uuid";
import { samaIsi } from "@/lib/draf/gabungIsian";
import { tulisBatas } from "@/lib/intensif/kriteria/batas";
import { KELOMPOK_KRITERIA, LABEL_KELOMPOK, type Arah, type Kriteria } from "@/lib/intensif/kriteria/kriteria";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { PANJANG_KRITERIA } from "@/lib/schemas/master/kriteriaIntensif";
import { dariKriteria, periksaIsian, type IsianKriteria } from "./isianKriteria";
import { IsianBatas } from "./IsianBatas";

const KELOMPOK = KELOMPOK_KRITERIA.map((nilai) => ({ nilai, label: LABEL_KELOMPOK[nilai] }));

interface Props {
  ruangan: string;
  arah: Arah;
  kriteria: Kriteria | null;
  onSimpan: (kriteria: Kriteria) => Promise<void>;
  onTutup: () => void;
}

export function DialogKriteria({ ruangan, arah, kriteria, onSimpan, onTutup }: Props) {
  const uid = useId();
  const [kode] = useState(() => kriteria?.id ?? uuidBaru());
  const [awal] = useState(() => dariKriteria(kriteria));
  const [isian, setIsian] = useState(awal);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid);
  const hasil = periksaIsian(isian, kode);
  const pratinjau = hasil.data?.batas ? tulisBatas(hasil.data.batas) : null;

  function ubah(patch: Partial<IsianKriteria>) {
    setIsian((lama) => ({ ...lama, ...patch }));
    lupakanGalat(Object.fromEntries(Object.keys(patch).flatMap((k) => [[k, ""], [`batas.${k}`, ""]])));
  }

  const simpan = () => kirim(galatIsian(hasil), async () => {
    if (!hasil.data) return;
    await onSimpan(hasil.data);
    onTutup();
  });

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={ClipboardPen}
      judul={kriteria ? "Ubah kriteria" : "Tambah kriteria"}
      deskripsi={`Kriteria ${arah.toLowerCase()} ${ruangan}, disimpan ke draf`}
      simpan={kriteria ? "Simpan perubahan" : "Tambah kriteria"}
      memproses={memproses}
      galat={pesan}
      belumDisimpan={samaIsi(isian, awal) ? [] : [kriteria ? "Perubahan kriteria" : "Kriteria baru"]}
      onSimpan={() => void simpan()}
      className="sm:max-w-xl"
    >
      <div className="flex flex-col gap-4">
        <BagianMedan awalan={uid} medan="kelompok">
          <PilihanIsian judul="Kelompok" opsi={KELOMPOK} nilai={isian.kelompok} onUbah={(kelompok) => ubah({ kelompok })} galat={galat.kelompok} kolom="grid-cols-1 @xs:grid-cols-2 @md:grid-cols-3" />
        </BagianMedan>
        <BagianMedan awalan={uid} medan="teks">
          <Medan id={`${uid}-teks`} label="Kriteria" galat={galat.teks} ket="Kalimat ini yang dibaca petugas di rekam medis">
            {(atribut) => (
              <Textarea {...atribut} rows={2} maxLength={PANJANG_KRITERIA.teks} value={isian.teks} onChange={(e) => ubah({ teks: e.target.value })} className="min-h-14 bg-white md:text-xs" />
            )}
          </Medan>
        </BagianMedan>
        <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200/80 ring-inset">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Label htmlFor={`${uid}-otomatis`} className="text-xs">Periksa dari data pasien</Label>
              <p id={`${uid}-otomatis-ket`} className="mt-1 text-[11px]/relaxed text-muted-foreground">
                {isian.otomatis ? "Rekam medis mengusulkan jawabannya dari nilai terakhir, petugas yang memutuskan." : "Petugas menilai kriteria ini sendiri."}
              </p>
            </div>
            <Switch id={`${uid}-otomatis`} aria-describedby={`${uid}-otomatis-ket`} checked={isian.otomatis} onCheckedChange={(otomatis) => ubah({ otomatis })} className="mt-0.5" />
          </div>
          {isian.otomatis && <IsianBatas awalan={uid} isian={isian} galat={galat} onUbah={ubah} />}
          {isian.otomatis && (
            <p role="status" className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
              {pratinjau ? <>Terpenuhi bila <LencanaBatas batas={pratinjau} /></> : "Lengkapi data dan nilainya untuk melihat syaratnya"}
            </p>
          )}
        </div>
        <BagianMedan awalan={uid} medan="sumber">
          <Medan id={`${uid}-sumber`} label="Sumber (boleh kosong)" galat={galat.sumber} ket="Misalnya SCCM 2016, atau kesepakatan tim ruangan">
            {(atribut) => <Input {...atribut} maxLength={PANJANG_KRITERIA.sumber} value={isian.sumber} onChange={(e) => ubah({ sumber: e.target.value })} className="h-8 bg-white md:text-xs" />}
          </Medan>
        </BagianMedan>
      </div>
    </KerangkaDialog>
  );
}
