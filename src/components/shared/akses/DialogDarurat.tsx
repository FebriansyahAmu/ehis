import { useId, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { KerangkaDialog } from "@/components/shared/KerangkaDialog";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Textarea } from "@/components/ui/textarea";
import { useKirimIsian } from "@/hooks/useKirimIsian";
import { LABEL_SEBAB, SEBAB_DARURAT, type SebabDarurat } from "@/lib/akses/darurat";
import { JAM_DARURAT } from "@/lib/akses/hakAkses";
import { bukaAksesDarurat, type AksesDibukaDTO } from "@/lib/api/akses/akses";
import { BukaDaruratInput } from "@/lib/schemas/akses/akses";
import { galatIsian } from "@/lib/schemas/galatIsian";
import { waktuSingkat } from "@/lib/time/localTime";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { toast } from "@/lib/ui/toastStore";
import { PilihPasienDarurat } from "./PilihPasienDarurat";

const OPSI_SEBAB = SEBAB_DARURAT.map((nilai) => ({ nilai, ...LABEL_SEBAB[nilai] }));

interface Props {
  kunjunganId?: string;
  subjek?: string;
  onDibuka: (akses: AksesDibukaDTO) => void;
  onTutup: () => void;
}

export function DialogDarurat({ kunjunganId = "", subjek, onDibuka, onTutup }: Props) {
  const uid = useId();
  const [dipilih, setDipilih] = useState(kunjunganId);
  const [sebab, setSebab] = useState<SebabDarurat | null>(null);
  const [keterangan, setKeterangan] = useState("");
  const { galat, pesan, memproses, lupakanGalat, kirim } = useKirimIsian(uid);

  function simpan() {
    const isi = { kunjunganId: dipilih, sebab, keterangan };
    const hasil = BukaDaruratInput.safeParse(isi);
    void kirim(galatIsian(hasil), async () => {
      const akses = await bukaAksesDarurat(BukaDaruratInput.parse(isi));
      toast.success("Akses darurat dibuka", akses.sampai ? `Berlaku sampai ${waktuSingkat(akses.sampai)}` : undefined);
      onTutup();
      onDibuka(akses);
    });
  }

  return (
    <KerangkaDialog
      buka
      onBuka={(buka) => !buka && onTutup()}
      ikon={ShieldAlert}
      judul={subjek ? `Akses darurat, ${subjek}` : "Akses darurat"}
      deskripsi={`Berlaku ${JAM_DARURAT} jam untuk satu pasien. Yang Anda buka dan tulis tercatat dan dilihat administrator.`}
      simpan="Buka akses"
      memproses={memproses}
      galat={pesan}
      belumDisimpan={[]}
      onSimpan={simpan}
      className="sm:max-w-lg"
    >
      <div className="flex flex-col gap-4">
        {!kunjunganId && (
          <div data-medan={kunciMedan(uid, "kunjunganId")}>
            <PilihPasienDarurat
              nilai={dipilih}
              galat={galat.kunjunganId}
              onPilih={(pilihan) => {
                setDipilih(pilihan);
                lupakanGalat({ kunjunganId: null });
              }}
            />
          </div>
        )}
        <div data-medan={kunciMedan(uid, "sebab")}>
          <PilihanIsian
            judul="Alasan"
            opsi={OPSI_SEBAB}
            nilai={sebab}
            galat={galat.sebab}
            kolom="grid-cols-1 @md:grid-cols-2"
            onUbah={(pilihan) => {
              setSebab(pilihan);
              lupakanGalat({ sebab: null, keterangan: null });
            }}
          />
        </div>
        <div data-medan={kunciMedan(uid, "keterangan")}>
          <Medan id={`${uid}-keterangan`} label={sebab === "lainnya" ? "Keterangan" : "Keterangan (opsional)"} galat={galat.keterangan}>
            {(atribut) => (
              <Textarea
                {...atribut}
                rows={2}
                maxLength={300}
                value={keterangan}
                onChange={(e) => {
                  setKeterangan(e.target.value);
                  lupakanGalat({ keterangan: null });
                }}
                className="bg-white text-xs md:text-xs"
              />
            )}
          </Medan>
        </div>
      </div>
    </KerangkaDialog>
  );
}
