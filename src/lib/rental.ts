// Motor de reglas y precios del rent a car. Sin dependencias de UI.
export const CATALOG_VERSION = "2026-11-v1";
export const ZONE = "America/Santiago";
export const IVA_RATE = 0.19;
export const BLOCK_MS = 24 * 60 * 60 * 1000;
export const STORAGE_KEY = "rentacar.pedidos.v1";
export const SEQ_KEY = "rentacar.folio.v1";

export type Vehicle = {
  id: string; name: string; year: number; transmission: "Manual" | "Automática";
  traction: "4x2" | "4x4" | "AWD"; dailyRate: number; seats: number;
};

export const FLEET: Vehicle[] = [
  { id: "yaris", name: "Toyota Yaris Sedán", year: 2023, transmission: "Manual", traction: "4x2", dailyRate: 32000, seats: 5 },
  { id: "accent", name: "Hyundai Accent", year: 2024, transmission: "Automática", traction: "4x2", dailyRate: 36000, seats: 5 },
  { id: "creta", name: "Hyundai Creta", year: 2024, transmission: "Automática", traction: "4x2", dailyRate: 45000, seats: 5 },
  { id: "rav4", name: "Toyota RAV4", year: 2023, transmission: "Automática", traction: "AWD", dailyRate: 62000, seats: 5 },
  { id: "hilux", name: "Toyota Hilux Doble Cabina", year: 2024, transmission: "Manual", traction: "4x4", dailyRate: 68000, seats: 5 },
  { id: "fortuner", name: "Toyota Fortuner", year: 2023, transmission: "Automática", traction: "4x4", dailyRate: 78000, seats: 7 },
];

export const LOCATIONS = ["Oficina", "Aeropuerto", "Hotel en la ciudad"] as const;
export type Location = (typeof LOCATIONS)[number];

export type DraftFields = {
  name: string; email: string; vehicleId: string; pickup: string; dropoff: string;
  location: Location | ""; sanPedro: boolean; ageAndCard: boolean;
};

export type Draft = { tempId: string; catalogVersion: string; updatedAt: string; fields: DraftFields };

export type SavedRequest = {
  folio: string; draftId: string; createdAt: string; catalogVersion: string;
  name: string; email: string; vehicleId: string; vehicleName: string;
  zone: string; pickupLocal: string; dropoffLocal: string; pickupInstant: string; dropoffInstant: string;
  location: Location; sanPedro: boolean;
  appliedDailyRate: number; days: number; subtotal: number; iva: number; total: number;
};

export const emptyFields = (): DraftFields => ({
  name: "", email: "", vehicleId: "", pickup: "", dropoff: "", location: "", sanPedro: false, ageAndCard: false,
});

/** Offset (ms) of a zone at a given instant. */
function zoneOffset(instant: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(new Date(instant));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - instant;
}

/** Civil "YYYY-MM-DDTHH:mm" in a zone -> UTC instant (ms), or null. */
export function civilToInstant(civil: string, tz = ZONE): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(civil);
  if (!m) return null;
  const guess = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  let t = guess - zoneOffset(guess, tz);
  t = guess - zoneOffset(t, tz);
  return Number.isFinite(t) ? t : null;
}

/** Start of tomorrow (00:00) in the zone, as an instant. */
export function startOfTomorrow(now: number, tz = ZONE): number {
  const d = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(now));
  const [y, mo, da] = d.split("-").map(Number);
  const next = new Date(Date.UTC(y ?? 0, (mo ?? 1) - 1, (da ?? 1) + 1));
  const iso = next.toISOString().slice(0, 10);
  return civilToInstant(`${iso}T00:00`, tz) ?? now;
}

/** 24h blocks, rounded up, from real instants. */
export function rentalBlocks(pickupMs: number, dropoffMs: number): number {
  const diff = dropoffMs - pickupMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / BLOCK_MS);
}

export function quote(dailyRate: number, days: number) {
  const subtotal = dailyRate * days;
  const iva = Math.round(subtotal * IVA_RATE);
  return { days, subtotal, iva, total: subtotal + iva };
}

export type Errors = Partial<Record<keyof DraftFields, string>>;

