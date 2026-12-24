import { useId, useState } from "react";
import { MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { PilihDaftar } from "@/components/shared/PilihDaftar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { Kirim } from "@/hooks/useKirim";
import { useMuat } from "@/hooks/useMuat";
import { buatPoliAntrean, listCalonPoli, ubahPoliAntrean } from "@/lib/api/antrean/pengaturan";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import { terbaru } from "@/lib/core/daftar";
import { hanyaUbahan } from "@/lib/core/ubahan";
import type { PoliAntreanDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { DataPengaturan } from "./usePengaturan";

const PANJANG_KODE = 3;

const rapikanKode = (teks: string) => teks.replace(/[^A-Za-z]/g, "").slice(0, PANJANG_KODE).toUpperCase();
const rapikanKodeBpjs = (teks: string) => teks.replace(/[^A-Za-z0-9]/g, "").slice(0, 10).toUpperCase();

function PilihPoliklinik({
  id,
  nilai,
  galat,
  onPilih,
}: {
  id: string;
  nilai: string | null;
  galat: string | null;
  onPilih: (locationId: string) => void;
}) {
  const calon = useMuat(listCalonPoli);
  return (
    <>
      {calon.galat && (
        <GalatSederhana judul="Daftar poliklinik belum termuat" pesan={calon.galat} onUlang={() => void calon.muat()} />
      )}
      <Medan id={id} label="Poliklinik" galat={galat}>
        {(atribut) => (
          <PilihDaftar
            atribut={atribut}
            opsi={(calon.data ?? []).map((c) => ({ id: c.locationId, nama: c.nama }))}
            nilai={nilai}
            onPilih={onPilih}
            memuat={calon.memuat}
            placeholder="Pilih poliklinik"
            kosong="Semua poliklinik di Master sudah terdaftar"
          />
        )}
      </Medan>
    </>
  );
}

export function PoliDialog({
  buka,
  onBuka,
  poli,
  kirim,
}: {
  buka: boolean;
  onBuka: (buka: boolean) => void;
  poli?: PoliAntreanDTO;
  kirim: Kirim<DataPengaturan>;
}) {
  const id = useId();
  const [locationId, setLocationId] = useState(poli?.locationId ?? null);
  const [kode, setKode] = useState(poli?.kode ?? "");
  const [kodeBpjs, setKodeBpjs] = useState(poli?.kodeBpjs ?? "");
  const [aktif, setAktif] = useState(poli?.aktif ?? true);
  const [dikirim, setDikirim] = useState(false);

  const galatPoli = locationId === null ? "Pilih poliklinik" : null;
  const galatKode = kode.length === PANJANG_KODE ? null : `Kode terdiri dari ${PANJANG_KODE} huruf`;
  const galatBpjs = kodeBpjs.length === 1 ? "Kode BPJS minimal 2 karakter" : null;

  function simpan() {
    setDikirim(true);
    if (locationId === null || galatKode || galatBpjs) {
      const medan = locationId === null ? "lokasi" : galatKode ? "kode" : "bpjs";
      document.getElementById(`${id}-${medan}`)?.focus();
      return null;
    }
    const isian = { kode, kodeBpjs: kodeBpjs || null, aktif };
    return kirim(async (kini) => {
      const hasil = poli
        ? await ubahPoliAntrean(poli.id, {
            ...hanyaUbahan(poli, { ...poli, ...isian }),
            expectedVersion: terbaru(kini.poli, poli).version,
          })
        : await buatPoliAntrean({ ...isian, locationId });
      toast.success(poli ? `${hasil.nama} diperbarui` : `${hasil.nama} ditambahkan`);
    });
  }

  return (
    <DialogIsian
      buka={buka}
      onBuka={onBuka}
      judul={poli ? `Ubah ${poli.nama}` : "Tambah poli"}
      deskripsi="Kode poli tercetak di nomor antrean pasien yang menunggu di poliklinik."
      simpan={poli ? "Simpan" : "Tambah poli"}
      onSimpan={simpan}
    >
      {!poli && (
        <PilihPoliklinik
          id={`${id}-lokasi`}
          nilai={locationId}
          galat={dikirim ? galatPoli : null}
          onPilih={setLocationId}
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <Medan
          id={`${id}-kode`}
          label="Kode poli"
          galat={dikirim ? galatKode : null}
          ket={galatKode ? "3 huruf, misalnya INT" : `Nomornya ${formatNomor(kode, 1)}`}
        >
          {(atribut) => (
            <Input
              {...atribut}
              value={kode}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              onChange={(e) => setKode(rapikanKode(e.target.value))}
              className={cn(MEDAN_INPUT, "font-semibold")}
            />
          )}
        </Medan>
        <Medan
          id={`${id}-bpjs`}
          label="Kode poli BPJS"
          galat={dikirim ? galatBpjs : null}
          ket="Boleh kosong bila tidak melayani JKN"
        >
          {(atribut) => (
            <Input
              {...atribut}
              value={kodeBpjs}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              onChange={(e) => setKodeBpjs(rapikanKodeBpjs(e.target.value))}
              className={MEDAN_INPUT}
            />
          )}
        </Medan>
      </div>
      <Label htmlFor={`${id}-aktif`} className="justify-between gap-3 text-xs font-normal">
        <span>
          <span className="block font-medium">Tampil di anjungan</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground">
            Bila dimatikan, pasiennya mendaftar lewat loket admisi. Nomor polinya tetap terbit.
          </span>
        </span>
        <Switch id={`${id}-aktif`} checked={aktif} onCheckedChange={setAktif} />
      </Label>
    </DialogIsian>
  );
}
