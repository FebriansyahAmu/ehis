import { useId, useState } from "react";
import { MapPin, Plus, Stethoscope } from "lucide-react";
import { KepalaKartu, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useDialog } from "@/hooks/useDialog";
import { ubahPos } from "@/lib/api/antrean/pengaturan";
import { belumDilayani, posLayanan } from "@/lib/antrean/pengaturan/pengaturan";
import { gantiSatu, setAnggota, terbaru } from "@/lib/core/daftar";
import type { PoliAntreanDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { Catatan, SENTUH, TOMBOL_UTAMA } from "../shared/antreanUi";
import { MatriksPoli } from "./MatriksPoli";
import { PoliDialog } from "./PoliDialog";
import type { PropsPengaturan } from "./usePengaturan";

type Saring = "semua" | "belum";

const setPoliPos = (pos: PosDTO, poli: readonly PoliAntreanDTO[], dilayani: boolean): string[] =>
  poli.reduce((ids, p) => setAnggota(ids, p.id, dilayani), pos.poliIds);

export function PemetaanPoliTab({ data, kirim, boleh, onTambahPos }: PropsPengaturan & { onTambahPos: () => void }) {
  const id = useId();
  const { poli } = data;
  const pos = posLayanan(data.pos, "Admisi");
  const [cari, setCari] = useState("");
  const [saring, setSaring] = useState<Saring>("semua");
  const dialog = useDialog<{ poli?: PoliAntreanDTO }>();

  const belum = poli.filter((p) => belumDilayani(pos, p));
  const kata = cari.trim().toLowerCase();
  const baris = (saring === "belum" ? belum : poli).filter((p) => `${p.nama} ${p.kode}`.toLowerCase().includes(kata));

  async function setPoli(p: PosDTO, diubah: readonly PoliAntreanDTO[], dilayani: boolean) {
    const galat = await kirim(
      (kini) => {
        const segar = terbaru(kini.pos, p);
        return ubahPos(p.id, { expectedVersion: segar.version, poliIds: setPoliPos(segar, diubah, dilayani) });
      },
      (lama) => ({
        ...lama,
        pos: gantiSatu(lama.pos, p.id, { poliIds: setPoliPos(terbaru(lama.pos, p), diubah, dilayani) }),
      }),
    );
    if (galat) toast.error(`Poli di ${p.nama} belum berubah`, galat);
  }

  const tombolTambah = boleh.buat && (
    <Button size="xs" className={cn(SENTUH, TOMBOL_UTAMA)} onClick={() => dialog.tampilkan({})}>
      <Plus aria-hidden="true" />
      Tambah poli
    </Button>
  );

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Poli yang dilayani tiap pos"
          deskripsi="Centang langsung tersimpan"
        >
          {poli.length > 0 && tombolTambah}
        </KepalaKartu>
        {poli.length === 0 ? (
          <KosongData
            ikon={Stethoscope}
            judul="Belum ada poli di antrean"
            deskripsi="Daftarkan poliklinik dari Master beserta kodenya agar bisa dipilih pasien di anjungan."
          >
            {tombolTambah}
          </KosongData>
        ) : (
          <>
            {pos.length === 0 ? (
              <KosongData
                ikon={MapPin}
                judul="Belum ada pos pendaftaran"
                deskripsi="Tambahkan pos dahulu, lalu tentukan poli yang dilayaninya."
              >
                <Button size="xs" variant="secondary" onClick={onTambahPos}>
                  Buka pos dan loket
                </Button>
              </KosongData>
            ) : (
              <div className="px-4">
                <Catatan>
                  Pasien yang memilih poli diarahkan ke loket di pos yang melayaninya. Poli yang belum dilayani pos
                  mana pun diarahkan ke loket yang antreannya paling pendek.
                </Catatan>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 px-4">
              <SegmenFilter<Saring>
                label="Saring poli"
                value={saring}
                onChange={setSaring}
                opsi={[
                  { value: "semua", label: "Semua", jumlah: poli.length },
                  { value: "belum", label: "Belum dilayani", jumlah: belum.length },
                ]}
              />
              <KolomSaring
                id={`${id}-cari`}
                value={cari}
                onChange={setCari}
                label="Cari poli"
                placeholder="Nama atau kode poli"
              />
            </div>
            {baris.length === 0 ? (
              <SaringKosong
                pesan={belum.length === 0 && !kata ? "Semua poli sudah dilayani." : "Tidak ada poli yang cocok."}
                onReset={() => {
                  setSaring("semua");
                  setCari("");
                }}
              />
            ) : (
              <MatriksPoli
                judulId={`${id}-judul`}
                semua={poli}
                baris={baris}
                pos={pos}
                terkunci={!boleh.ubah}
                onSet={(p, diubah, dilayani) => void setPoli(p, diubah, dilayani)}
                onUbah={boleh.ubah ? (p) => dialog.tampilkan({ poli: p }) : undefined}
              />
            )}
          </>
        )}
      </section>
      {dialog.isi && (
        <PoliDialog key={dialog.ke} buka={dialog.buka} onBuka={dialog.setBuka} poli={dialog.isi.poli} kirim={kirim} />
      )}
    </Card>
  );
}
