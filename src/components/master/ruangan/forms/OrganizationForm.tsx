"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight, Building2, MapPin, Trash2, ChevronDown, ChevronRight,
  Hospital, Lock, ToggleLeft, ToggleRight,
} from "lucide-react";
import { ALAMAT_KOSONG } from "@/lib/master/ruangan/alamat";
import { galatUnit } from "@/lib/master/ruangan/periksa";
import { cn } from "@/lib/utils";
import {
  type OrganizationNode, type AnyNode, type OrgType,
  ORG_TYPE_CFG, getAncestors, getRSRoot, isRSRoot,
} from "../ruanganShared";
import { BagianAlamat } from "./alamat/BagianAlamat";
import { RincianAlamat } from "./alamat/RincianAlamat";
import { KakiNode } from "./KakiNode";
import { useFormNode } from "./useFormNode";

interface OrganizationFormProps {
  node: OrganizationNode;
  nodes: AnyNode[];
  childCount: number;
  onSave: (next: OrganizationNode) => void | Promise<void>;
  onDelete: (node: AnyNode) => void | Promise<void>;
}

const ORG_TYPE_OPTIONS: OrgType[] = ["dept", "dept-clin", "team", "prov"];

export default function OrganizationForm({
  node, nodes, childCount, onSave, onDelete,
}: OrganizationFormProps) {
  const alamatRs = getRSRoot(nodes)?.alamat ?? ALAMAT_KOSONG;
  const [gpsOpen, setGpsOpen] = useState(!!node.gps);
  const { id, form, dirty, memproses, galat, ubah, simpan, tanda, medan } = useFormNode<OrganizationNode>(node, galatUnit, onSave);
  const gpsTampil = gpsOpen || !!galat["gps.lat"] || !!galat["gps.lng"];

  const isRoot = isRSRoot(node);
  const ancestors = useMemo(() => getAncestors(nodes, node), [nodes, node]);

  const update = <K extends keyof OrganizationNode>(key: K, value: OrganizationNode[K]) =>
    ubah({ [key]: value } as Partial<OrganizationNode>);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void simpan(form);
  };

  const headerCfg = isRoot
    ? { bg: "bg-sky-50", ring: "ring-sky-100", text: "text-sky-700", label: "RS Induk", Icon: Hospital }
    : { bg: "bg-teal-50", ring: "ring-teal-100", text: "text-teal-600", label: "Unit / Organisasi", Icon: Building2 };

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {/* Header + breadcrumb */}
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2.5">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl ring-2", headerCfg.bg, headerCfg.ring)}>
              <headerCfg.Icon size={16} className={headerCfg.text} />
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-[10px] font-semibold uppercase tracking-wider", headerCfg.text)}>
                {headerCfg.label}
              </p>
              <h2 className="truncate text-sm font-bold text-slate-900">{form.name || "Unit Baru"}</h2>
            </div>
          </div>
          {ancestors.length > 1 && <Breadcrumb ancestors={ancestors} />}
        </div>
        {!isRoot && childCount === 0 && (
          <button
            type="button"
            onClick={() => onDelete(node)}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2 py-1.5 text-[10px] font-semibold text-rose-600 transition hover:bg-rose-50"
          >
            <Trash2 size={11} />
            Hapus
          </button>
        )}
      </div>

      {isRoot && <RSRootBanner />}

      {/* Section: Identitas */}
      <FormSection title="Identitas Unit">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Nama Unit" required {...medan("nama")}>
            <input
              type="text"
              value={form.name}
              onChange={(e) => update("name", e.target.value)}
              required
              disabled={isRoot}
              {...tanda("nama")}
              className={fieldCls}
              placeholder="Mis. Instalasi Rawat Inap"
            />
          </Field>
          <Field label="Kode Unit" hint={isRoot ? undefined : "Kode unik otomatis — boleh diubah"} {...medan("kode")}>
            <input
              type="text"
              value={form.kode}
              onChange={(e) => update("kode", e.target.value.toUpperCase())}
              disabled={isRoot}
              {...tanda("kode")}
              className={cn(fieldCls, "font-mono uppercase")}
              placeholder="UN2606001"
            />
          </Field>
          <Field label="Telepon" {...medan("telp")}>
            <input
              type="tel"
              value={form.telp}
              onChange={(e) => update("telp", e.target.value)}
              disabled={isRoot}
              {...tanda("telp")}
              className={fieldCls}
            />
          </Field>
          <Field label="Email" {...medan("email")}>
            <input
              type="email"
              value={form.email ?? ""}
              onChange={(e) => update("email", e.target.value)}
              disabled={isRoot}
              {...tanda("email")}
              className={fieldCls}
            />
          </Field>
        </div>
      </FormSection>

      {/* Section: Klasifikasi (active + orgType) */}
      <FormSection title="Klasifikasi & Status">
        <div className="grid grid-cols-1 gap-3">
          <Field label="Jenis Unit" hint="Klasifikasi internal untuk pengelompokan & filtering">
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {ORG_TYPE_OPTIONS.map((t) => {
                const cfg = ORG_TYPE_CFG[t];
                const active = form.orgType === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => !isRoot && update("orgType", t)}
                    disabled={isRoot}
                    title={cfg.desc}
                    className={cn(
                      "rounded-lg border px-2 py-1.5 text-left transition",
                      active
                        ? cn("border-transparent ring-2 ring-offset-1 ring-teal-300", cfg.bg, cfg.text)
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50",
                      isRoot && "cursor-not-allowed opacity-70",
                    )}
                  >
                    <p className="text-[11px] font-semibold">{cfg.label}</p>
                    <p className="mt-0.5 text-[9px] leading-tight opacity-80">{cfg.desc}</p>
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="Status Aktif" hint="Non-aktifkan unit tanpa menghapus data">
            <button
              type="button"
              onClick={() => !isRoot && update("active", !form.active)}
              disabled={isRoot}
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 transition",
                form.active
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-slate-50 text-slate-500",
                isRoot ? "cursor-not-allowed opacity-70" : "hover:brightness-95",
              )}
            >
              {form.active ? <ToggleRight size={16} /> : <ToggleLeft size={16} />}
              <span className="text-[11px] font-semibold">
                {form.active ? "Aktif" : "Non-Aktif"}
              </span>
            </button>
          </Field>
        </div>
      </FormSection>

      {/* Section: Alamat */}
      <FormSection title="Alamat" icon={<MapPin size={11} />}>
        {isRoot ? (
          <RincianAlamat alamat={form.alamat} />
        ) : (
          <BagianAlamat
            id={id}
            medan="alamat"
            sumber={{
              label: "Ikuti alamat rumah sakit",
              ket: "Diambil dari Profil RS, dan ikut berubah saat alamat di sana diubah. Matikan bila unit ini berada di alamat lain.",
              kosong: "Alamat di Profil RS belum diisi. Unit ini tetap bisa disimpan, dan alamatnya terisi sendiri sesudah Profil RS dilengkapi.",
              alamat: alamatRs,
              tautan: { href: "/ehis-master/profil-rs", label: "Buka Profil RS" },
            }}
            nilai={{ ikut: !!form.ikutAlamatRs, alamat: form.alamat }}
            galat={galat}
            onUbah={({ ikut, alamat }) => ubah({ ikutAlamatRs: ikut, alamat })}
          />
        )}
      </FormSection>

      {/* Section: GPS (collapsible) */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setGpsOpen(!gpsTampil)}
          aria-expanded={gpsTampil}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-left"
        >
          <span className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-slate-500">
              <MapPin size={11} />
            </span>
            <span className="text-[11px] font-bold text-slate-800">Koordinat GPS</span>
            <span className="text-[10px] text-slate-400">(opsional)</span>
          </span>
          <motion.span animate={{ rotate: gpsTampil ? 180 : 0 }} transition={{ duration: 0.15 }}>
            <ChevronDown size={13} className="text-slate-400" />
          </motion.span>
        </button>
        {gpsTampil && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            transition={{ duration: 0.18 }}
            className="overflow-hidden border-t border-slate-100 px-3.5 pb-3.5 pt-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <Field label="Latitude" {...medan("gps.lat")}>
                <input
                  type="number"
                  step="any"
                  value={form.gps?.lat ?? ""}
                  onChange={(e) => update("gps", { lat: parseFloat(e.target.value) || 0, lng: form.gps?.lng ?? 0 })}
                  disabled={isRoot}
                  {...tanda("gps.lat")}
                  className={cn(fieldCls, "font-mono")}
                  placeholder="-6.1944"
                />
              </Field>
              <Field label="Longitude" {...medan("gps.lng")}>
                <input
                  type="number"
                  step="any"
                  value={form.gps?.lng ?? ""}
                  onChange={(e) => update("gps", { lat: form.gps?.lat ?? 0, lng: parseFloat(e.target.value) || 0 })}
                  disabled={isRoot}
                  {...tanda("gps.lng")}
                  className={cn(fieldCls, "font-mono")}
                  placeholder="106.8229"
                />
              </Field>
            </div>
          </motion.div>
        )}
      </div>

      {/* Submit */}
      {!isRoot && <KakiNode dirty={dirty} memproses={memproses} galat={galat} />}
    </form>
  );
}

