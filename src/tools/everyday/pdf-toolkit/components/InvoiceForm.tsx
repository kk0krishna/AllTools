"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadJson, saveJson } from "@/tools/office/shared/storage";
import { friendlyPdfError } from "../engine";
import { invoicePdf, pdfToEInvoice } from "../lib/e-invoice";
import { emptyParty, invoiceHtml, money, totalsOf, type Invoice, type InvoiceLine, type Party } from "../lib/invoice";
import { PDF, type ToolResult } from "../types";
import { DropZone, ErrorNote } from "./parts";
import { Results } from "./Results";

const SELLER_KEY = "toolverse.pdf.invoice-seller";
const today = (plusDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + plusDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const newLine = (): InvoiceLine => ({ name: "", quantity: 1, price: 0, tax: 0 });

interface SavedSeller {
  seller: Party;
  iban: string;
  currency: string;
}

const firstInvoice = (): Invoice => {
  // Merge with the empty party, so older or damaged saved data cannot break the form
  const saved = loadJson<Partial<SavedSeller>>(SELLER_KEY, {});
  return {
    number: `${new Date().getFullYear()}-001`, date: today(), due: today(14), note: "", lines: [newLine()], buyer: emptyParty(),
    seller: { ...emptyParty(), ...saved.seller }, iban: saved.iban ?? "", currency: saved.currency ?? "INR",
  };
};

const PARTY_FIELDS: [keyof Party, string][] = [
  ["name", "Name or company"], ["street", "Street"], ["zip", "Postal code"], ["city", "City"], ["country", "Country code, e.g. IN"], ["taxId", "Tax number (GSTIN, VAT ID)"], ["email", "E-mail"],
];

function PartyFields({ title, party, onChange }: { title: string; party: Party; onChange: (p: Party) => void }) {
  return (
    <fieldset className="space-y-2 rounded-lg border p-3">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {PARTY_FIELDS.map(([key, label]) => (
          <Input
            key={key} aria-label={`${title}: ${label}`} placeholder={label} value={party[key]} className={key === "name" || key === "street" ? "sm:col-span-2" : ""}
            onChange={(e) => onChange({ ...party, [key]: key === "country" ? e.target.value.toUpperCase().slice(0, 2) : e.target.value })}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** One form for three jobs: a normal invoice, an e-invoice, and adding e-invoice data to an existing PDF. */
export function InvoiceForm({ kind }: { kind: "plain" | "electronic" | "attach" }) {
  const [inv, setInv] = useState<Invoice>(firstInvoice);
  const [accent, setAccent] = useState("#1d4ed8");
  const [pdf, setPdf] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ToolResult | null>(null);
  const set = (change: Partial<Invoice>) => {
    setInv({ ...inv, ...change });
    setResult(null);
  };
  const setLine = (i: number, change: Partial<InvoiceLine>) => set({ lines: inv.lines.map((l, k) => (k === i ? { ...l, ...change } : l)) });
  const totals = totalsOf(inv);

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      if (kind === "attach") setResult(await pdfToEInvoice(pdf!, inv));
      else {
        const files = await invoicePdf(inv, kind === "electronic", accent);
        setResult(files ? { files } : { report: 'Your browser\'s print dialog was opened because this script needs your system fonts. Choose "Save as PDF" there.' });
      }
      saveJson(SELLER_KEY, { seller: inv.seller, iban: inv.iban, currency: inv.currency } satisfies SavedSeller);
    } catch (e) {
      setError(friendlyPdfError(e));
    } finally {
      setBusy(false);
    }
  };

  if (kind === "attach" && !pdf) return <DropZone accept={PDF} multi={false} onFiles={(f) => setPdf(f[0])} hint="… or drop your finished invoice PDF here" />;
  const small = "space-y-1 text-sm font-medium";
  return (
    <div className="space-y-4">
      {pdf && <p className="text-sm">Invoice data for <b>{pdf.name}</b>. Type the same values that are printed on it.</p>}
      <div className={kind === "attach" ? "" : "grid items-start gap-6 lg:grid-cols-2"}>
        <div className="space-y-4">
          <PartyFields title="From (you)" party={inv.seller} onChange={(seller) => set({ seller })} />
          <PartyFields title="Bill to" party={inv.buyer} onChange={(buyer) => set({ buyer })} />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className={small}>Invoice no.<Input value={inv.number} onChange={(e) => set({ number: e.target.value })} /></label>
            <label className={small}>Date<Input type="date" value={inv.date} onChange={(e) => set({ date: e.target.value })} /></label>
            <label className={small}>Due<Input type="date" value={inv.due} onChange={(e) => set({ due: e.target.value })} /></label>
            <label className={small}>Currency<Input value={inv.currency} maxLength={3} onChange={(e) => set({ currency: e.target.value.toUpperCase() })} /></label>
          </div>
          <fieldset className="space-y-2 rounded-lg border p-3">
            <legend className="px-1 text-sm font-semibold">Items</legend>
            <div aria-hidden className="grid grid-cols-[1fr_1fr_1fr_2rem] gap-2 text-xs text-muted-foreground sm:grid-cols-[3fr_1fr_1.4fr_1fr_2rem]">
              <span className="hidden sm:block">Description</span><span>Quantity</span><span>Price, no tax</span><span>Tax %</span>
            </div>
            {inv.lines.map((l, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_1fr_2rem] gap-2 sm:grid-cols-[3fr_1fr_1.4fr_1fr_2rem]">
                <Input aria-label={`Item ${i + 1} description`} placeholder="Description" value={l.name} onChange={(e) => setLine(i, { name: e.target.value })} className="col-span-4 sm:col-span-1" />
                <Input aria-label={`Item ${i + 1} quantity`} title="Quantity" type="number" step="any" value={l.quantity} onChange={(e) => setLine(i, { quantity: Number(e.target.value) })} />
                <Input aria-label={`Item ${i + 1} price without tax`} title="Price without tax" type="number" step="any" min={0} value={l.price} onChange={(e) => setLine(i, { price: Number(e.target.value) })} />
                <Input aria-label={`Item ${i + 1} tax percent`} title="Tax %" type="number" step="any" min={0} value={l.tax} onChange={(e) => setLine(i, { tax: Number(e.target.value) })} />
                <Button size="icon" variant="ghost" aria-label={`Remove item ${i + 1}`} disabled={inv.lines.length === 1} onClick={() => set({ lines: inv.lines.filter((_, k) => k !== i) })}><Trash2 /></Button>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Button size="sm" variant="outline" onClick={() => set({ lines: [...inv.lines, { ...newLine(), tax: inv.lines.at(-1)?.tax ?? 0 }] })}><Plus /> Add item</Button>
              <span className="text-sm tabular-nums">Total with tax: <b>{money(totals.gross)} {inv.currency}</b></span>
            </div>
          </fieldset>
          <label className={small}>IBAN (optional)<Input value={inv.iban} onChange={(e) => set({ iban: e.target.value })} /></label>
          <label className={small}>Note (optional)<textarea rows={3} value={inv.note} onChange={(e) => set({ note: e.target.value })} className="w-full rounded-lg border bg-background px-3 py-2 text-sm font-normal" placeholder="Bank details, UPI ID, thank you…" /></label>
        </div>
        {kind !== "attach" && (
          <div className="space-y-2 lg:sticky lg:top-20">
            <label className="flex items-center justify-between text-sm font-medium">Live preview
              <span className="flex items-center gap-2">Colour <input type="color" value={accent} onChange={(e) => { setAccent(e.target.value); setResult(null); }} className="h-7 w-10 rounded border" /></span>
            </label>
            {/* invoiceHtml escapes every value the user types */}
            <div
              className="overflow-auto rounded-lg border bg-white p-6 text-[13px] leading-relaxed text-black shadow [&_h1]:text-2xl [&_h1]:font-bold [&_table]:w-full [&_td]:p-1.5 [&_td]:align-top [&_th]:p-1.5"
              dangerouslySetInnerHTML={{ __html: invoiceHtml(inv, accent) }}
            />
          </div>
        )}
      </div>
      <ErrorNote>{error}</ErrorNote>
      <Button className="h-12 w-full text-base" disabled={busy} onClick={run}>
        {busy && <Loader2 className="animate-spin" />} {{ plain: "Create invoice PDF", electronic: "Create e-invoice", attach: "Add invoice data to PDF" }[kind]}
      </Button>
      {result && <Results result={result} />}
      <p className="text-xs text-muted-foreground">Your own details are remembered in this browser only.</p>
    </div>
  );
}
