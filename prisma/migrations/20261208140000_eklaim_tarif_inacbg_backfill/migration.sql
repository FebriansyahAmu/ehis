-- Perbaikan data (2026-12-08): E-Klaim 5.10 menaruh tarif INA-CBG di tingkat atas `response_inacbg.tariff`,
-- bukan `cbg.tariff`. Hasil grouping INA-CBG valid yang tercatat Rp 0 diisi ulang dari respons tersimpan.
-- Hanya baris bertarif 0 yang punya `tariff` berupa angka; baris `X…` (tidak valid) dan hasil Tarik (respons
-- NULL) tidak tersentuh. Idempoten.
UPDATE "eklaim"."grouping_run"
SET "tarif" = ROUND((("respons" ->> 'tariff'))::numeric)::int
WHERE "sistem" = 'inacbg'
  AND "valid" = true
  AND "tarif" = 0
  AND "respons" ? 'tariff'
  AND ("respons" ->> 'tariff') ~ '^[0-9]+(\.[0-9]+)?$';
