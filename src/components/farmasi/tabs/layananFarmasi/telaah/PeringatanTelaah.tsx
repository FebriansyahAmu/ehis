import type { ReactNode } from "react";
import { AlertTriangle, Droplets, PackageX, ShieldAlert, ShieldCheck, ShieldQuestion, TriangleAlert, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import { Badge } from "@/components/ui/badge";
import type { FarmasiOrder } from "@/components/farmasi/farmasiShared";
import { RincianGinjal } from "@/components/shared/ginjal/RingkasanGinjal";
import { perluSesuaikanDosis } from "@/lib/ginjal/fungsiGinjal";
import type { AlergiPasienDTO } from "@/lib/schemas/resep/resep";
import { tanggalInstan } from "@/lib/time/localTime";
import { alergiDiResep, type AlergiObatResep } from "./isianTelaah";

type Nada = "bahaya" | "perhatian" | "tenang";

const NADA: Record<Nada, { kotak: string; ikon: string }> = {
  bahaya: { kotak: "border-rose-200 bg-rose-50/70 text-rose-950", ikon: "text-rose-600" },
  perhatian: { kotak: "border-amber-200 bg-amber-50/60 text-amber-950", ikon: "text-amber-600" },
  tenang: { kotak: "border-slate-200 bg-white text-slate-700", ikon: "text-slate-500" },
};

const TINGKAT: Record<string, string> = {
  Berat: "bg-rose-50 text-rose-800 ring-rose-200",
  Sedang: "bg-amber-50 text-amber-800 ring-amber-200",
};

function Kotak({ nada, ikon: Ikon, judul, mendesak = false, children }: {
  nada: Nada;
  ikon: LucideIcon;
  judul: string;
  mendesak?: boolean;
  children: ReactNode;
}) {
  return (
    <div role={mendesak ? "alert" : undefined} className={cn("rounded-xl border px-4 py-3 text-xs/relaxed", NADA[nada].kotak)}>
      <p className="flex items-center gap-2 font-semibold">
        <Ikon aria-hidden="true" className={cn("size-4 shrink-0", NADA[nada].ikon)} />
        {judul}
      </p>
      <div className="mt-1 space-y-1.5 pl-6">{children}</div>
    </div>
  );
}

function DaftarAlergi({ daftar }: Pick<AlergiPasienDTO, "daftar">) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Alergi yang tercatat">
      {daftar.map(({ allergen, severity, reactions }) => (
        <li key={allergen}>
          <Badge className={cn("h-auto min-h-5 gap-1 rounded-md px-1.5 text-[11px] font-medium whitespace-normal ring-1 ring-inset", TINGKAT[severity] ?? "bg-slate-100 text-slate-700 ring-slate-300")}>
            <span className="font-semibold">{allergen}</span>
            {[severity, ...reactions].filter(Boolean).join(", ")}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

function PeringatanAlergi({ alergi, cocok }: { alergi: AlergiPasienDTO | null; cocok: AlergiObatResep[] }) {
  if (alergi?.dinyatakanTidakAda) {
    return <Kotak nada="tenang" ikon={ShieldCheck} judul="Pasien menyatakan tidak punya alergi">Tetap tanyakan sekali lagi saat obat diserahkan.</Kotak>;
  }
  if (!alergi || alergi.daftar.length === 0) {
    return (
      <Kotak nada="perhatian" ikon={ShieldQuestion} judul="Alergi pasien belum dikaji">
        Tanyakan ke pasien, keluarga, atau perawatnya sebelum menyetujui resep.
      </Kotak>
    );
  }
  const takDikenal = alergi.daftar.filter((a) => !a.dikenali).map((a) => a.allergen);
  const periksaSendiri = takDikenal.length > 0 && (
    <p className="font-medium">
      {takDikenal.join(", ")} belum dikenali di Master Obat, jadi tidak bisa dicocokkan otomatis. Periksa sendiri isi obatnya.
    </p>
  );
  if (cocok.length === 0 && periksaSendiri) {
    return (
      <Kotak nada="perhatian" ikon={ShieldQuestion} judul="Ada alergi yang perlu dicocokkan sendiri">
        {periksaSendiri}
        <DaftarAlergi daftar={alergi.daftar} />
      </Kotak>
    );
  }
  if (cocok.length === 0) {
    return <Kotak nada="tenang" ikon={ShieldAlert} judul="Alergi pasien, tidak ada yang cocok dengan resep ini"><DaftarAlergi daftar={alergi.daftar} /></Kotak>;
  }
  return (
    <Kotak nada="bahaya" ikon={ShieldAlert} judul="Ada obat yang cocok dengan alergi pasien" mendesak>
      <ul className="space-y-0.5">
        {cocok.map(({ itemId, namaObat, allergen, dasar }) => (
          <li key={`${itemId}-${allergen}`}>
            <span className="font-semibold">{namaObat}</span>: alergi {allergen}{dasar === "golongan" && " (satu golongan)"}
          </li>
        ))}
      </ul>
      <DaftarAlergi daftar={alergi.daftar} />
      {periksaSendiri}
      <p>Hubungi dokter penulis. Bila obatnya tetap diberikan, alasannya wajib ditulis di keputusan telaah.</p>
    </Kotak>
  );
}

function PeringatanEfek({ items }: Pick<FarmasiOrder, "items">) {
  const cocok = items.flatMap(({ id, namaObat, efekSamping }) => efekSamping.map((e) => ({ ...e, itemId: id, namaObat })));
  if (cocok.length === 0) return null;
  return (
    <Kotak nada={cocok.some((c) => c.efek.serius) ? "bahaya" : "perhatian"} ikon={TriangleAlert} judul="Pernah menimbulkan efek samping">
      <ul className="space-y-0.5">
        {cocok.map(({ itemId, namaObat, efek, dasar }) => (
          <li key={`${itemId}-${efek.id}-${efek.obat}`}>
            <span className="font-semibold">{namaObat}</span>: {efek.gejala.join(", ")} sesudah {efek.obat}{dasar === "golongan" && " (satu golongan)"},{" "}
            <time dateTime={efek.waktu} className="tabular-nums">{tanggalInstan(efek.waktu)}</time>{efek.serius && ", serius"}
          </li>
        ))}
      </ul>
      <p>Bicarakan dengan dokter penulis apakah obatnya perlu diganti atau dipantau.</p>
    </Kotak>
  );
}

function PeringatanGinjal({ items, kondisi }: Pick<FarmasiOrder, "items" | "kondisi">) {
  const ginjal = kondisi?.ginjal ?? null;
  const beracuan = items.filter((i) => i.dosisGinjal);
  if (!ginjal) {
    return beracuan.length > 0 && (
      <Kotak nada="perhatian" ikon={Droplets} judul="Kreatinin pasien belum diperiksa">
        Dosis {beracuan.map((i) => i.namaObat).join(", ")} bergantung pada fungsi ginjal. Tanyakan ke dokter apakah perlu diperiksa dulu.
      </Kotak>
    );
  }
  if (!perluSesuaikanDosis(ginjal)) return null;
  const tanpaAcuan = items.filter((i) => !i.dosisGinjal);
  return (
    <Kotak nada={ginjal.egfr !== null && ginjal.egfr < 30 ? "bahaya" : "perhatian"} ikon={Droplets} judul="Sesuaikan dosis dengan fungsi ginjal">
      <RincianGinjal fungsi={ginjal} />
      {ginjal.berubah && <p>Kreatininnya sedang berubah cepat, jadi angka di atas belum bisa dipegang. Bicarakan dosisnya dengan dokter dan periksa ulang.</p>}
      {beracuan.length > 0 && (
        <ul className="space-y-0.5">
          {beracuan.map((i) => <li key={i.id}><span className="font-semibold">{i.namaObat}</span>: {i.dosisGinjal}</li>)}
        </ul>
      )}
      {tanpaAcuan.length > 0 && <p>Belum ada acuan dosis ginjal di Master Obat: {tanpaAcuan.map((i) => i.namaObat).join(", ")}. Periksa di label obatnya.</p>}
    </Kotak>
  );
}

export default function PeringatanTelaah({ order }: { order: FarmasiOrder }) {
  const ham = order.items.filter((i) => i.isHAM);
  const kurang = order.items.filter((i) => i.stok !== null && i.stok < i.jumlah - i.sudahDiganti);

  return (
    <div className="grid gap-3 @3xl:grid-cols-2">
      <PeringatanAlergi alergi={order.alergi} cocok={alergiDiResep(order)} />
      <PeringatanEfek items={order.items} />
      <PeringatanGinjal items={order.items} kondisi={order.kondisi} />
      {ham.length > 0 && (
        <Kotak nada="perhatian" ikon={AlertTriangle} judul={`${ham.length} obat High Alert`}>
          <p className="font-medium">{ham.map((i) => i.namaObat).join(", ")}</p>
          <p>Periksa dosis, kadar, dan rutenya dua kali.</p>
        </Kotak>
      )}
      {kurang.length > 0 && (
        <Kotak nada="perhatian" ikon={PackageX} judul={`Stok ${order.depoNama ?? "depo"} tidak cukup`}>
          <ul className="tabular-nums">
            {kurang.map((i) => (
              <li key={i.id}><span className="font-medium">{i.namaObat}</span>: perlu {i.jumlah - i.sudahDiganti}, tersedia {i.stok} {i.satuanObat}</li>
            ))}
          </ul>
        </Kotak>
      )}
    </div>
  );
}
