# EHIS Backend — Domain: **Auth** (Authentication · Session · RBAC/ABAC)

> Identitas, sesi, dan otorisasi seluruh sistem. **Dibangun di B0** (auth seam) sebelum domain lain — tapi
> enforcement RBAC penuh menyusul bertahap (di awal cukup identitas + audit jalan).
>
> ⚖️ **Mewarisi [BACKEND-FLOWS.md](BACKEND-FLOWS.md)** — terutama §6 (Authz 4 lapis). Bila konflik, FLOWS menang.
> **Terkait:** [BACKEND-ENCOUNTER.md](BACKEND-ENCOUNTER.md) · [TODOS_BACKEND.md](../.docs/TODOS_BACKEND.md) (B0/B1.9 RBAC) · memori `project_backend_stack`.
> Label dan warna peran di layar: [peran.ts](../src/lib/pengguna/peran.ts) · [rbacShared.ts](../src/components/master/mapping/rbac/rbacShared.ts).
>
> **Model auth:** **hybrid** — JWT access pendek + DB refresh rotating + status dan versi sesi dicocokkan ke database tiap permintaan (simpanan 5 detik di memori, 2026-12-27).
> **Lapisan sesi:** **custom JWT (`jose`)** — bukan Auth.js v5 (keputusan ulang 2026-06-07 §10 #7).
> **Status:** ✅ **AKTIF & ditegakkan (`AUTH_ENFORCE=true`, 2026-06-07)** — login/refresh/logout/me · JWT issue/verify · refresh rotation + reuse detection · lockout DB · RBAC seed (96 perm/183 grant) · proxy optimistic · FE wiring (SessionContext/Navbar). Akun `superadmin` (Admin global) terverifikasi; smoke-test enforce lulus. Tersisa: ABAC `requireScope` (sebelum modul klinis) + `AUTH_SECRET` prod + hardening (Redis/argon2id/audit) — lihat §11.

---

## 1. Scope domain

**Auth OWNS:**
- Identitas user (`User`), kredensial (argon2id), status akun (aktif/suspend/lock).
- Sesi: access JWT pendek + refresh token DB (rotating) + pemeriksaan sesi ke database.
- **Enforcement** authz 4 lapis (FLOWS §6): AuthN · RBAC · ABAC/unit-scope · IDOR helper.
- Guard helpers yang dipakai semua domain: `requireAuth` · `requirePermission` · `requireScope`.
- `proxy.ts` (optimistic redirect) + Auth.js v5 wiring.

**Auth TIDAK owns** (delegasi):
- **Matriks RBAC** (Role × leaf → actions) = **master data**, dikelola di **Mapping Hub** (`/ehis-master/mapping/rbac`) → domain Master. Auth meng-*konsumsi* + *enforce* + cache.
- Data dokter/nakes → domain Patient/Master (`User.dokterId` link).
- Audit log → **BACKEND-AUDIT** (Auth hanya emit event login/logout/revoke).

> **Boundary penting:** *siapa boleh apa* (kebijakan) diatur Admin di Mapping Hub (data). *Memaksakan* kebijakan itu (enforcement) = Auth. Pisahkan policy vs enforcement.

---

## 2. Entity model

> Semua tabel domain ini di Postgres schema **`auth`** (`@@schema("auth")`) — lihat FLOWS §9 topologi multi-schema.

### 2.1 `User`
| Field | Catatan |
|---|---|
| `id` PK | UUID v7 (`@default(uuid(7)) @db.Uuid`) |
| `username` unique · `email` (citext) unique | |
| `passwordHash` | **argon2id** (bukan bcrypt; tunable) |
| roles → **`UserRole` (M:N)** | **multi-role** (keputusan terkunci). Permission efektif = **union** semua role per leaf/action (§2.2) |
| `dokterId` FK→Practitioner nullable | link untuk role klinis (Dokter/SpPK/SpRad) |
| `status` enum | `Active`\|`Suspended`\|`Locked` |
| `tokenVersion` int default 0 | **bump = semua access token lama ditolak** (dicek tiap permintaan ke database, simpanan 5 detik) |
| `mfaEnabled` bool · `mfaSecret` (encrypted) nullable | TOTP — **DITUNDA pasca-MVP**; field disiapkan (forward-compat) |
| `failedLoginCount` int · `lockedUntil` datetime nullable | brute-force lockout |
| `lastLoginAt` · `createdAt`/`updatedAt`/`deletedAt` | soft-delete |

### 2.2 `Role` · `Permission` · `RolePermission` *(matriks = master data, di-seed dari mock)*
- **`Role`** — 9 baris: `Admin · Dokter · Perawat · Apoteker · Radiografer · SpPK · SpRad · Kasir · Registrasi`. (`key`, `name`, `description`, **`unitScoped: boolean`** — global vs unit-scoped, lihat §2.3).
- **`UserRole`** — join **M:N** `(userId, roleId)`. **Permission efektif user = UNION** `grantedActions` lintas semua role-nya per leaf (paling permisif menang). Cache `perm:user:{userId}` (invalidate saat role/RBAC user berubah).
- **`Permission`** — **atomik per (resource × action)** dari `PERMISSION_TREE` (28 leaf × aksi ≈ 100 baris). Field: `resource` (leaf key mis. `clinical.cppt`), `action` (CrudAction), `kode` unik (`clinical.cppt:update`), `nama`, `modul`. *(Relasional & ternormalisasi — bukan `actions[]` array; selaras referensi `usr_permission`.)*
- **`RolePermission`** — **join murni** `(roleId, permissionId)` = `RBACMap`. Matrix leaf→actions[] untuk UI = hasil **derive** dari join ini. Editable di Mapping Hub. Seed dari `ROLE_DEFAULT_GRANTS`.
- **`CrudAction`** enum = `read · create · update · delete · export` (5).

### 2.3 `UserUnitScope` *(ABAC — least privilege)*
- `(userId, unitId/unitKey)` — unit yang boleh diakses user (mis. Perawat hanya ICU). Sumber: `Pengguna.unitAssignment` (Mapping Hub).
- **Semantik kosong (terkunci, best practice least-privilege):**
  - **Role global** (`Role.unitScoped=false` — Admin/Registrasi/Kasir) → cek unit-scope **di-bypass**, akses semua unit.
  - **Role unit-scoped** (`unitScoped=true` — Perawat/Dokter) → **wajib ≥1 unit**; `UserUnitScope` kosong = **tolak** akses data klinis (fail-closed).
- **`UserUnitScope` (ABAC operasional) ≠ `master.Pegawai.unitKerja` (penempatan HR)** — dua lapisan beda, **jangan dijadikan satu pemilik ganda** (anti divergensi):
  - `Pegawai.unitKerja` = **fakta HR / org chart** ("tercatat di unit/departemen mana"). Konvensi **1 home unit**. **Tidak** dipakai untuk kontrol akses.
  - `UserUnitScope` = **cakupan akses operasional** ("boleh layani/akses data unit mana", N:N, time-bound bila perlu). **Sumber kebenaran** untuk ABAC; **editor tunggal = Mapping Hub SDM Assignment**.
  - **Seed-on-provision (pola terkunci):** unit yang dipilih saat buat akun ditulis **SEKALI** ke `UserUnitScope` dalam transaksi provisioning (idealnya **wizard Step 3 "Unit Akses"**) → cegah role unit-scoped lahir dengan scope kosong. Setelah itu, perubahan **hanya** di Mapping Hub; UI entitas read-only + `MappingSourceBadge`.
  - **Status interim (pra-auth-runtime):** field Unit Kerja di wizard sementara **multi-select** (lihat [TECH_DEBT](../TECH_DEBT.md)) berperan sebagai **seed** saja. Saat auth runtime dibangun: pindah pemilih multi ke Step 3 (tulis `UserUnitScope`), `unitKerja` balik **single home**, dan migrasi kosakata unit SDM Assignment (`UNIT_LIST`/`POLI_LIST` legacy) → **id `master.ruangan`** (target FK `unitId`).

### 2.4 `RefreshToken` (sesi)
| Field | Catatan |
|---|---|
| `id` PK · `userId` FK | |
| `tokenHash` | refresh token di-hash (jangan simpan plaintext) |
| `familyId` | grup rotasi — **reuse detection** |
| `expiresAt` | **3 jam** (idle timeout; sliding — di-perpanjang saat rotasi) |
| `revokedAt` nullable · `replacedById` nullable | rotasi/cabut |
| `ip` · `userAgent` · `createdAt` · `lastUsedAt` | audit sesi (UU PDP) |

### 2.5 Pemeriksaan sesi dan riwayat akun (2026-12-27)
- [periksaSesi](../src/lib/auth/periksaSesi.ts) mencocokkan `status` dan `tokenVersion` di token dengan database. Hasilnya disimpan di memori paling lama 5 detik per akun, dan permintaan yang bersamaan berbagi satu pembacaan. Simpanan yang tidak cocok selalu dibaca ulang sebelum menolak, jadi token baru langsung diterima.
- Token yang ditolak karena versinya berubah (peran, unit kerja, atau kata sandi) dijawab 401 dengan `details.sesiBerubah`. Permintaan biasa menyegarkan sesi seperti biasa. Permintaan berkala (`tanpaPulihSesi`) menyegarkan sekali tanpa membuka dialog masuk ([segarkanDiam](../src/lib/sesi/segarSesi.ts)), jadi layar yang memuat ulang sendiri tidak berhenti.
- Database yang gagal dibaca = galat server, bukan "sesi habis", supaya petugas tidak diminta masuk lagi tanpa sebab. Penjaga halaman memakai [actorHalaman](../src/lib/auth/actorHalaman.ts): dialihkan ke halaman masuk hanya bila sesinya ditolak, selain itu tampil [halaman galat](../src/app/error.tsx) dengan tombol Coba lagi.
- `auth.riwayat_akun` menyimpan perubahan akun dan hanya bisa ditambah. **Kode baru yang mengubah peran, status, kata sandi, atau unit kerja wajib memanggil `catat` di [pengubahAkun](../src/lib/services/pengguna/pengubahAkun.ts)** di transaksi yang sama. `catat` menulis riwayat, menaikkan `tokenVersion`, dan mencabut token penyegar bila perlu.
- Belum ada: blocklist per token sesudah keluar (SG-43) dan batas percobaan masuk per IP.

---

## 3. Lifecycle sesi (state machine)

```
Login (kredensial) ─▶ Active ─(access exp 30m)─▶ Refresh(rotate) ─▶ Active …  [refresh idle 3h]
       │                     │
       │                     ├─(logout / idle timeout)─▶ Revoked (sesi ini)
       └─(gagal Nx)─▶ Locked └─(revoke-all: bump tokenVersion)─▶ Revoked (semua sesi user)
```

### Alur inti

**Login** — verifikasi `username`+password (argon2id) →
- terbitkan **access JWT** (**30m**; claims: `sub`, `roles[]`, `tokenVersion`, `jti`, `exp`, opsional `unitScope[]`),
- terbitkan **refresh token** (random, simpan **hash** di `RefreshToken`, set cookie httpOnly),
- catat `lastLoginAt` + emit audit `LOGIN`. Rate-limit + reset `failedLoginCount`.

**Per request (jalur panas)** — verify signature JWT (in-memory) → status akun aktif **dan** `tokenVersion` cocok dengan database (§2.5) → lolos. Paling banyak satu pembacaan per akun tiap 5 detik per proses.

**Refresh** — access expired → kirim refresh → cek hash di DB + belum revoked + belum expired → **rotasi**: terbitkan refresh baru, `revokedAt` yang lama, link `replacedById`. **Reuse detection:** bila refresh sudah-revoked dipakai lagi → indikasi pencurian → revoke seluruh `familyId` + bump `tokenVersion`. Bila keluarganya sudah tercabut semua (keluar, kata sandi baru, ditangguhkan), token itu hanya ditolak dan perangkat lain tidak terganggu.

**Revoke instan** — logout 1 device: revoke refresh (access token lama masih berlaku sampai habis masanya, SG-43). Revoke semua (akun ditangguhkan, dinonaktifkan, pegawai dihapus, kata sandi baru): **bump `tokenVersion`** + cabut refresh → ditolak paling lama 5 detik kemudian. Peran atau unit kerja berubah: bump saja, jadi sesi disegarkan sendiri dengan hak yang baru.

**Lockout** — `failedLoginCount ≥ N` → set `lockedUntil` (backoff). Rate-limit Redis per IP+username.

---

## 4. Layer breakdown

### 4.1 `proxy.ts` (Next.js 16 — **Node.js runtime**, optimistic saja) ✅ DIBUAT [src/proxy.ts](../src/proxy.ts)
- ⚠️ **Koreksi**: proxy v16 **default Node.js runtime** (bukan edge; `runtime` config dilarang di proxy). Konvensi `proxy` = rename dari `middleware` sejak Next v16.0.0.
- Cek **cookie sesi ADA** (`ehis_rt`/`ehis_at`) → bila tidak → redirect `/login` (+ `?next=`). Di-gate `AUTH_ENFORCE` (false = no-op).
- **❌ TIDAK** verify signature/Redis/RBAC di sini (FLOWS §6 — bisa di-bypass; Next menyarankan proxy "last resort" & selalu verifikasi ulang di server). `config.matcher` untuk page routes.
- ⏳ `correlationId` belum (TODO).

### 4.2 Guards — `lib/auth/guards.ts` (dipakai semua Route)
- `requireAuth(req) → Actor` — verify JWT + Redis revoke check; gagal → `UNAUTHENTICATED` (401).
- `requirePermission(actor, leafKey, action)` — cek **union** `RolePermission` semua role actor (cache `perm:user:{id}`); gagal → `FORBIDDEN` (403).
- `requireScope(actor, unit)` — role global bypass; role unit-scoped cek `UserUnitScope` (kosong → tolak); di luar → `FORBIDDEN`/`NOT_FOUND`.
- `Actor = { userId, roles[], unitScope[], dokterId? }` — diteruskan ke Service untuk authz row-level (IDOR).

### 4.3 Service — `lib/services/authService.ts`
- `login(credentials, ctx)` · `refresh(token, ctx)` · `logout(jti)` · `revokeAllSessions(userId)` · `verifyMfa()` · `changePassword()`.
- Transaksi untuk rotasi refresh. Emit audit. Inject `clock`/`genId` (FLOWS §14).
- `getPermissions(role)` — baca `RolePermission` (cache-aside Redis `perm:{roleId}`).

### 4.4 DAL — `lib/dal/authDal.ts`
- `findUserByUsername` · `findRefreshByHash` · `createRefresh`/`rotateRefresh`/`revokeRefreshFamily` · `bumpTokenVersion` · `incFailedLogin`/`resetFailedLogin`.

### 4.5 Schema/DTO — `lib/schemas/auth.ts` (Zod)
- `LoginInput` (username, password, mfaCode?), `RefreshInput`. Output: **tak pernah** kirim hash/secret.

### 4.6 API — `app/api/v1/auth/*`
| Method | Path | Service |
|---|---|---|
| POST | `/api/v1/auth/login` | `login` |
| POST | `/api/v1/auth/refresh` | `refresh` |
| POST | `/api/v1/auth/logout` | `logout` |
| POST | `/api/v1/auth/mfa/verify` | `verifyMfa` |
| GET | `/api/v1/auth/me` | session + permissions (untuk UI gating) |

### 4.7 ~~Auth.js v5 wiring~~ → **DIGANTI: custom JWT (`jose`)** (Keputusan 2026-06-07 §10 #7)
> Auth.js v5 **tidak jadi dipakai**. Alasan: mekanisme berat (refresh rotation, reuse detection, revocation, lockout) memang sudah "lapisan kita"; dengan Redis ditunda, Auth.js tinggal shell cookie/credentials yang nilainya tipis. Custom `jose` lebih pas dengan `route()`+`Actor`+`RefreshToken` yang sudah ada (lihat §11). SSO/OIDC nanti tetap bisa ditambah di belakang seam `getActor` tanpa bongkar route/service.
- **Implementasi nyata:** [jwt.ts](../src/lib/auth/jwt.ts) (issue/verify HS256, clock injectable) · [tokens.ts](../src/lib/auth/tokens.ts) (refresh opaque + SHA-256) · [cookies.ts](../src/lib/auth/cookies.ts) (httpOnly `ehis_at`/`ehis_rt`) · [authService.ts](../src/lib/services/authService.ts) · [authDal.ts](../src/lib/dal/authDal.ts) · [rbacCache.ts](../src/lib/auth/rbacCache.ts) (in-process, pengganti cache Redis `perm:`).
- **Seam:** `getActor`/`getServerActor` ([actor.ts](../src/lib/auth/actor.ts)) verify JWT → `Actor`; permission di-expand dari `roles` via rbacCache. Signature tetap → route/service tak berubah.

---

## 5. Event (audit)
Emit ke **BACKEND-AUDIT**: `LOGIN`, `LOGIN_FAILED`, `LOGOUT`, `REFRESH`, `REVOKE_ALL`, `PASSWORD_CHANGE`, `MFA_ENABLED`, `ACCOUNT_LOCKED`. Simpan ip/ua/actor. **PII-scrubbing** — jangan log password/token.

---

## 6. Indexing
- `User.username` unique, `User.email` unique, `User.roleId`.
- `RefreshToken.tokenHash` unique, `(userId, revokedAt)`, `familyId`.
- `RolePermission (roleId, permissionKey)` unique composite.
- `UserUnitScope (userId, unitId)` unique composite.

---

## 7. Failure modes

| Skenario | Penanganan |
|---|---|
| Brute-force login | rate-limit Redis + `failedLoginCount`→`lockedUntil` (backoff) |
| Refresh token dicuri & dipakai ulang | reuse detection (familyId revoked) → cabut semua sesi user |
| Pecat staf / ganti password | akun ikut nonaktif saat pegawainya dihapus atau dinonaktifkan ([akunPegawaiService](../src/lib/services/pengguna/akunPegawaiService.ts)) · bump `tokenVersion` + cabut refresh (≤ 5 detik) |
| RBAC matrix berubah di Mapping Hub | invalidate cache `perm:{roleId}` |
| **Database tidak menjawab** | Permintaan gagal dengan galat server dan bisa dicoba lagi, sesi tidak dianggap habis. Redis tidak dipakai. |
| Clock skew JWT | toleransi kecil; `clock` injectable |

---

## 8. Migrasi mock → DB

- **Tak ada auth di frontend saat ini** — semua route terbuka. Frontend marker `// TODO(RBAC-B0)` (mis. di Antrean Pengaturan Hak Akses) menunggu domain ini.
- **Seed dari mock**: `Role` (9) + `Permission` (28 leaf dari `PERMISSION_TREE`) + `RolePermission` (dari `ROLE_DEFAULT_GRANTS`) + `User` contoh per role. `UserUnitScope` dari `Pengguna.unitAssignment`.
- **Frontend swap**: tambah login page + `/me` untuk UI permission-gating (sembunyikan menu/aksi sesuai `RolePermission`). Mapping Hub RBAC pane → `PUT /api/master/mapping/rbac` (domain Master) yang menulis `RolePermission` + invalidate cache Auth.
- Enforcement bertahap: B0 = identitas + audit jalan (gate longgar); kemudian aktifkan `requirePermission`/`requireScope` per modul.

---

## 9. Task checklist  *(status 2026-06-07 — auth AKTIF `AUTH_ENFORCE=true`)*

Legenda: `[x]` selesai · `[~]` sebagian/diadaptasi · `[ ]` belum · ⏳ sengaja ditunda.

### AUTH0 — Schema & seed
- [x] Prisma model `User`/`Role`(+`unitScoped`)/`UserRole`(M:N)/`Permission`/`RolePermission`/`UserUnitScope`/`RefreshToken` + enum `CrudAction`/`UserStatus`.
- [x] Index (§6) + unique constraints.
- [x] Seed: Role (9) ✅ · **Permission (96) + RolePermission (183)** ✅ dari `rbacShared` ([seed_rbac](../prisma/migrations/20260607120000_seed_rbac/migration.sql) + [add_sdm_perms](../prisma/migrations/20260607130000_rbac_add_sdm_perms/migration.sql) — selaras resource-key route: `registration.pasien` · `master.pegawai` · `master.penugasan-ruangan`) · `unitScoped` Kasir/Registrasi → global ✅. **Akun `superadmin` (Admin global) ada ✅ (bootstrap beres)** · password **scrypt** (argon2id ⏳).

### AUTH1 — Core hybrid
- [~] `lib/auth`: hash **scrypt** ✅ (argon2id ⏳ swap) · JWT issue/verify (`jose`, inject `clock`) ✅ · refresh rotation + **reuse detection** ✅ · **pencabutan sesi lewat database** ✅ (2026-12-27, ≤ 5 detik, §2.5).
- [~] `authService` login/refresh/logout/revokeAll/changePassword ✅ · **lockout DB** ✅ · **rate-limit Redis ⏳ ditunda**.
- [x] `authDal`.

### AUTH2 — ~~Auth.js v5~~ → custom `jose` + proxy
- [~] **Auth.js v5 DIGANTI custom JWT (`jose`)** (§4.7, §10 #7) — Credentials/JWT-strategy tak dipakai.
- [x] `proxy.ts` optimistic redirect ✅ (gated `AUTH_ENFORCE`) — tanpa sesi → **307 ke `/` bersih** (tanpa `?next`, pasca-login selalu ke dashboard). `correlationId` ⏳.

### AUTH3 — Guards & enforcement
- [~] `requireAuth`+`requirePermission` = **`route()` + `getActor` + `assertCan`** ✅ (bentuk beda dari spec, fungsi setara). **`requireScope`/ABAC unit-scope ❌ belum dibangun** (MUST sebelum akun klinis, §11).
- [~] Cache RBAC = **rbacCache in-process** ✅ + `invalidateRbacCache()` (Redis `perm:{roleId}` ⏳).
- [x] Integrasi domain: `getActor` terpasang di **SEMUA** route via `route()` ✅ — enforcement **AKTIF** (`AUTH_ENFORCE=true`). Smoke-test lulus: API tanpa sesi → 401, login creds salah → 401, page → 307 ke `/`.

### AUTH4 — API & UI
- [x] Route `/api/v1/auth/*` login/refresh/logout/me ✅ tipis + envelope (mfa ⏳).
- [~] Login page ✅ (pasca-login → `/ehis-dashboard`) + `SessionContext`/`/me` ✅ + Navbar user+logout ✅ + **silent refresh client (401→refresh→retry)** ✅. **Menu gating via `can()` ✅** (ModuleSwitcher+Sidebar, [TODO-RBAC-MODUL](../.docs/TODO-RBAC-MODUL.md) Fase 2c) + **guard server per-modul `requireModule` ✅** (2d) + **aksi gating `<Can>`** ✅ primitif+contoh (2e, rollout iteratif).

### AUTH5 — Polish *(MFA DITUNDA pasca-MVP)*
- [~] Idle timeout refresh 3h ✅ (struktur). **Security headers ❌** · **SSR auto-refresh ❌** — bukan blocker: page SSR sudah `try/catch` → fallback client-fetch + silent-refresh (§11 SHOULD).
- [~] MFA TOTP — **ditunda**; field `mfaEnabled`/`mfaSecret` di schema (forward-compat).

### AUTH6 — Tests
- [x] Unit: login sukses/gagal/**lockout** · refresh **rotate** · **reuse detection** · revoke/changePassword · JWT round-trip/expiry/tamper. ([authService.test](../src/lib/services/authService.test.ts) · [jwt.test](../src/lib/auth/jwt.test.ts), 16 tes).
- [ ] `requireScope` allow/deny (belum ada) · Integration DAL (refresh family, RLS).

---

## 10. Keputusan (terkunci 2026-06-01)

1. ✅ **Multi-role** — user punya banyak role (`UserRole` M:N). Permission efektif = **union** lintas role (paling permisif menang).
2. ✅ **TTL** — access **30 menit** · refresh **3 jam** (idle timeout, sliding saat rotasi).
3. ✅ **MFA DITUNDA** pasca-MVP — field `mfaEnabled`/`mfaSecret` tetap di schema (forward-compat), enforcement nanti.
4. ✅ **Unit-scope least-privilege** — `Role.unitScoped` flag: role global (Admin/Registrasi/Kasir) bypass; role scoped (Perawat/Dokter) **wajib ≥1 unit**, kosong = tolak data klinis.
5. ✅ **Pencabutan sesi dibaca dari database, bukan Redis** (diganti **2026-12-27**) — setiap permintaan memang sudah memerlukan database, jadi tidak ada titik gagal baru. Lebih dari satu proses server tetap aman, karena tiap proses membaca ulang paling lama 5 detik sekali.
6. ⏳ **SSO/LDAP** — **terbuka** (Credentials lokal dulu; SSO menyusul bila RS punya IdP).
7. ✅ **Lapisan sesi = custom JWT (`jose`), BUKAN Auth.js v5** (keputusan ulang **2026-06-07**). Manfaat Auth.js tipis di arsitektur ini (mekanisme berat sudah custom + Redis ditunda); SSO nanti ditambah di belakang seam `getActor`. Mengganti §4.7 awal.
8. ✅ **Gate bertahap `AUTH_ENFORCE`** (env, **2026-06-07**) — satu sakelar menyatukan enforcement server (`getActor` → 401) + proxy redirect. `false` (default) = transisi/dev terbuka (fallback DEV actor); `true` = proteksi nyata. Cegah lockout pra-bootstrap. **Interim — dihapus saat auth wajib di prod.**
9. ⏳ **Redis ditunda** (**2026-06-07**, belum di-setup) — blocklist `jti` (SG-43), rate-limit, cache `perm:` ditunda. Pencabutan sesi lewat database (§2.5).
10. ✅ **`isSuperuser` ≠ `isGlobal`** (**2026-06-07**, [lib/auth/superuser.ts](../src/lib/auth/superuser.ts)) — bypass RBAC penuh = **`isSuperuser`** (HANYA role Admin, dari `SUPERUSER_ROLE_KEYS`); `assertCan` & `SessionContext.can()` pakai ini. **`isGlobal`** (dari `unitScoped=false`) kembali ke makna aslinya: bypass **unit-scope (ABAC)** saja, BUKAN RBAC. Sebelumnya tertukar → role global (Registrasi/Kasir) keliru bypass seluruh RBAC; kini ditegakkan benar (Fase 1 [TODO-RBAC-MODUL](../.docs/TODO-RBAC-MODUL.md)).

---

## 11. Analisis Gap & MUST-HAVE *(2026-06-07)*

**Posisi sekarang (2026-06-07, diperbarui):** auth **AKTIF & ditegakkan** — `AUTH_ENFORCE=true`. Login/refresh/logout/me, rotasi+reuse-detection, lockout, RBAC seed (96 perm · 183 grant), proxy, dan FE (SessionContext/Navbar/silent-refresh) jalan. Akun **`superadmin`** (role Admin global, scrypt) terverifikasi di DB. Smoke-test enforce lulus: API tanpa sesi → 401, login creds salah → 401, page tanpa sesi → 307 ke `/` (bersih, tanpa `?next`). Sisa = SHOULD/LATER + 1 MUST khusus modul klinis.

### ✅ MUST-HAVE — SUDAH BERES
1. ~~**Bootstrap akun (≥1 Admin).**~~ **DONE** — akun `superadmin` (role Admin `isGlobal`, hash scrypt, Active) sudah ada di DB.
2. ~~**Selaraskan resource-key route ↔ permission ter-seed.**~~ **DONE** — `registration.patient`→`registration.pasien`; `master.pegawai` & `master.penugasan-ruangan` ditambah sebagai leaf di `PERMISSION_TREE` + re-seed (migration `20260607130000_rbac_add_sdm_perms`, 89→96 perm). Sekarang konsisten untuk role non-Admin.

### 🔴 MUST-HAVE — tersisa
3. **ABAC `requireScope` minimal** sebelum modul **klinis** live (akun unit-scoped Perawat/Dokter). `assertCan` baru RBAC; unit-scope belum dicek → role unit-scoped tanpa `UserUnitScope` harus fail-closed terhadap data klinis. **Tak menghalangi** master/registrasi/billing (Admin global + role service global), **wajib untuk klinis**. Belum ada akun klinis → belum menggigit.
4. **`AUTH_SECRET` produksi** yang kuat (bukan default dev) + rencana rotasi, saat deploy. (Saat ini di-generate ke `.env` dev.)

### 🟡 SHOULD / LATER — bukan blocker
- **SSR access-expired:** `getServerActor` belum auto-refresh. **Bukan crash** — kedua page SSR (`/ehis-master/ruangan`, `/ehis-master/mapping`) sudah `try/catch` → fallback client-fetch (memicu silent-refresh). Pasca-30m hanya kehilangan optimasi SSR first-paint, sesi tetap hidup. Tingkatkan nanti (proxy/route rotasi) bila first-paint penting.
- **Redis** (§5): `jti` blocklist (revoke instan), rate-limit login, cache `perm:{roleId}`. Sekarang in-process + degradasi DB.
- **argon2id** swap (format hash self-describing → migrasi mulus).
- **Menu/aksi gating** via `can()` di Sidebar/komponen (kosmetik; server tetap penjaga).
- **Security headers** + `correlationId` di proxy + **audit events** (LOGIN/LOGOUT/REVOKE → BACKEND-AUDIT).
- **MFA TOTP** (field siap).
- **`changePassword` flow FE** + paksa saat `mustChangePassword=true`.

### Urutan aktivasi
~~bootstrap admin~~ → ~~selaraskan resource-key~~ → ~~test login E2E~~ → **`AUTH_ENFORCE=true` ✅ (sekarang)** → (sebelum klinis) tambah `requireScope` → (deploy) `AUTH_SECRET` prod → (hardening) Redis + argon2id + audit + SSR refresh.
