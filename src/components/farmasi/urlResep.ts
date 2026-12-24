const TANPA_NOMOR = "tanpaNomor";

export const URL_FARMASI = "/ehis-care/farmasi";

export const urlResep = (id: string): string => `${URL_FARMASI}/${encodeURIComponent(id)}`;

export const urlTelaahTanpaNomor = (id: string): string => `${urlResep(id)}?${TANPA_NOMOR}=1`;

export const bolehTanpaNomor = (params: Pick<URLSearchParams, "get">): boolean => params.get(TANPA_NOMOR) === "1";