// ── Sub-components ───────────────────────────────────────

function RSRootBanner() {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50/60 px-3 py-2.5">
      <Lock size={13} className="mt-0.5 shrink-0 text-sky-700" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold text-sky-900">Mengikuti Profil RS — Read Only</p>
        <p className="mt-0.5 text-[10px] leading-relaxed text-sky-800">
          Nama, kode, kontak, dan alamat RS Induk bersumber dari <span className="font-semibold">Profil RS</span>{" "}
          dan diselaraskan otomatis setiap Profil RS disimpan. Sub-unit yang alamatnya masih mewarisi RS Induk
          ikut diperbarui.
        </p>
        <Link
          href="/ehis-master/profil-rs"
          className="mt-1 inline-flex items-center gap-0.5 rounded text-[10.5px] font-semibold text-sky-800 underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600"
        >
          Ubah di Profil RS <ArrowUpRight size={11} aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function Breadcrumb({ ancestors }: { ancestors: AnyNode[] }) {
  return (
    <nav aria-label="Path organisasi" className="mt-2 flex flex-wrap items-center gap-0.5 text-[10px] text-slate-500">
      {ancestors.slice(0, -1).map((a) => (
        <span key={a.id} className="flex items-center gap-0.5">
          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono">{a.name}</span>
          <ChevronRight size={10} className="shrink-0 text-slate-300" />
        </span>
      ))}
    </nav>
  );
}

// ── Shared Field Components (re-used by Location/Bed forms via export) ──

export const fieldCls =
  "w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] text-slate-700 placeholder:text-slate-400 outline-none transition focus:border-teal-400 focus:ring-2 focus:ring-teal-100 aria-invalid:border-rose-400 aria-invalid:ring-2 aria-invalid:ring-rose-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400";

export const selectCls = cn(fieldCls, "appearance-none bg-no-repeat bg-[right_8px_center] pr-7 cursor-pointer");

export function Field({
  label, hint, required, id, galat, children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  id?: string;
  galat?: string;
  children: React.ReactNode;
}) {
  return (
    <div data-medan={id} className="flex flex-col gap-1">
      <label className="flex flex-col gap-1">
        <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          {label}
          {required && <span className="text-rose-500">*</span>}
        </span>
        {children}
        {hint && !galat && <span className="text-[9px] text-slate-400">{hint}</span>}
      </label>
      {galat && (
        <p id={id && `${id}-galat`} className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </div>
  );
}

export function FormSection({
  title, icon, children,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="mb-3 flex items-center gap-1.5">
        {icon && <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-slate-500">{icon}</span>}
        <h3 className="text-[11px] font-bold uppercase tracking-wide text-slate-600">{title}</h3>
      </div>
      {children}
    </div>
  );
}
