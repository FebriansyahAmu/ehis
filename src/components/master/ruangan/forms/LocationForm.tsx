"use client";

import { useMemo } from "react";
import { DoorOpen, Trash2, ChevronRight, Layers, Tag } from "lucide-react";
import { ALAMAT_KOSONG } from "@/lib/master/ruangan/alamat";
import { galatRuangan } from "@/lib/master/ruangan/periksa";
import { cn } from "@/lib/utils";
import {
  type LocationNode, type AnyNode, type BedSubRecord,
  type LocationType, type LocationKelas,
  getEffectiveAlamat, getAncestors, bedKodes,
} from "../ruanganShared";
import { BagianAlamat } from "./alamat/BagianAlamat";
import BedManagerPanel from "./BedManagerPanel";
import { Field, FormSection, fieldCls } from "./OrganizationForm";
import { Select, type SelectOption } from "@/components/shared/inputs/Select";
import { JENIS_RUANGAN, KETERANGAN_INTENSIF, LABEL_JENIS_RUANGAN, kelasKhusus, ruangIntensif } from "@/lib/ruangan/jenisRuangan";
import { tempatObat } from "@/lib/ruangan/tempatObat";
import { KakiNode } from "./KakiNode";
import { KodeSatuSehat } from "./KodeSatuSehat";
import { LanjutanNode } from "./LanjutanNode";
import { useFormNode, type AksiNode } from "./useFormNode";

interface LocationFormProps {
  node: LocationNode;
  parentName: string;
  nodes: AnyNode[];
  aksi: AksiNode;
}

const KELAS_OPTIONS: LocationKelas[] = ["VIP", "Kelas_1", "Kelas_2", "Kelas_3", "—"];

// Opsi untuk global <Select> (value=enum, label human-readable).
const LOCATION_TYPE_OPTIONS: SelectOption[] = JENIS_RUANGAN.map((t) => ({
  value: t,
  label: LABEL_JENIS_RUANGAN[t],
}));
const KELAS_OPTIONS_SELECT: SelectOption[] = KELAS_OPTIONS.map((k) => ({
  value: k,
  label: k === "—" ? "Tidak Berlaku" : k.replace("_", " "),
}));

