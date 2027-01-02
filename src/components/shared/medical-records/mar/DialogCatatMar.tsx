import { useCallback, useId, useState } from "react";
import { Ban, ShieldAlert } from "lucide-react";
import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { KonfirmasiPetugasKedua } from "@/components/shared/petugas/KonfirmasiPetugasKedua";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useBuktiPetugas } from "@/hooks/useBuktiPetugas";
import type { MarEntryDTO, MarEntryInput, MarObatDTO } from "@/lib/api/mar/mar";
import { galatVolume } from "@/lib/cairan/volume";
import { kunciDosis, type JadwalMar } from "@/lib/mar/jadwalMar";
import { batchLewat, dariRuangan, galatPemakaian, keperluanPetugasKedua, obatTerpakai, perluJumlah } from "@/lib/mar/sisaObat";
import { LABEL_SUMBER, SUMBER_OBAT, type SumberObat } from "@/lib/mar/sumberObat";
import { lewatVena } from "@/lib/obat/lewatVena";
import { MarStatus } from "@/lib/schemas/mar/mar";
import type { Dinas } from "@/lib/shift/jamShift";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { cn } from "@/lib/ui/utils";
import { galatBuang, sisaAwal, toSisa } from "./isianSisa";
import { IsianSisaObat } from "./IsianSisaObat";
import { galatTempat, pilihanTempat, tempatAwal, toTempat } from "./isianTempat";
import { IsianTempatObat } from "./IsianTempatObat";
import { IsianVolumeObat } from "./IsianVolumeObat";
import { konfirmasiVerifikator, muatVerifikator, STATUS_MAR, tulisAkhir, tulisWaktu } from "./marShared";
import { ingatTempat, useTempatObat } from "./useTempatObat";

const OPSI_STATUS = MarStatus.options.map((nilai) => ({ nilai, label: STATUS_MAR[nilai].label }));
const GALAT_URUT = ["status", "jam", "sisa", "buang", "cara", "sumber", "tempat", "batch", "batchLain", "jumlah", "volume", "petugas", "catatan"] as const;
const OPSI_SUMBER = SUMBER_OBAT.map((nilai) => ({ nilai, label: LABEL_SUMBER[nilai] }));

export interface SasaranCatat {
  obat: MarObatDTO;
  dinas: Dinas;
  jadwal: string | null;
  entri?: MarEntryDTO;
}