export function validate(f: DraftFields, now: number): Errors {
  const e: Errors = {};
  const name = f.name.trim();
  if (!name) e.name = "Ingresa tu nombre.";
  else if (name.length < 2 || name.length > 60) e.name = "El nombre debe tener entre 2 y 60 caracteres.";
  const email = f.email.trim();
  if (!email) e.email = "Ingresa tu email.";
  else if (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) e.email = "El email no tiene un formato válido.";
  if (!FLEET.some((v) => v.id === f.vehicleId)) e.vehicleId = "Elige un vehículo de la flota.";
  const p = civilToInstant(f.pickup);
  const d = civilToInstant(f.dropoff);
  if (p === null) e.pickup = "Indica fecha y hora de retiro.";
  else if (p < startOfTomorrow(now)) e.pickup = "El retiro debe ser desde mañana.";
  if (d === null) e.dropoff = "Indica fecha y hora de devolución.";
  else if (p !== null && d - p < BLOCK_MS) e.dropoff = "La devolución debe ser al menos 24 horas después del retiro.";
  if (!(LOCATIONS as readonly string[]).includes(f.location)) e.location = "Elige un lugar de entrega.";
  if (!f.ageAndCard) e.ageAndCard = "Debes confirmar edad y tarjeta de crédito.";
  return e;
}

export function estimate(f: DraftFields) {
  const v = FLEET.find((x) => x.id === f.vehicleId);
  const p = civilToInstant(f.pickup);
  const d = civilToInstant(f.dropoff);
  if (!v || p === null || d === null || d <= p) return null;
  return { vehicle: v, ...quote(v.dailyRate, rentalBlocks(p, d)) };
}

export type CommitResult =
  | { ok: true; list: SavedRequest[]; saved: SavedRequest; seq: number }
  | { ok: false; reason: string; errors?: Errors };

/** Pure rules engine: returns the new list or a rejection; never mutates input. */
export function commitDraft(draft: Draft, list: readonly SavedRequest[], seq: number, now: number): CommitResult {
  if (draft.catalogVersion !== CATALOG_VERSION) return { ok: false, reason: "El catálogo cambió. Revisa el vehículo y las tarifas." };
  if (list.some((r) => r.draftId === draft.tempId)) return { ok: false, reason: "Este pedido ya fue guardado." };
  const errors = validate(draft.fields, now);
  if (Object.keys(errors).length) return { ok: false, reason: "Hay campos por corregir.", errors };
  const f = draft.fields;
  const v = FLEET.find((x) => x.id === f.vehicleId)!;
  const p = civilToInstant(f.pickup)!;
  const d = civilToInstant(f.dropoff)!;
  const q = quote(v.dailyRate, rentalBlocks(p, d));
  const nextSeq = seq + 1;
  const saved: SavedRequest = {
    folio: `CLM-${String(nextSeq).padStart(4, "0")}`, draftId: draft.tempId, createdAt: new Date(now).toISOString(),
    catalogVersion: CATALOG_VERSION, name: f.name.trim(), email: f.email.trim(), vehicleId: v.id, vehicleName: v.name,
    zone: ZONE, pickupLocal: f.pickup, dropoffLocal: f.dropoff,
    pickupInstant: new Date(p).toISOString(), dropoffInstant: new Date(d).toISOString(),
    location: f.location as Location, sanPedro: f.sanPedro, appliedDailyRate: v.dailyRate, ...q,
  };
  return { ok: true, list: [...list, saved], saved, seq: nextSeq };
}

/** Validates an exported JSON backup; returns parsed data or an error. */
export function parseBackup(text: string): { ok: true; list: SavedRequest[]; seq: number } | { ok: false; reason: string } {
  let data: unknown;
  try { data = JSON.parse(text); } catch { return { ok: false, reason: "El archivo no es JSON válido." }; }
  if (!data || typeof data !== "object") return { ok: false, reason: "Formato desconocido." };
  const o = data as Record<string, unknown>;
  if (o["app"] !== "rentacar-calama" || !Array.isArray(o["requests"])) return { ok: false, reason: "No es una copia de esta demo." };
  const list = o["requests"] as SavedRequest[];
  const seen = new Set<string>();
  for (const r of list) {
    if (!r || typeof r.folio !== "string" || typeof r.draftId !== "string" || typeof r.total !== "number" ||
        typeof r.pickupInstant !== "string" || typeof r.dropoffInstant !== "string" || typeof r.appliedDailyRate !== "number")
      return { ok: false, reason: "Hay pedidos con datos incompletos." };
    if (seen.has(r.folio)) return { ok: false, reason: `Folio duplicado: ${r.folio}.` };
    seen.add(r.folio);
    const days = rentalBlocks(Date.parse(r.pickupInstant), Date.parse(r.dropoffInstant));
    if (days !== r.days || quote(r.appliedDailyRate, days).total !== r.total)
      return { ok: false, reason: `El importe de ${r.folio} no cuadra con sus fechas.` };
  }
  const seqRaw = o["seq"];
  const seq = typeof seqRaw === "number" && seqRaw >= list.length ? seqRaw : list.length;
  return { ok: true, list, seq };
}

export const clp = (n: number) => new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 }).format(n);
