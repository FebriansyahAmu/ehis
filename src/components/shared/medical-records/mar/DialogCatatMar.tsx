import { useCallback, useId, useState } from "react";
import { Ban, ShieldAlert } from "lucide-react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { PilihPetugasKedua } from "@/components/shared/petugas/PilihPetugasKedua";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { MarEntryDTO, MarEntryInput, MarObatDTO } from "@/lib/api/mar/mar";
import {
  dosisBerakhir, galatBerakhir, galatWaktu, peringatanWaktu, perluSumber, rentangShift, waktuNyata, type Dinas,
} from "@/lib/mar/jadwalMar";
import { LABEL_SUMBER, SUMBER_OBAT, type SumberObat } from "@/lib/mar/sumberObat";
import { MarStatus } from "@/lib/schemas/mar/mar";
import { cn } from "@/lib/ui/utils";
import { muatVerifikator, STATUS_MAR, tulisAkhir, tulisWaktu } from "./marShared";
import { PilihanMar } from "./PilihanMar";

const OPSI_STATUS = MarStatus.options.map((nilai) => ({ nilai, label: STATUS_MAR[nilai].label }));
const GALAT_URUT = ["status", "jam", "sumber", "verifikator", "catatan"] as const;
const OPSI_SUMBER = SUMBER_OBAT.map((nilai) => ({ nilai, label: LABEL_SUMBER[nilai] }));

export interface SasaranCatat {
  obat: MarObatDTO;
  dinas: Dinas;
  jadwal: string | null;
  entri?: MarEntryDTO;
}

export function DialogCatatMar({
  kunjunganId, sasaran: { dinas, jadwal, entri }, obat, kini, perawat, onCatat, onTutup,
}: {
  kunjunganId: string;
  sasaran: SasaranCatat;
  obat: MarObatDTO;
  kini: string;
  perawat: string;
  onCatat: (isian: MarEntryInput) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const jamKini = kini.slice(11);
  const [status, setStatus] = useState<MarStatus>(entri?.status ?? "Diberikan");
  const [waktu, setWaktu] = useState(entri?.waktuPemberian ?? (kini <= rentangShift(dinas).akhir ? jamKini : jadwal ?? ""));
  const [sumber, setSumber] = useState((entri?.sumberObat ?? null) as SumberObat | null);
  const [verifikatorId, setVerifikatorId] = useState(entri?.perawat2Id ?? "");
  const [catatan, setCatatan] = useState(entri?.catatan ?? "");
  const [diperiksa, setDiperiksa] = useState(false);
  const ambilVerifikator = useCallback((signal: AbortSignal) => muatVerifikator(kunjunganId, signal), [kunjunganId]);

  const diberikan = status === "Diberikan";
  const pemberian = {
    ...dinas,
    jadwal: jadwal ?? (diberikan ? waktu : jamKini),
    status,
    waktuPemberian: diberikan ? waktu : undefined,
    catatan: catatan.trim() || undefined,
    menggantikan: entri?.id,
  };
  const tanpaSerah = diberikan && !!waktu && perluSumber(obat, dinas, waktu);
  const perluVerifikator = obat.isHAM && diberikan;
  const peringatan = waktu && peringatanWaktu(dinas, waktu, obat);

  const galatAkhir = galatBerakhir(pemberian, obat);
  const terlanjur = diberikan && galatBerakhir({ ...pemberian, catatan: undefined }, obat) !== null;
  const galatJam = diberikan ? galatWaktu(dinas, waktu, kini) : null;
  const galatStatus = diberikan ? null : galatAkhir;
  const galatCatatan = diberikan ? galatAkhir : null;
  const galatSumber = tanpaSerah && !sumber ? "Pilih dari mana obatnya diambil" : null;
  const galatVerifikator = perluVerifikator && !verifikatorId ? "Pilih verifikator kedua" : null;
  const galat = { status: galatStatus, jam: galatJam, sumber: galatSumber, verifikator: galatVerifikator, catatan: galatCatatan };

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const kurang = GALAT_URUT.find((medan) => galat[medan]);
    if (kurang) {
      const bagian = document.getElementById(`${uid}-${kurang}`);
      (bagian?.querySelector<HTMLElement>('[role="radio"]') ?? bagian)?.focus();
      return null;
    }
    return onCatat({
      ...pemberian,
      resepItemId: obat.id,
      sumberObat: tanpaSerah && sumber ? sumber : undefined,
      verifikatorId: perluVerifikator ? verifikatorId : undefined,
    }).then(() => null, pesanGalat);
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
        <PilihanMar judul="Status pemberian" opsi={OPSI_STATUS} nilai={status} onUbah={setStatus} galat={diperiksa ? galatStatus : null} />
      </div>
      {diberikan && (
        <Medan
          id={`${uid}-jam`}
          label="Jam pemberian"
          galat={diperiksa ? galatJam : null}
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
      {tanpaSerah && (
        <div id={`${uid}-sumber`}>
          <PilihanMar
            judul="Obat diambil dari"
            opsi={OPSI_SUMBER}
            nilai={sumber}
            onUbah={setSumber}
            galat={diperiksa ? galatSumber : null}
            ket="Pada jam itu Farmasi belum menyerahkan obat ini"
            kolom="grid-cols-1 sm:grid-cols-3"
          />
        </div>
      )}
      {perluVerifikator && (
        <>
          <p className="flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900">
            <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              <strong className="font-semibold">Obat High Alert, dicek dua orang.</strong> Masing-masing memeriksa sendiri pasien, obat, hitungan
              dosis, rute, dan kecepatan pompa, lalu mencocokkan hasilnya.
            </span>
          </p>
          <PilihPetugasKedua
            id={`${uid}-verifikator`}
            label="Verifikator kedua"
            ket="Petugas lain yang ikut memeriksa obatnya"
            kosong="Belum ada petugas lain yang terdaftar aktif"
            galat={diperiksa ? galatVerifikator : null}
            nilai={verifikatorId}
            ambil={ambilVerifikator}
            onPilih={setVerifikatorId}
          />
        </>
      )}
      <Medan
        id={`${uid}-catatan`}
        label={terlanjur ? "Catatan kejadian" : diberikan ? "Catatan (opsional)" : "Alasan (opsional)"}
        galat={diperiksa ? galatCatatan : null}
      >
        {(atribut) => (
          <Textarea {...atribut} rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} className="min-h-14 text-xs md:text-xs" />
        )}
      </Medan>
      <p className="text-[11px] text-muted-foreground">Dicatat atas nama {perawat}</p>
    </DialogIsian>
  );
}