export default function LocationForm({
  node, parentName, nodes, aksi,
}: LocationFormProps) {
  const { id, form, baru, lanjutan, galat, kaki, ubah, mulaiUlang, simpan, tanda, medan } = useFormNode<LocationNode>(node, galatRuangan, aksi);

  const ancestors = useMemo(() => getAncestors(nodes, node), [nodes, node]);
  const alamatUnit = getEffectiveAlamat(nodes, { ...node, alamatOverride: undefined });

  const update = <K extends keyof LocationNode>(key: K, value: LocationNode[K]) =>
    ubah({ [key]: value } as Partial<LocationNode>);

  const handleBedsChange = (beds: BedSubRecord[]) => {
    update("beds", beds);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void simpan();
  };

  const canDelete = !baru && node.beds.length === 0;
  const penyimpanObat = tempatObat(form.locationType);
  const berkelas = !penyimpanObat && !kelasKhusus(form.locationType);

  const gantiJenis = (jenis: LocationType) =>
    ubah({ locationType: jenis, kelas: kelasKhusus(jenis) ? "—" : form.kelas });

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {/* Header + breadcrumb */}
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 ring-2 ring-sky-100">
              <DoorOpen size={16} className="text-sky-600" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-600">
                Ruangan
              </p>
              <h2 className="truncate text-sm font-bold text-slate-900">{form.name || "Ruangan Baru"}</h2>
              <p className="mt-0.5 truncate text-[10px] text-slate-400">
                di bawah <span className="font-semibold text-slate-600">{parentName}</span>
              </p>
            </div>
          </div>
          {ancestors.length > 1 && (
            <nav aria-label="Path organisasi" className="mt-2 flex flex-wrap items-center gap-0.5 text-[10px] text-slate-500">
              {ancestors.slice(0, -1).map((a) => (
                <span key={a.id} className="flex items-center gap-0.5">
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">{a.name}</span>
                  <ChevronRight size={10} className="shrink-0 text-slate-300" />
                </span>
              ))}
            </nav>
          )}
        </div>
        {canDelete && (
          <button
            type="button"
            onClick={() => aksi.hapus(node)}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50"
          >
            <Trash2 size={11} />
            Hapus
          </button>
        )}
      </div>

      <LanjutanNode lanjutan={lanjutan} node={form} onUlang={mulaiUlang} />

      {/* Section: Identitas */}
      <FormSection title="Identitas Ruangan">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nama Ruangan" required {...medan("nama")}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              required
              {...tanda("nama")}
              className={fieldCls}
              placeholder="Mis. Bangsal Melati"
            />
          </Field>
          <Field label="Kode Ruangan" hint="Kode unik otomatis — boleh diubah" {...medan("kode")}>
            <input
              type="text"
              value={form.kode}
              onChange={(e) => update("kode", e.target.value.toUpperCase())}
              {...tanda("kode")}
              className={cn(fieldCls, "font-mono uppercase")}
              placeholder="R2606001"
            />
          </Field>
          <Field label="Jenis Ruangan" required {...medan("locationType")}>
            <Select
              value={form.locationType}
              onChange={(v) => gantiJenis(v as LocationType)}
              options={LOCATION_TYPE_OPTIONS}
              icon={Layers}
              placeholder="Pilih jenis ruangan…"
            />
          </Field>
          {berkelas && <Field label="Kelas">
            <Select
              value={form.kelas}
              onChange={(v) => update("kelas", v as LocationKelas)}
              options={KELAS_OPTIONS_SELECT}
              icon={Tag}
              placeholder="Pilih kelas…"
            />
          </Field>}
          {!penyimpanObat && <Field label="Kapasitas Bed" hint="Jumlah bed yang direncanakan" {...medan("kapasitas")}>
            <input
              type="number"
              min={1}
              max={50}
              value={form.kapasitas}
              onChange={(e) => update("kapasitas", parseInt(e.target.value, 10) || 1)}
              {...tanda("kapasitas")}
              className={cn(fieldCls, "font-mono")}
            />
          </Field>}
        </div>
        {ruangIntensif(form.locationType) && (
          <p className="mt-2.5 text-[11px] text-slate-600">
            {KETERANGAN_INTENSIF[form.locationType]}. Ruangan ini tampil di pendaftaran rawat inap dan tujuan mutasi, dan tarif kamarnya diatur di Ruang Rawat.
          </p>
        )}
        {penyimpanObat && (
          <p className="mt-2.5 text-[11px] text-slate-600">
            Tempat simpan obat, bukan ruang rawat. Stoknya diisi lewat Transfer di Inventory dan dipilih perawat saat mencatat pemberian obat.
          </p>
        )}
        {!penyimpanObat && <KodeSatuSehat jenis={form.locationType} />}
      </FormSection>

      {/* Section: Alamat — inherit toggle */}
      <FormSection title="Alamat Ruangan">
        <BagianAlamat
          id={id}
          medan="alamatOverride"
          sumber={{
            label: "Ikuti alamat unit",
            ket: `Sama dengan alamat ${parentName}. Matikan bila ruangan ini berada di alamat lain.`,
            kosong: `Alamat ${parentName} belum diisi. Ruangan tetap bisa disimpan, dan alamatnya mengikuti unitnya sesudah diisi.`,
            alamat: alamatUnit,
          }}
          nilai={{ ikut: !form.alamatOverride, alamat: form.alamatOverride ?? alamatUnit ?? ALAMAT_KOSONG }}
          galat={galat}
          onUbah={({ ikut, alamat }) => update("alamatOverride", ikut ? undefined : { ...alamat })}
        />
      </FormSection>

      {/* Bed Manager — sub-collection per ruangan */}
      {(!penyimpanObat || form.beds.length > 0) && (
        <BedManagerPanel
          beds={form.beds}
          kapasitas={form.kapasitas}
          existingBedKodes={bedKodes(nodes)}
          id={id}
          galat={galat}
          onChange={handleBedsChange}
        />
      )}

      <KakiNode {...kaki} />
    </form>
  );
}
