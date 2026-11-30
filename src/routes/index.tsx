import { createFileRoute } from "@tanstack/react-router";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  CATALOG_VERSION, FLEET, LOCATIONS, SEQ_KEY, STORAGE_KEY, ZONE, clp, commitDraft, emptyFields, estimate,
  parseBackup, validate, type Draft, type DraftFields, type Errors, type SavedRequest,
} from "@/lib/rental";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Ruta Loa Rent a Car · Arriendo de autos en Calama" },
      { name: "description", content: "Autos y SUV 4x4 en Calama. Pide tu presupuesto por días con estimación al instante." },
      { property: "og:title", content: "Ruta Loa Rent a Car · Calama" },
      { property: "og:description", content: "Autos y SUV 4x4 en Calama. Presupuesto por días al instante." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const newDraft = (): Draft => ({
  tempId: `tmp-${crypto.randomUUID()}`, catalogVersion: CATALOG_VERSION, updatedAt: new Date().toISOString(), fields: emptyFields(),
});

function loadList(): { list: SavedRequest[]; seq: number } {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as SavedRequest[];
    const seq = Number(localStorage.getItem(SEQ_KEY) ?? list.length) || list.length;
    return { list: Array.isArray(list) ? list : [], seq };
  } catch { return { list: [], seq: 0 }; }
}
function persist(list: SavedRequest[], seq: number) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  localStorage.setItem(SEQ_KEY, String(seq));
}
const fmt = (civil: string) => civil ? new Date(civil + ":00").toLocaleString("es-CL", { dateStyle: "medium", timeStyle: "short" }) : "—";