export function DialogCatatMar({
  kunjunganId, sasaran: { dinas, jadwal, entri }, obat, aturan, kini, perawat, onCatat, onTutup,
}: {
  kunjunganId: string;
  sasaran: SasaranCatat;
  obat: MarObatDTO;
  aturan: JadwalMar;
  kini: string;
  perawat: string;
  onCatat: (isian: MarEntryInput) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const { dosisBerakhir, galatBerakhir, galatWaktu, peringatanWaktu, perluSumber, rentangShift, waktuNyata } = aturan;
  const [jamBuka] = useState(() => kini.slice(11));
  const [status, setStatus] = useState<MarStatus>(entri?.status ?? "Diberikan");
  const [waktu, setWaktu] = useState(entri?.waktuPemberian ?? (kini <= rentangShift(dinas).akhir ? jamBuka : jadwal ?? ""));
  const [sumber, setSumber] = useState((entri?.sumberObat ?? null) as SumberObat | null);
  const [jumlah, setJumlah] = useState(String(entri?.jumlah ?? 1));
  const [isianTempat, setIsianTempat] = useState(() => tempatAwal(entri));
  const [sisa, setSisa] = useState(() => sisaAwal(entri?.sisa));
  const [volume, setVolume] = useState(entri?.volume === undefined ? "" : String(entri.volume));
  const [catatan, setCatatan] = useState(entri?.catatan ?? "");
  const [diperiksa, setDiperiksa] = useState(false);
  const ambilVerifikator = useCallback((signal: AbortSignal) => muatVerifikator(kunjunganId, signal), [kunjunganId]);

  const diberikan = status === "Diberikan";
  const dosis = { ...dinas, resepItemId: obat.id, jadwal: jadwal ?? (diberikan ? waktu : jamBuka) };
  const { bukti, catat: catatBukti } = useBuktiPetugas(kunciDosis(dosis));
  const terpakai = { status, sisa: obat.narkotika ? toSisa(sisa, diberikan) : undefined };
  const tanpaSerah = obatTerpakai(terpakai) && !!waktu && perluSumber(obat, dinas, diberikan ? waktu : dosis.jadwal);
  const pemberian = {
    ...dosis,
    ...terpakai,
    waktuPemberian: diberikan ? waktu : undefined,
    sumberObat: tanpaSerah && sumber ? sumber : undefined,
    catatan: catatan.trim() || undefined,
    menggantikan: entri?.id,
  };
  const pakaiVolume = diberikan && lewatVena(obat.rute);
  const pakaiJumlah = perluJumlah(pemberian);
  const dijaga = obat.isHAM || obat.narkotika;
  const { tempat: daftarTempat, terakhir, ...muatanTempat } = useTempatObat(kunjunganId, obat.id, tanpaSerah && dariRuangan(sumber ?? undefined));
  const tempat = pilihanTempat(isianTempat, daftarTempat, { sumber, terakhir: terakhir[sumber ?? ""], dijaga, entri });
  const isian: MarEntryInput = {
    ...pemberian,
    ...(pakaiJumlah ? toTempat(tempat, isianTempat, entri?.batch) : {}),
    jumlah: pakaiJumlah && Number(jumlah) > 0 ? Number(jumlah) : undefined,
    volume: pakaiVolume && volume ? Number(volume) : undefined,
    volumeTerbaca: entri?.volume,
  };
  const keperluan = keperluanPetugasKedua(isian, obat);
  const peringatan = waktu && peringatanWaktu(dinas, waktu, obat);

  const galatAkhir = galatBerakhir(isian, obat);
  const terlanjur = diberikan && (galatBerakhir({ ...isian, catatan: undefined }, obat) !== null || batchLewat(isian));
  const pemakaian = galatPemakaian(isian, obat);
  const galatPilihan = pakaiJumlah ? galatTempat(tempat, isianTempat) : null;
  const buang = galatBuang(sisa);
  const galat: Record<(typeof GALAT_URUT)[number], string | null> = {
    status: diberikan ? null : galatAkhir,
    jam: diberikan ? galatWaktu(dinas, waktu, kini) : null,
    sumber: tanpaSerah && !sumber ? "Pilih dari mana obatnya diambil" : null,
    tempat: pakaiJumlah && muatanTempat.memuat ? "Tunggu daftar trolinya selesai dimuat" : galatPilihan?.tempat ?? null,
    batch: galatPilihan?.batchLain ? null : pemakaian.batch,
    batchLain: galatPilihan?.batchLain ?? null,
    jumlah: pemakaian.jumlah,
    volume: isian.volume === undefined ? null : galatVolume("IV", isian.volume),
    sisa: pemakaian.sisa,
    buang: obat.narkotika ? buang.jumlah : null,
    cara: obat.narkotika ? buang.cara : null,
    petugas: keperluan && !bukti ? "Petugas kedua belum mengonfirmasi" : null,
    catatan: (diberikan ? galatAkhir : null) ?? pemakaian.catatan,
  };
  const tampil = (medan: keyof typeof galat) => (diperiksa ? galat[medan] : null);

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const kurang = GALAT_URUT.find((medan) => galat[medan]);
    if (kurang) {
      fokusIsian(`${uid}-${kurang}`);
      return null;
    }
    if (isian.sumberObat && isian.tempatId) ingatTempat(isian.sumberObat, isian.tempatId);
    return onCatat({ ...isian, buktiPetugas: keperluan ? bukti?.bukti : undefined }).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={obat.namaObat}
      deskripsi={[obat.dosis, obat.rute, obat.signa, jadwal && `Jadwal ${tulisWaktu(waktuNyata(dinas, jadwal))}`].filter(Boolean).join(" · ")}
      simpan="Simpan"
      onSimpan={simpan}
    >
      {obat.akhir && (
        <p className="flex items-start gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs/relaxed text-slate-800">
          <Ban aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            {tulisAkhir(obat.akhir)}.
            {jadwal && dosisBerakhir(obat, dinas, jadwal) && " Jangan diberikan lagi. Catat dosis ini hanya bila obatnya sudah terlanjur diberikan."}
          </span>
        </p>
      )}
      <div id={`${uid}-status`}>
        <PilihanIsian judul="Status pemberian" opsi={OPSI_STATUS} nilai={status} onUbah={setStatus} galat={tampil("status")} />
      </div>
      {diberikan && (
        <Medan
          id={`${uid}-jam`}
          label="Jam pemberian"
          galat={tampil("jam")}
          ket={waktu && (
            <span className={cn("tabular-nums", peringatan && "font-medium text-amber-800")}>
              Tercatat {tulisWaktu(waktuNyata(dinas, waktu))}{peringatan && `, ${peringatan}`}
            </span>
          )}
        >
          {(atribut) => (
            <Input {...atribut} type="time" value={waktu} onChange={(e) => setWaktu(e.target.value)} className="h-8 w-32 text-xs tabular-nums md:text-xs" />
          )}
        </Medan>
      )}
      {obat.narkotika && (
        <IsianSisaObat
          id={uid}
          nilai={sisa}
          onUbah={setSisa}
          diberikan={diberikan}
          satuanObat={obat.satuan}
          galatJenis={tampil("sisa")}
          galat={{ jumlah: tampil("buang"), cara: tampil("cara") }}
        />
      )}
      {tanpaSerah && (
        <div id={`${uid}-sumber`}>
          <PilihanIsian
            judul="Obat diambil dari"
            opsi={OPSI_SUMBER}
            nilai={sumber}
            onUbah={(s) => { setSumber(s); setIsianTempat(tempatAwal(s === entri?.sumberObat ? entri : undefined)); }}
            galat={tampil("sumber")}
            ket="Pada jam itu Farmasi belum menyerahkan obat ini"
            kolom="grid-cols-1 sm:grid-cols-3"
          />
        </div>
      )}
      {pakaiJumlah && (
        <IsianTempatObat
          id={uid}
          isian={isianTempat}
          pilihan={tempat}
          onUbah={setIsianTempat}
          dijaga={dijaga}
          satuan={obat.satuan}
          tanggal={dinas.tanggal}
          asal={entri?.batch}
          galat={{ tempat: tampil("tempat"), batch: tampil("batch"), batchLain: tampil("batchLain") }}
          memuat={muatanTempat.memuat}
          galatMuat={muatanTempat.galat}
          onUlang={() => void muatanTempat.muat()}
        />
      )}
      {pakaiJumlah && (
        <Medan
          id={`${uid}-jumlah`}
          label={`Jumlah yang diambil (${obat.satuan})`}
          galat={tampil("jumlah")}
          ket="Farmasi mengisi kembali troli dan tagihan dihitung dari jumlah ini"
        >
          {(atribut) => <div className="w-36"><InputAngka {...atribut} label="jumlah yang diambil" min={1} value={jumlah} onChange={setJumlah} /></div>}
        </Medan>
      )}
      {pakaiVolume && <IsianVolumeObat id={`${uid}-volume`} volume={volume} galat={tampil("volume")} onUbah={setVolume} />}
      {obat.isHAM && diberikan && (
        <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900">
          <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            <strong className="font-semibold">Obat High Alert, dicek dua orang.</strong> Masing-masing memeriksa sendiri pasien, obat, hitungan
            dosis, rute, dan kecepatan pompa, lalu mencocokkan hasilnya.
          </span>
        </p>
      )}
      {keperluan && (
        <KonfirmasiPetugasKedua
          id={`${uid}-petugas`}
          label="Petugas kedua"
          ket={`Untuk ${keperluan}`}
          kosong="Belum ada petugas lain yang punya akun aktif"
          galat={tampil("petugas")}
          ambil={ambilVerifikator}
          konfirmasi={(input) => konfirmasiVerifikator(kunjunganId, { ...input, ...dosis })}
          bukti={bukti}
          onBukti={catatBukti}
        />
      )}
      <Medan
        id={`${uid}-catatan`}
        label={terlanjur ? "Catatan kejadian" : diberikan ? "Catatan (opsional)" : "Alasan (opsional)"}
        galat={tampil("catatan")}
      >
        {(atribut) => (
          <Textarea {...atribut} rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="min-h-14 text-xs md:text-xs" />
        )}
      </Medan>
      <p className="text-[11px] text-muted-foreground">Dicatat atas nama {perawat}</p>
    </DialogIsian>
  );
}
