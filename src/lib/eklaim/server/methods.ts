/**
 * Katalog 34 method Web Service E-Klaim 5.10.x (EKLAIM-WS-CONTRACTS §2, C-M01–C-M34). Nama method
 * DIPUSATKAN di sini (EKL-R5) karena manual menulis ejaan berbeda di changelog vs halaman method —
 * mis. `idrg_diagnose_set` (changelog) vs `idrg_diagnosa_set` (halaman method). **[verifikasi]** ejaan
 * kabel pada instance E-Klaim uji (PRD Q-E1); cukup ubah nilai di bawah, pemanggil tidak berubah.
 *
 * `metaKunci` = kunci yang ditaruh di `metadata` selain `method` (C-T4); sisanya di `data`.
 */

export const METHOD = {
  // 2.1 Pasien & klaim dasar
  newClaim: "new_claim", // C-M01
  updatePatient: "update_patient", // C-M02
  deletePatient: "delete_patient", // C-M03
  setClaimData: "set_claim_data", // C-M04
  // 2.2 Koding & grouping iDRG
  idrgDiagnosaSet: "idrg_diagnosa_set", // C-M05 [ejaan teruji dev 2026-12-04]
  idrgDiagnosaGet: "idrg_diagnosa_get", // C-M06 [ejaan teruji dev 2026-12-04]
  idrgProcedureSet: "idrg_procedure_set", // C-M07
  idrgProcedureGet: "idrg_procedure_get", // C-M08
  grouper: "grouper", // C-M09/10/16/17 (stage & grouper di metadata)
  idrgGrouperFinal: "idrg_grouper_final", // C-M11
  idrgGrouperReedit: "idrg_grouper_reedit", // C-M12
  // 2.3 Koding & grouping INA-CBG
  idrgToInacbgImport: "idrg_to_inacbg_import", // C-M13
  inacbgDiagnosaSet: "inacbg_diagnosa_set", // C-M14
  inacbgProcedureSet: "inacbg_procedure_set", // C-M15
  inacbgGrouperFinal: "inacbg_grouper_final", // C-M18
  inacbgGrouperReedit: "inacbg_grouper_reedit", // C-M19
  // 2.4 Finalisasi, pengiriman, status
  claimFinal: "claim_final", // C-M20
  reeditClaim: "reedit_claim", // C-M21
  sendClaim: "send_claim", // C-M22
  sendClaimIndividual: "send_claim_individual", // C-M23
  getClaimData: "get_claim_data", // C-M24
  getClaimStatus: "get_claim_status", // C-M25
  deleteClaim: "delete_claim", // C-M26
  claimPrint: "claim_print", // C-M27
  // 2.5 Referensi, program khusus, TB
  searchDiagnosisInagrouper: "search_diagnosis_inagrouper", // C-M28
  searchProceduresInagrouper: "search_procedures_inagrouper", // C-M29
  searchDiagnosis: "search_diagnosis", // C-M30
  searchProcedures: "search_procedures", // C-M31
  generateClaimNumber: "generate_claim_number", // C-M32 (di luar lingkup tahap awal)
  sitbValidate: "sitb_validate", // C-M33
  sitbInvalidate: "sitb_invalidate", // C-M34
} as const;

export type MethodKunci = keyof typeof METHOD;
export type MethodWs = (typeof METHOD)[MethodKunci];

/**
 * Kunci WAJIB di `metadata` (bukan `data`) per method (C-T4) — konektor menolak panggilan tanpa kunci ini
 * sebelum menyentuh jaringan. Grouper membawa `stage` & `grouper`; `set_claim_data` & koding iDRG membawa
 * `nomor_sep` (iDRG: teruji dev 2026-12-04, E2030 bila hanya di data); `update_patient` membawa `nomor_rm`.
 */
export const META_KUNCI: Partial<Record<MethodWs, readonly string[]>> = {
  [METHOD.grouper]: ["stage", "grouper"],
  [METHOD.setClaimData]: ["nomor_sep"],
  [METHOD.updatePatient]: ["nomor_rm"],
  [METHOD.idrgDiagnosaSet]: ["nomor_sep"],
  [METHOD.idrgProcedureSet]: ["nomor_sep"],
};

/** Label audit yang membedakan grouper per sistem & stage (mis. "grouper · idrg · stage 1"). */
export function labelMethod(method: MethodWs, meta?: Record<string, string>): string {
  if (method === METHOD.grouper && meta?.grouper && meta.stage) return `grouper · ${meta.grouper} · stage ${meta.stage}`;
  return method;
}

/** Method yang mengubah data di E-Klaim — dikunci per No. SEP (EKL-R4). */
export const METHOD_TULIS: ReadonlySet<MethodWs> = new Set<MethodWs>([
  METHOD.newClaim,
  METHOD.updatePatient,
  METHOD.deletePatient,
  METHOD.setClaimData,
  METHOD.idrgDiagnosaSet,
  METHOD.idrgProcedureSet,
  METHOD.grouper,
  METHOD.idrgGrouperFinal,
  METHOD.idrgGrouperReedit,
  METHOD.idrgToInacbgImport,
  METHOD.inacbgDiagnosaSet,
  METHOD.inacbgProcedureSet,
  METHOD.inacbgGrouperFinal,
  METHOD.inacbgGrouperReedit,
  METHOD.claimFinal,
  METHOD.reeditClaim,
  METHOD.sendClaim,
  METHOD.sendClaimIndividual,
  METHOD.deleteClaim,
  METHOD.sitbValidate,
  METHOD.sitbInvalidate,
]);