function Index() {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<string | null>(null);
  const [list, setList] = useState<SavedRequest[]>([]);
  const [seq, setSeq] = useState(0);
  const [last, setLast] = useState<SavedRequest | null>(null);
  const [minPickup, setMinPickup] = useState("");
  const formRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setDraft(newDraft());
    const s = loadList(); setList(s.list); setSeq(s.seq);
    const t = new Date(Date.now() + 864e5);
    setMinPickup(`${t.toLocaleDateString("en-CA", { timeZone: ZONE })}T00:00`);
  }, []);

  const f = draft?.fields ?? emptyFields();
  const est = estimate(f);
  const set = <K extends keyof DraftFields>(k: K, v: DraftFields[K]) => {
    setDraft((d) => d && { ...d, updatedAt: new Date().toISOString(), fields: { ...d.fields, [k]: v } });
    if (errors[k]) setErrors((e) => { const n = { ...e }; delete n[k]; return n; });
  };
  const goForm = () => formRef.current?.scrollIntoView({ behavior: "smooth" });

  const toReview = () => {
    const e = validate(f, Date.now()); setErrors(e);
    if (Object.keys(e).length) { setStep("form"); goForm(); return; }
    setStep("review"); goForm();
  };

  const confirm = () => {
    if (!draft || saving) return;
    setSaving(true); setAlert(null);
    const prev = { list, seq };
    const r = commitDraft(draft, prev.list, prev.seq, Date.now());
    if (!r.ok) {
      setAlert(r.reason); if (r.errors) { setErrors(r.errors); setStep("form"); }
      setSaving(false); return;
    }
    try { persist(r.list, r.seq); }
    catch {
      try { persist(prev.list, prev.seq); } catch { /* ignore */ }
      setAlert("No pudimos guardar el pedido en este navegador (almacenamiento lleno o bloqueado). Tus datos siguen aquí; intenta de nuevo.");
      setSaving(false); return;
    }
    setList(r.list); setSeq(r.seq); setLast(r.saved); setStep("done"); setDraft(newDraft()); setErrors({}); setSaving(false);
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans">
      <header className="sticky top-0 z-10 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <span className="font-display text-xl font-extrabold tracking-tight">Ruta Loa <span className="text-primary">Rent a Car</span></span>
          <button onClick={goForm} className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">Pedir presupuesto</button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-14 pt-16">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">Calama · Región de Antofagasta</p>
        <h1 className="mt-3 max-w-3xl font-display text-5xl font-extrabold leading-[1.05] md:text-6xl">Autos listos para el desierto más seco del mundo.</h1>
        <div className="mt-6 grid max-w-4xl gap-4 text-lg text-muted-foreground md:grid-cols-2">
          <p>Somos un rent a car local con flota chica y mantenida en casa. Te entregamos el auto en nuestra oficina, en el aeropuerto El Loa o en tu hotel de Calama, revisado y con el estanque lleno.</p>
          <p>Cobramos por bloques de 24 horas contados desde la hora exacta de retiro. Elige vehículo y horario y verás al tiro el total de referencia con IVA, sin llamadas ni sorpresas.</p>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="font-display text-3xl font-bold">Nuestra flota</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FLEET.map((v) => (
              <article key={v.id} className="rounded-lg border border-border bg-background p-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-lg font-bold">{v.name}</h3>
                  <span className="text-sm text-muted-foreground">{v.year}</span>
                </div>
                <dl className="mt-3 flex flex-wrap gap-2 text-xs">
                  <dd className="rounded bg-secondary px-2 py-1">{v.transmission}</dd>
                  <dd className={`rounded px-2 py-1 ${v.traction === "4x2" ? "bg-secondary" : "bg-accent text-accent-foreground"}`}>{v.traction}</dd>
                  <dd className="rounded bg-secondary px-2 py-1">{v.seats} asientos</dd>
                </dl>
                <p className="mt-4"><span className="font-display text-2xl font-extrabold text-primary">{clp(v.dailyRate)}</span> <span className="text-sm text-muted-foreground">/ día + IVA</span></p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="font-display text-3xl font-bold">Requisitos para arrendar</h2>
        <ul className="mt-6 grid gap-3 md:grid-cols-2">
          {["Tener más de 24 años.", "Licencia de conducir vigente (chilena o internacional).", "Tarjeta de crédito a nombre del conductor para la garantía.", "Cédula de identidad o pasaporte.", "Para San Pedro de Atacama recomendamos 4x4 o AWD y avisarnos al reservar."].map((r) => (
            <li key={r} className="rounded-md border border-border bg-card px-4 py-3">{r}</li>
          ))}
        </ul>
      </section>

      <section ref={formRef} id="presupuesto" className="scroll-mt-20 bg-accent py-14 text-accent-foreground">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="font-display text-3xl font-bold">{step === "review" ? "Revisa tu pedido" : "Pide tu presupuesto"}</h2>
          {alert && <div role="alert" className="mt-4 rounded-md border border-destructive bg-destructive px-4 py-3 text-sm text-destructive-foreground">{alert}</div>}

          {step === "done" && last && (
            <div className="mt-6 rounded-lg bg-card p-6 text-card-foreground">
              <p className="font-display text-2xl font-bold">Pedido {last.folio} recibido</p>
              <p className="mt-2 text-muted-foreground">Te escribiremos a {last.email}. Total de referencia: <strong className="text-foreground">{clp(last.total)}</strong> por {last.days} día(s).</p>
              <button onClick={() => { setStep("form"); setLast(null); }} className="mt-4 rounded-md bg-primary px-4 py-2 font-semibold text-primary-foreground">Hacer otro pedido</button>
            </div>
          )}

          {step === "form" && draft && (
            <form noValidate onSubmit={(e) => { e.preventDefault(); toReview(); }} className="mt-6 grid gap-5 rounded-lg bg-card p-6 text-card-foreground">
              <Field label="Nombre" id="name" error={errors.name}>
                <input id="name" maxLength={60} value={f.name} onChange={(e) => set("name", e.target.value)} className={inp(errors.name)} />
              </Field>
              <Field label="Email" id="email" error={errors.email}>
                <input id="email" type="email" maxLength={255} value={f.email} onChange={(e) => set("email", e.target.value)} className={inp(errors.email)} />
              </Field>
              <Field label="Vehículo" id="vehicle" error={errors.vehicleId}>
                <select id="vehicle" value={f.vehicleId} onChange={(e) => set("vehicleId", e.target.value)} className={inp(errors.vehicleId)}>
                  <option value="">Elige un vehículo</option>
                  {FLEET.map((v) => <option key={v.id} value={v.id}>{v.name} · {clp(v.dailyRate)}/día</option>)}
                </select>
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Retiro (fecha y hora)" id="pickup" error={errors.pickup}>
                  <input id="pickup" type="datetime-local" min={minPickup} value={f.pickup} onChange={(e) => set("pickup", e.target.value)} className={inp(errors.pickup)} />
                </Field>
                <Field label="Devolución (fecha y hora)" id="dropoff" error={errors.dropoff}>
                  <input id="dropoff" type="datetime-local" min={f.pickup || minPickup} value={f.dropoff} onChange={(e) => set("dropoff", e.target.value)} className={inp(errors.dropoff)} />
                </Field>
              </div>
              <p className="-mt-3 text-xs text-muted-foreground">Horario de Calama (Chile continental).</p>
              <Field label="Lugar de entrega" id="location" error={errors.location}>
                <select id="location" value={f.location} onChange={(e) => set("location", e.target.value as DraftFields["location"])} className={inp(errors.location)}>
                  <option value="">Elige un lugar</option>
                  {LOCATIONS.map((l) => <option key={l}>{l}</option>)}
                </select>
              </Field>
              <label className="flex items-start gap-3"><input type="checkbox" checked={f.sanPedro} onChange={(e) => set("sanPedro", e.target.checked)} className="mt-1 size-4 accent-primary" /> Voy a ir a San Pedro de Atacama</label>
              <div>
                <label className="flex items-start gap-3"><input type="checkbox" aria-invalid={!!errors.ageAndCard} checked={f.ageAndCard} onChange={(e) => set("ageAndCard", e.target.checked)} className="mt-1 size-4 accent-primary" /> Tengo más de 24 años y tarjeta de crédito para la garantía</label>
                {errors.ageAndCard && <p className="mt-1 text-sm text-destructive">{errors.ageAndCard}</p>}
              </div>
              <Estimate est={est} />
              <button type="submit" className="rounded-md bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90">Revisar pedido</button>
            </form>
          )}

          {step === "review" && draft && (
            <div className="mt-6 rounded-lg bg-card p-6 text-card-foreground">
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[auto_1fr]">
                {([
                  ["Nombre", f.name], ["Email", f.email], ["Vehículo", est?.vehicle.name ?? "—"],
                  ["Retiro", fmt(f.pickup)], ["Devolución", fmt(f.dropoff)], ["Entrega", f.location],
                  ["San Pedro de Atacama", f.sanPedro ? "Sí" : "No"],
                ] as const).map(([k, v]) => (<Fragment key={k}><dt className="text-sm text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></Fragment>))}
              </dl>
              <div className="mt-5"><Estimate est={est} /></div>
              <p className="mt-3 text-xs text-muted-foreground">Borrador {draft.tempId.slice(0, 12)} · catálogo {draft.catalogVersion} · actualizado {new Date(draft.updatedAt).toLocaleTimeString("es-CL")}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button onClick={() => setStep("form")} className="rounded-md border border-border px-5 py-3 font-semibold">Volver</button>
                <button onClick={confirm} disabled={saving} className="rounded-md bg-primary px-5 py-3 font-semibold text-primary-foreground disabled:opacity-60">{saving ? "Guardando…" : "Confirmar"}</button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="font-display text-2xl font-bold">Pedidos guardados en este navegador</h2>
        {list.length === 0 ? <p className="mt-3 text-muted-foreground">Aún no hay pedidos.</p> : (
          <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
            {[...list].reverse().map((r) => (
              <li key={r.folio} className="grid gap-1 px-4 py-3 sm:grid-cols-[auto_1fr_auto] sm:gap-4">
                <span className="font-mono text-sm text-primary">{r.folio}</span>
                <span className="min-w-0 truncate">{r.name} · {r.vehicleName} · {r.days} día(s) · {r.location}</span>
                <span className="font-semibold">{clp(r.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Footer list={list} seq={seq} onRestore={(l, s) => {
        try { persist(l, s); setList(l); setSeq(s); return null; } catch { return "No se pudo guardar la restauración; tus pedidos actuales no cambiaron."; }
      }} />
    </div>
  );
}

const inp = (err?: string) => `w-full rounded-md border bg-background px-3 py-2 text-foreground outline-hidden focus:ring-2 focus:ring-ring ${err ? "border-destructive" : "border-input"}`;

function Field({ label, id, error, children }: { label: string; id: string; error?: string | undefined; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">{label}</label>
      {children}
      {error && <p className="mt-1 text-sm text-destructive">{error}</p>}
    </div>
  );
}

function Estimate({ est }: { est: ReturnType<typeof estimate> }) {
  if (!est) return <div className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">Elige vehículo, retiro y devolución para ver la estimación.</div>;
  return (
    <div aria-live="polite" className="rounded-md bg-secondary px-4 py-3 text-secondary-foreground">
      <div className="flex justify-between text-sm"><span>{est.days} día(s) × {clp(est.vehicle.dailyRate)}</span><span>{clp(est.subtotal)}</span></div>
      <div className="flex justify-between text-sm"><span>IVA (19%)</span><span>{clp(est.iva)}</span></div>
      <div className="mt-1 flex justify-between font-display text-xl font-bold"><span>Total de referencia</span><span>{clp(est.total)}</span></div>
      <p className="mt-1 text-xs text-muted-foreground">Bloques de 24 h desde la hora de retiro, redondeados hacia arriba.</p>
    </div>
  );
}

function Footer({ list, seq, onRestore }: { list: SavedRequest[]; seq: number; onRestore: (l: SavedRequest[], s: number) => string | null }) {
  const [pending, setPending] = useState<{ list: SavedRequest[]; seq: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ app: "rentacar-calama", catalogVersion: CATALOG_VERSION, exportedAt: new Date().toISOString(), seq, requests: list }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "pedidos-rentacar.json"; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid max-w-6xl gap-4 px-5 py-8 text-sm sm:flex sm:items-center sm:justify-between">
        <p className="text-muted-foreground">Ruta Loa Rent a Car · Calama, Chile · Demo</p>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={exportJson} className="rounded-md border border-border px-3 py-2">Exportar copia JSON</button>
          <label className="cursor-pointer rounded-md border border-border px-3 py-2">Restaurar copia
            <input type="file" accept="application/json" className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0]; e.target.value = ""; if (!file) return;
              const r = parseBackup(await file.text());
              if (r.ok) { setPending(r); setMsg(null); } else { setPending(null); setMsg(r.reason); }
            }} />
          </label>
        </div>
      </div>
      {(pending || msg) && (
        <div className="mx-auto max-w-6xl px-5 pb-8 text-sm">
          {msg && <p role="alert" className="text-destructive">{msg}</p>}
          {pending && (
            <div className="flex flex-wrap items-center gap-3 rounded-md bg-secondary px-4 py-3">
              <span>Copia válida: {pending.list.length} pedido(s). Reemplazará los {list.length} actuales.</span>
              <button onClick={() => { const err = onRestore(pending.list, pending.seq); setMsg(err ?? "Copia restaurada."); setPending(null); }} className="rounded-md bg-primary px-3 py-1.5 font-semibold text-primary-foreground">Confirmar restauración</button>
              <button onClick={() => setPending(null)} className="rounded-md border border-border px-3 py-1.5">Cancelar</button>
            </div>
          )}
        </div>
      )}
    </footer>
  );
}
