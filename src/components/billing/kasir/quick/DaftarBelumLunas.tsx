import { useMemo } from "react";
import { HandCoins, SearchX, WalletCards } from "lucide-react";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { useMuatIngat } from "@/hooks/useMuatIngat";
import { getRingkasanTagihan, type BillingKunjunganRowDTO } from "@/lib/api/billing/cariTagihan";
import { rp } from "@/lib/billing/rupiah";
import { MAKS_RINGKASAN } from "@/lib/billing/saringanTagihan";
import { INGATAN_HASIL_CARI, INGATAN_LEBIH, INGATAN_TERBESAR, idKunjungan, sumberBelumLunas } from "../daftarKasir";
import { DaftarPilihan } from "../pembayaran/DaftarPilihan";
import { KepalaDaftar } from "../pembayaran/KepalaDaftar";
import OutstandingResultRow from "./OutstandingResultRow";

const LAYAR = "quick";
const SARAN = 6;
const ANGKA = new Intl.NumberFormat("id-ID");

const muatTerbesar = (signal: AbortSignal) => getRingkasanTagihan({ status: "belum-lunas", penjamin: "umum", terbesar: SARAN }, signal);

const muatLebih = (signal: AbortSignal) => getRingkasanTagihan({ status: "perlu-dikembalikan", terbesar: SARAN }, signal);

type OnPilih = (tagihan: BillingKunjunganRowDTO) => void;

export function SisaTerbesar({ onPilih }: { onPilih: OnPilih }) {
  const { data, galat, muat } = useMuatIngat(INGATAN_TERBESAR, LAYAR, muatTerbesar);
  return (
    <DaftarPilihan
      kepala={{
        ikon: WalletCards,
        judul: "Sisa tagihan terbesar",
        ket: data?.terpotong
          ? `Pasien umum, dari ${ANGKA.format(MAKS_RINGKASAN)} kunjungan terbaru`
          : "Pasien umum. Cari untuk tagihan lainnya",
      }}
      kosong={{
        ikon: WalletCards,
        judul: "Semua tagihan pasien umum sudah lunas",
        ket: "Untuk iur biaya pasien BPJS atau asuransi, cari nama atau No. RM-nya.",
      }}
      items={data?.terbesar ?? null}
      idDari={idKunjungan}
      galat={galat}
      onUlang={() => void muat()}
    >
      {(tagihan) => <OutstandingResultRow row={tagihan} onSelect={() => onPilih(tagihan)} />}
    </DaftarPilihan>
  );
}

export function PerluDikembalikan({ onPilih }: { onPilih: OnPilih }) {
  const { data } = useMuatIngat(INGATAN_LEBIH, LAYAR, muatLebih);
  if (!data?.terlebih.length) return null;
  const { jumlah } = data.perStatus["perlu-dikembalikan"];
  return (
    <section aria-label="Uang pasien yang perlu dikembalikan" className="flex flex-col gap-3 rounded-xl bg-amber-50 p-3">
      <KepalaDaftar
        ikon={HandCoins}
        judul="Uang pasien yang perlu dikembalikan"
        ket={`${ANGKA.format(jumlah)} tagihan final dibayar lebih, seluruhnya ${rp(data.lebihBayar)}`}
      />
      <ul className="flex flex-col gap-2">
        {data.terlebih.map((tagihan) => (
          <li key={tagihan.kunjunganId}>
            <OutstandingResultRow row={tagihan} onSelect={() => onPilih(tagihan)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HasilCari({ q, onPilih }: { q: string; onPilih: OnPilih }) {
  const sumber = useMemo(() => sumberBelumLunas(q), [q]);
  const { daftar, sesuai, galat, muat, muatLagi, menambah } = useDaftarHalaman(INGATAN_HASIL_CARI, LAYAR, sumber);
  const items = sesuai && daftar ? daftar.items : null;
  const adaLagi = !!daftar?.cursor;
  return (
    <DaftarPilihan
      kepala={{
        ikon: WalletCards,
        judul: "Hasil pencarian",
        ket: items ? `${items.length}${adaLagi ? "+" : ""} tagihan belum lunas cocok dengan "${q}"` : `Mencari "${q}"…`,
      }}
      kosong={{
        ikon: SearchX,
        judul: "Tidak ada tagihan dengan sisa",
        ket: "Periksa lagi nama, No. RM, atau nomor kunjungannya. Tagihan yang sudah lunas ada di Daftar Tagihan.",
      }}
      items={items}
      idDari={idKunjungan}
      galat={galat}
      onUlang={() => void muat()}
      lanjut={{ ada: adaLagi, menambah, onMuat: () => void muatLagi() }}
    >
      {(tagihan) => <OutstandingResultRow row={tagihan} onSelect={() => onPilih(tagihan)} />}
    </DaftarPilihan>
  );
}
