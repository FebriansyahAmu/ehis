import { useRef, useState } from "react";
import { ArrowRight, CalendarX, Ticket } from "lucide-react";
import { FieldError } from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";
import { cariPilihan, poliBuka, sisaPoli, sisaSlot, slotTersedia, type Rencana } from "@/lib/antrean/apm/rencana";
import { perkiraanLayan, teksJam, teksPenjamin } from "@/lib/antrean/apm/tiket";
import type { JadwalAnjunganDTO, SlotAnjunganDTO } from "@/lib/schemas/antrean/anjungan";
import type { CaraBayar } from "@/lib/schemas/antrean/nilai";
import { fmtJam } from "../../board/boardShared";
import { useWaktu } from "../../display/displayShared";
import { ikonPoli } from "../IkonPoli";
import { KartuRadio } from "../KartuRadio";
import { Layar } from "../Layar";
import { Pemberitahuan } from "../Pemberitahuan";

interface Props {
  jadwal: JadwalAnjunganDTO[];
  rencana: Rencana;
  onPilih: (slotId: string) => void;
  onLoket: () => void;
  onKembali: () => void;
  onMulaiLagi: () => void;
}

export function LayarTujuan(props: Props) {
  const { jadwal, onLoket, onKembali, onMulaiLagi } = props;
  const daftar = poliBuka(jadwal);
  if (daftar.length > 0) return <PilihTujuan {...props} jadwal={daftar} />;

  return (
    <Layar
      judul="Belum ada jadwal dokter hari ini"
      onKembali={onKembali}
      onMulaiLagi={onMulaiLagi}
      utama={{ label: "Ambil nomor loket admisi", ikon: <Ticket aria-hidden />, onTekan: onLoket }}
    >
      <Pemberitahuan ikon={CalendarX} judul="Nomor poliklinik belum bisa diambil di sini">
        Ambil nomor loket admisi, petugas akan membantu memilih poliklinik dan dokter.
      </Pemberitahuan>
    </Layar>
  );
}

function PilihTujuan({ jadwal, rencana, onPilih, onKembali, onMulaiLagi }: Props) {
  const { caraBayar } = rencana;
  const awal = cariPilihan(jadwal, rencana.slotId);
  const [poliId, setPoliId] = useState(awal?.poli.poliId ?? "");
  const [slotId, setSlotId] = useState(awal && sisaSlot(awal.slot, caraBayar) > 0 ? awal.slot.slotId : "");
  const [galat, setGalat] = useState<"poli" | "dokter" | null>(null);
  const refDokter = useRef<HTMLElement>(null);
  const poli = jadwal.find((p) => p.poliId === poliId);

  const gantiPoli = (id: string) => {
    const tersedia = slotTersedia(jadwal.find((p) => p.poliId === id), caraBayar);
    setPoliId(id);
    setSlotId(tersedia.length === 1 ? tersedia[0].slotId : "");
    setGalat(null);
    requestAnimationFrame(() => refDokter.current?.scrollIntoView({ block: "nearest" }));
  };

  const lanjut = () => {
    if (slotId) return onPilih(slotId);
    setGalat(poli ? "dokter" : "poli");
    const pertama = poli
      ? `slot-${slotTersedia(poli, caraBayar)[0]?.slotId}`
      : `poli-${jadwal.find((p) => sisaPoli(p, caraBayar) > 0)?.poliId}`;
    document.getElementById(pertama)?.focus();
  };

  return (
    <Layar
      luas
      judul="Pilih poliklinik dan dokter"
      ket={`Sisa nomor yang tampil untuk pasien ${teksPenjamin(rencana)}.`}
      utama={{ label: "Lanjut", ikon: <ArrowRight aria-hidden /> }}
      onKirim={lanjut}
      onKembali={onKembali}
      onMulaiLagi={onMulaiLagi}
    >
      <div className="grid items-start gap-x-8 gap-y-6 @4xl:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]">
        <section aria-labelledby="judul-poli">
          <h2 id="judul-poli" className="sr-only">Poliklinik</h2>
          {galat === "poli" && <FieldError className="mb-3 text-lg">Pilih poliklinik dulu.</FieldError>}
          <RadioGroup
            value={poliId}
            onValueChange={gantiPoli}
            aria-labelledby="judul-poli"
            className="grid-cols-1 gap-2 @lg:grid-cols-2"
          >
            {jadwal.map((p) => {
              const sisa = sisaPoli(p, caraBayar);
              return (
                <KartuRadio
                  key={p.poliId}
                  id={`poli-${p.poliId}`}
                  nilai={p.poliId}
                  judul={p.nama}
                  ikon={ikonPoli(p.kode)}
                  nonaktif={sisa === 0}
                  ket={sisa === 0 ? "Penuh hari ini" : `Sisa ${sisa} nomor`}
                />
              );
            })}
          </RadioGroup>
        </section>

        <section
          ref={refDokter}
          aria-labelledby="judul-dokter"
          className="scroll-my-4 rounded-3xl bg-slate-100 p-5 @4xl:sticky @4xl:top-6"
        >
          <h2 id="judul-dokter" aria-live="polite" className="text-xl leading-snug font-semibold">
            {poli ? `Dokter ${poli.nama}` : "Dokter"}
          </h2>
          {galat === "dokter" && <FieldError className="mt-2 text-lg">Pilih salah satu dokter.</FieldError>}
          {poli ? (
            <RadioGroup
              value={slotId}
              onValueChange={(id) => {
                setSlotId(id);
                setGalat(null);
              }}
              aria-labelledby="judul-dokter"
              className="mt-3 gap-2"
            >
              {poli.slots.map((slot) => <KartuSlot key={slot.slotId} slot={slot} caraBayar={caraBayar} />)}
            </RadioGroup>
          ) : (
            <p className="mt-2 text-lg leading-snug text-muted-foreground">
              Sentuh poliklinik, lalu pilih dokternya di sini.
            </p>
          )}
        </section>
      </div>
    </Layar>
  );
}

function KartuSlot({ slot, caraBayar }: { slot: SlotAnjunganDTO; caraBayar: CaraBayar }) {
  const kini = useWaktu(60_000)?.getTime() ?? 0;
  const sisa = sisaSlot(slot, caraBayar);
  const perkiraan = perkiraanLayan(slot.estimasiAt, kini);
  const tersedia = perkiraan === null ? `Sisa ${sisa} nomor` : `Perkiraan dilayani ${fmtJam(perkiraan)}`;

  return (
    <KartuRadio
      id={`slot-${slot.slotId}`}
      nilai={slot.slotId}
      judul={slot.dokter}
      nonaktif={sisa === 0}
      ket={
        <>
          Praktik {teksJam(`${slot.jamMulai}–${slot.jamSelesai}`)}
          <span className="block">{sisa === 0 ? "Penuh hari ini" : tersedia}</span>
        </>
      }
    />
  );
}
