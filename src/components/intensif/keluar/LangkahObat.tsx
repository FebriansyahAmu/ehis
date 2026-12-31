import { useId } from "react";
import { Catatan, TOMBOL_UTAMA } from "@/components/antrean/shared/antreanUi";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { useSalinKeResep } from "@/components/shared/resep/useSalinKeResep";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { putuskanKeluarIntensif } from "@/lib/api/intensif/keluar";
import { kirimPasti, perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import { MAKS_CATATAN, type KeluarIntensifDTO } from "@/lib/schemas/intensif/keluar";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { BarisAlat } from "./BarisAlat";
import { BarisObat } from "./BarisObat";
import { alatDilanjutkan, bodyKeluar, DRAF_KEPUTUSAN, ISIAN_KOSONG, keputusanObat, periksaKeluar, type IsianKeluar } from "./isianKeluar";
import { RingkasTerapi } from "./RingkasTerapi";
import type { BukaTab } from "./tabTujuan";

interface Props {
  kunjunganId: string;
  state: KeluarIntensifDTO;
  onTersimpan: () => Promise<void>;
  onMuatUlang: () => Promise<void>;
  onBukaTab: BukaTab;
}

export function LangkahObat(props: Props) {
  const { obat, alat, dihentikan, bisaMemutuskan } = props.state;
  const kosong = obat.length + alat.length === 0;
  if (!bisaMemutuskan || kosong) {
    return (
      <div className="flex flex-col gap-3 p-4">
        {!kosong && <Catatan>Obat, infus, dan alat diputuskan oleh dokter memakai akunnya sendiri.</Catatan>}
        <RingkasTerapi terapi={{ obat, alat, dihentikan }} />
      </div>
    );
  }
  return <FormObat {...props} />;
}

function FormObat({ kunjunganId, state, onTersimpan, onMuatUlang, onBukaTab }: Props) {
  const uid = useId();
  const salin = useSalinKeResep(kunjunganId);
  const { isian, berubah, lanjutan, atur, mulaiDari } = useIsianDraf(DRAF_KEPUTUSAN, kunjunganId, ISIAN_KOSONG);
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid, pesanKirim);
  const { obat, alat, dihentikan } = state;

  function ubah(medan: string, perbarui: (kini: IsianKeluar) => IsianKeluar) {
    atur(perbarui);
    lupakanGalat({ [medan]: null });
  }

  function mulaiUlang() {
    mulaiDari(ISIAN_KOSONG);
    lupakanGalat();
  }

  function simpan() {
    void kirim(periksaKeluar(state, isian), async () => {
      await kirimPasti(`keluar-intensif:${kunjunganId}`, bodyKeluar(state, isian), (isi, id) => putuskanKeluarIntensif(kunjunganId, isi, id));
      mulaiUlang();
      toast.success("Keputusan obat dan alat disimpan");
      await onTersimpan();
    }, (e) => {
      if (perluMuatUlang(e)) void onMuatUlang();
    });
  }

  return (
    <form
      noValidate
      aria-label="Keputusan obat, infus, dan alat"
      onSubmit={(e) => {
        e.preventDefault();
        simpan();
      }}
      className="flex flex-col gap-3 p-4"
    >
      {lanjutan && <LanjutanDraf pada={lanjutan.pada} judulBuang="Kosongkan keputusan ini?" isian={[DRAF_KEPUTUSAN.nama]} onUlang={mulaiUlang} />}
      <p className="text-xs/relaxed text-slate-700">Obat yang ditunda atau berhenti langsung tidak diminta lagi di MAR. Untuk mengganti dosis, pilih Sesuaikan dosis lalu kirim resep barunya.</p>
      <div className="divide-y divide-slate-100 border-y border-slate-100">
        {obat.map((o) => (
          <BarisObat
            key={o.id}
            awalan={uid}
            obat={o}
            nilai={keputusanObat(isian, o)}
            galat={galat[o.id]}
            onUbah={(nilai) => ubah(o.id, (kini) => ({ ...kini, obat: { ...kini.obat, [o.id]: nilai } }))}
            onSesuaikan={async () => {
              await salin(o.id);
              onBukaTab("resep");
            }}
          />
        ))}
        {alat.map((a) => (
          <BarisAlat
            key={a.id}
            awalan={uid}
            alat={a}
            dilanjutkan={alatDilanjutkan(isian, a)}
            galat={galat[a.id]}
            onUbah={(dilanjutkan) => ubah(a.id, (kini) => ({ ...kini, alat: { ...kini.alat, [a.id]: dilanjutkan } }))}
            onHentikan={() => onBukaTab(a.jenis === "Ventilator" ? "ventilator" : "terapi")}
          />
        ))}
      </div>
      {dihentikan.length > 0 && (
        <section aria-label="Sudah ditunda atau berhenti">
          <h4 className="text-[11px] font-medium text-slate-600">Sudah ditunda atau berhenti</h4>
          <RingkasTerapi terapi={{ obat: [], alat: [], dihentikan }} />
        </section>
      )}
      <Medan id={`${uid}-catatan`} label="Catatan untuk ruangan penerima" ket="Boleh kosong">
        {(atribut) => (
          <Textarea
            {...atribut}
            rows={2}
            maxLength={MAKS_CATATAN}
            value={isian.catatan}
            onChange={(e) => ubah("catatan", (kini) => ({ ...kini, catatan: e.target.value }))}
            className="min-h-14 bg-white text-xs md:text-xs"
          />
        )}
      </Medan>
      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{pesan}</p>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {berubah && <Button type="button" variant="ghost" size="xs" aria-disabled={memproses} onClick={() => !memproses && mulaiUlang()} className={SENTUH}>Kosongkan</Button>}
        <Button type="submit" size="xs" aria-disabled={memproses} className={cn(SENTUH, TOMBOL_UTAMA)}>
          {memproses && <Spinner aria-hidden="true" />}
          {memproses ? "Menyimpan…" : "Simpan keputusan"}
        </Button>
      </div>
    </form>
  );
}
