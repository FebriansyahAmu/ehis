import { Plus, Trash2 } from "lucide-react";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { buatLoket, ubahPos } from "@/lib/api/antrean/pengaturan";
import { formatNomor } from "@/lib/antrean/loketAntrean";
import { namaLoketBaru, teksDepoPos } from "@/lib/antrean/pengaturan/pengaturan";
import { gantiSatu, setAnggota, terbaru } from "@/lib/core/daftar";
import type { KelompokPasien } from "@/lib/schemas/antrean/nilai";
import type { LoketDTO, PosDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "../shared/antreanUi";
import { BarisLoket } from "./BarisLoket";
import { DepoPos } from "./DepoPos";
import { PilihKelompok } from "./PilihKelompok";
import { UbahNama } from "./UbahNama";
import type { PropsPengaturan } from "./usePengaturan";

export function KartuPos({
  pos,
  onAturPoli,
  onHapusPos,
  onHapusLoket,
  ...bersama
}: PropsPengaturan & {
  pos: PosDTO;
  onAturPoli: () => void;
  onHapusPos: () => void;
  onHapusLoket: (loket: LoketDTO) => void;
}) {
  const { data, kirim, boleh } = bersama;
  const adaDibuka = data.sesi.some((s) => s.loket.posId === pos.id);
  const jumlahPoli = pos.poliIds.length;
  const farmasi = pos.layanan === "Farmasi";

  const gantiNama = ({ nama }: { nama?: string }) =>
    kirim((kini) => ubahPos(pos.id, { expectedVersion: terbaru(kini.pos, pos).version, nama }));

  async function gantiKelompok(kelompok: KelompokPasien, pakai: boolean) {
    const galat = await kirim(
      (kini) => {
        const { version, kelompokPasienBaru } = terbaru(kini.pos, pos);
        return ubahPos(pos.id, {
          expectedVersion: version,
          kelompokPasienBaru: setAnggota(kelompokPasienBaru, kelompok, pakai),
        });
      },
      (lama) => ({
        ...lama,
        pos: gantiSatu(lama.pos, pos.id, {
          kelompokPasienBaru: setAnggota(terbaru(lama.pos, pos).kelompokPasienBaru, kelompok, pakai),
        }),
      }),
    );
    if (galat) toast.error(`${pos.nama} belum berubah`, galat);
  }

  async function tambahLoket() {
    const galat = await kirim(async (kini) => {
      const loket = await buatLoket(pos.id, { nama: namaLoketBaru(terbaru(kini.pos, pos)) });
      toast.success(
        `${loket.nama} ditambahkan`,
        loket.huruf ? `Nomor struknya mulai ${formatNomor(loket.huruf, 1)}` : "Siap dibuka dari tab Antrean di Farmasi",
      );
    });
    if (galat) toast.error("Loket belum ditambahkan", galat);
  }

  return (
    <Card className={KARTU}>
      <div className="flex flex-col gap-3 p-4">
        <UbahNama
          nilai={pos.nama}
          label={`nama ${pos.nama}`}
          terkunci={!boleh.ubah}
          onSimpan={gantiNama}
          aksi={
            boleh.hapus && (
              <Button
                variant="ghost"
                size="icon-xs"
                className={cn(SENTUH, "text-muted-foreground hover:text-rose-700")}
                onClick={onHapusPos}
              >
                <Trash2 aria-hidden="true" />
                <span className="sr-only">Hapus {pos.nama}</span>
              </Button>
            )
          }
        >
          <h2 className="truncate text-sm font-semibold">{pos.nama}</h2>
        </UbahNama>

        <div className="-mt-2 flex flex-wrap items-center gap-1.5">
          {farmasi ? (
            <p className="text-[11px] text-muted-foreground">{teksDepoPos(pos)}</p>
          ) : (
            <Button
              variant="ghost"
              size="xs"
              onClick={onAturPoli}
              className={cn(
                SENTUH,
                "-ml-2 h-5 text-[11px]",
                jumlahPoli === 0 ? "ml-0 bg-amber-50 text-amber-900 hover:bg-amber-100" : "text-emerald-800",
              )}
            >
              {jumlahPoli === 0 ? "Belum melayani poli" : `Melayani ${jumlahPoli} dari ${data.poli.length} poli`}
            </Button>
          )}
          {adaDibuka && (
            <BadgeNada tone="emerald" titik>
              Ada loket dibuka
            </BadgeNada>
          )}
        </div>

        {farmasi ? (
          <DepoPos pos={pos} {...bersama} />
        ) : (
          <PilihKelompok
            nilai={pos.kelompokPasienBaru}
            terkunci={!boleh.ubah}
            onGanti={(kelompok, pakai) => void gantiKelompok(kelompok, pakai)}
          />
        )}

        {pos.loket.length === 0 ? (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Belum ada loket, jadi pos ini belum bisa memanggil pasien.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {!farmasi && (
              <p aria-hidden="true" className="flex justify-between px-2.5 text-[11px] text-muted-foreground">
                <span>Loket dan nomor struk</span>
                <span>Terima nomor</span>
              </p>
            )}
            <ul aria-label={`Loket di ${pos.nama}`} className="flex flex-col gap-1">
              {pos.loket.map((l) => (
                <BarisLoket key={l.id} loket={l} {...bersama} onHapus={() => onHapusLoket(l)} />
              ))}
            </ul>
          </div>
        )}

        {boleh.buat && (
          <Button variant="secondary" size="xs" className={cn(SENTUH, "self-start")} onClick={() => void tambahLoket()}>
            <Plus aria-hidden="true" />
            Tambah loket<span className="sr-only"> di {pos.nama}</span>
          </Button>
        )}
      </div>
    </Card>
  );
}
