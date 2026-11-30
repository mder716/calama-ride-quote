import { describe, it, expect } from "vitest";
import { rentalBlocks, civilToInstant, quote, commitDraft, emptyFields, CATALOG_VERSION, BLOCK_MS, validate } from "@/lib/rental";

const now = Date.parse("2026-11-30T12:00:00Z");
const fields = { ...emptyFields(), name: "Ana", email: "ana@mail.cl", vehicleId: "yaris", pickup: "2026-12-02T10:00", dropoff: "2026-12-04T11:00", location: "Oficina" as const, ageAndCard: true };

describe("bloques de 24h", () => {
  it("redondea hacia arriba: 49h son 3 días", () => {
    expect(rentalBlocks(0, 49 * 3600e3)).toBe(3);
  });
  it("24h exactas son 1 día", () => expect(rentalBlocks(0, BLOCK_MS)).toBe(1));
  it("usa instantes, no fechas civiles (cambio de hora en Chile)", () => {
    // 2027-04-04 Chile vuelve a UTC-4: 2 días civiles duran 49h
    const p = civilToInstant("2027-04-03T10:00")!;
    const d = civilToInstant("2027-04-05T10:00")!;
    expect((d - p) / 3600e3).toBe(49);
    expect(rentalBlocks(p, d)).toBe(3);
  });
  it("IVA 19%", () => expect(quote(32000, 3)).toEqual({ days: 3, subtotal: 96000, iva: 18240, total: 114240 }));
});

describe("motor de reglas", () => {
  const draft = { tempId: "t1", catalogVersion: CATALOG_VERSION, updatedAt: "", fields };
  it("guarda una vez y numera", () => {
    const r = commitDraft(draft, [], 0, now);
    expect(r.ok && r.saved.folio).toBe("CLM-0001");
    if (r.ok) expect(commitDraft(draft, r.list, r.seq, now).ok).toBe(false);
  });
  it("rechaza sin tocar la lista anterior", () => {
    const list: never[] = [];
    const r = commitDraft({ ...draft, fields: { ...fields, dropoff: "2026-12-03T09:00" } }, list, 0, now);
    expect(r.ok).toBe(false);
    expect(list).toHaveLength(0);
  });
  it("retiro desde mañana", () => {
    expect(validate({ ...fields, pickup: "2026-11-30T20:00" }, now).pickup).toBeDefined();
  });
});
