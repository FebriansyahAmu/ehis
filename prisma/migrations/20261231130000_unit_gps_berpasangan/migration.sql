UPDATE master.organization
SET gps_lat = NULL, gps_lng = NULL, version = version + 1, updated_at = now()
WHERE gps_lat = 0 OR gps_lng = 0 OR (gps_lat IS NULL) <> (gps_lng IS NULL);

ALTER TABLE master.organization
  ADD CONSTRAINT organization_gps_pair_chk CHECK ((gps_lat IS NULL) = (gps_lng IS NULL));
