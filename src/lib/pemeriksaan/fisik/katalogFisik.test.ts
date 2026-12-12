import { describe, expect, it } from "vitest";
import { SISTEM_BY_KEY, bacaSistem, kategoriImt, periksaIsian, ratakanTemuan } from "./katalogFisik";

describe("bacaSistem — data lama & baru", () => {
  it("string = teks normal lama → normal; teks lain → abnormal; kosong dilewati", () => {
    const paru = SISTEM_BY_KEY.get("toraks_paru")!;
    const r = bacaSistem({ toraks_paru: paru.normalLama, abdomen: "Nyeri tekan epigastrium", mata: "  " });
    expect(r.toraks_paru.status).toBe("normal");
    expect(r.abdomen).toEqual({ status: "abnormal", teks: "Nyeri tekan epigastrium", temuan: [] });
    expect(r.mata).toBeUndefined();
  });

  it("bentuk baru dibaca apa adanya; status tak dikenal dibuang", () => {
    const r = bacaSistem({ jantung: { status: "abnormal", teks: "", temuan: ["murmur"] }, leher: { status: "x" } });
    expect(r.jantung.temuan).toEqual(["murmur"]);
    expect(r.leher).toBeUndefined();
  });
});

describe("periksaIsian", () => {
  it("wajib minimal satu sistem diperiksa", () => {
    expect(periksaIsian({}).map((g) => g.kunci)).toEqual(["sistem"]);
  });

  it("abnormal tanpa teks & temuan ditolak; dengan temuan cepat diterima", () => {
    expect(periksaIsian({ abdomen: { status: "abnormal", teks: " ", temuan: [] } })[0].kunci).toBe("sistem.abdomen");
    expect(periksaIsian({ abdomen: { status: "abnormal", teks: "", temuan: ["defans"] } })).toEqual([]);
  });

  it("menolak sistem/temuan asing dan temuan pada status normal", () => {
    expect(periksaIsian({ ginjal: { status: "normal", teks: "", temuan: [] } })).toHaveLength(1);
    expect(periksaIsian({ abdomen: { status: "abnormal", teks: "x", temuan: ["murmur"] } })).toHaveLength(1);
    expect(periksaIsian({ abdomen: { status: "normal", teks: "x", temuan: ["defans"] } })).toHaveLength(1);
  });
});

it("ratakanTemuan hanya dari sistem abnormal", () => {
  expect(ratakanTemuan({
    abdomen: { status: "abnormal", teks: "", temuan: ["asites"] },
    kulit: { status: "normal", teks: "ok", temuan: [] },
  })).toEqual(["abdomen.asites"]);
});

it("kategoriImt memakai ambang Kemenkes", () => {
  expect(kategoriImt(16.5).label).toBe("Kurus berat");
  expect(kategoriImt(18.5).label).toBe("Normal");
  expect(kategoriImt(25).label).toBe("Normal");
  expect(kategoriImt(26).label).toBe("Gemuk ringan");
  expect(kategoriImt(27.5).label).toBe("Gemuk berat");
});
