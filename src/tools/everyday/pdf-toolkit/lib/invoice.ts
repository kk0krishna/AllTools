/** Invoice model, totals, e-invoice XML (EN 16931) and checks. Pure logic except the XML parser. */
export interface Party {
  name: string;
  street: string;
  zip: string;
  city: string;
  country: string; // two letters
  taxId: string;
  email: string;
}

export interface InvoiceLine {
  name: string;
  quantity: number;
  price: number; // net, per unit
  tax: number; // percent
}

export interface Invoice {
  number: string;
  date: string; // YYYY-MM-DD
  due: string;
  currency: string;
  seller: Party;
  buyer: Party;
  iban: string;
  note: string;
  lines: InvoiceLine[];
}

export const emptyParty = (): Party => ({ name: "", street: "", zip: "", city: "", country: "", taxId: "", email: "" });

const round = (v: number) => Math.round((v + Number.EPSILON * Math.sign(v)) * 100) / 100;
export const money = (v: number) => v.toFixed(2);

export interface Totals {
  lines: number[];
  net: number;
  taxes: { rate: number; base: number; amount: number }[];
  tax: number;
  gross: number;
}

/** Tax is worked out per rate on the summed base, as EN 16931 requires. */
export function totalsOf(inv: Pick<Invoice, "lines">): Totals {
  const lines = inv.lines.map((l) => round(l.quantity * l.price));
  const base = new Map<number, number>();
  inv.lines.forEach((l, i) => base.set(l.tax, (base.get(l.tax) ?? 0) + lines[i]));
  const taxes = [...base].sort((a, b) => a[0] - b[0]).map(([rate, b]) => ({ rate, base: round(b), amount: round((round(b) * rate) / 100) }));
  const net = round(lines.reduce((a, b) => a + b, 0));
  const tax = round(taxes.reduce((a, t) => a + t.amount, 0));
  return { lines, net, taxes, tax, gross: round(net + tax) };
}

export function validIban(iban: string): boolean {
  const s = iban.replace(/\s/g, "").toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  let rest = 0;
  for (const c of s.slice(4) + s.slice(0, 4)) {
    const v = parseInt(c, 36);
    rest = (rest * (v > 9 ? 100 : 10) + v) % 97;
  }
  return rest === 1;
}

const isDate = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s));

/** Rules from EN 16931 that can be checked without the official schema. */
export function checkInvoice(inv: Invoice): string[] {
  const p: string[] = [];
  const need = (ok: unknown, message: string) => void (ok || p.push(message));
  need(inv.number.trim(), "Invoice number is missing (BR-02).");
  need(isDate(inv.date), "Invoice date is missing or not valid (BR-03).");
  need(!inv.due || isDate(inv.due), "Due date is not valid.");
  need(/^[A-Z]{3}$/.test(inv.currency), "Currency must be a three-letter code such as EUR or INR (BR-05).");
  for (const [who, party, rules] of [["Seller", inv.seller, ["BR-06", "BR-09"]], ["Buyer", inv.buyer, ["BR-07", "BR-11"]]] as const) {
    need(party.name.trim(), `${who} name is missing (${rules[0]}).`);
    need(/^[A-Z]{2}$/.test(party.country), `${who} country must be a two-letter code such as DE or IN (${rules[1]}).`);
  }
  need(inv.lines.length, "At least one invoice line is needed (BR-16).");
  inv.lines.forEach((l, i) => {
    need(l.name.trim(), `Line ${i + 1}: description is missing (BR-25).`);
    need(Number.isFinite(l.quantity) && Number.isFinite(l.price) && Number.isFinite(l.tax), `Line ${i + 1}: quantity, price and tax must be numbers.`);
    need(!(l.price < 0), `Line ${i + 1}: the price must not be negative (BR-27). Use a negative quantity instead.`);
  });
  if (inv.lines.some((l) => l.tax > 0)) need(inv.seller.taxId.trim(), "Seller tax number is missing although tax is charged (BR-S-02).");
  need(!inv.iban || validIban(inv.iban), "The IBAN is not valid.");
  return p;
}

const x = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const num = (v: number) => String(Math.round(v * 1e6) / 1e6);

/** Cross Industry Invoice XML, the format inside ZUGFeRD / Factur-X PDFs and accepted as XRechnung syntax. */
export function toCii(inv: Invoice): string {
  const t = totalsOf(inv);
  const day = (d: string) => `<udt:DateTimeString format="102">${d.replace(/-/g, "")}</udt:DateTimeString>`;
  const category = (rate: number) => (rate > 0 ? "S" : "Z");
  const party = (tag: string, p: Party) =>
    `<ram:${tag}><ram:Name>${x(p.name)}</ram:Name><ram:PostalTradeAddress>${p.zip ? `<ram:PostcodeCode>${x(p.zip)}</ram:PostcodeCode>` : ""}${p.street ? `<ram:LineOne>${x(p.street)}</ram:LineOne>` : ""}${p.city ? `<ram:CityName>${x(p.city)}</ram:CityName>` : ""}<ram:CountryID>${x(p.country)}</ram:CountryID></ram:PostalTradeAddress>${p.email ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${x(p.email)}</ram:URIID></ram:URIUniversalCommunication>` : ""}${p.taxId ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${x(p.taxId)}</ram:ID></ram:SpecifiedTaxRegistration>` : ""}</ram:${tag}>`;
  const lines = inv.lines.map((l, i) =>
    `<ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>${i + 1}</ram:LineID></ram:AssociatedDocumentLineDocument><ram:SpecifiedTradeProduct><ram:Name>${x(l.name)}</ram:Name></ram:SpecifiedTradeProduct><ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${num(l.price)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement><ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="C62">${num(l.quantity)}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery><ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${category(l.tax)}</ram:CategoryCode><ram:RateApplicablePercent>${num(l.tax)}</ram:RateApplicablePercent></ram:ApplicableTradeTax><ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${money(t.lines[i])}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement></ram:IncludedSupplyChainTradeLineItem>`).join("");
  const taxes = t.taxes.map((g) => `<ram:ApplicableTradeTax><ram:CalculatedAmount>${money(g.amount)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode><ram:BasisAmount>${money(g.base)}</ram:BasisAmount><ram:CategoryCode>${category(g.rate)}</ram:CategoryCode><ram:RateApplicablePercent>${num(g.rate)}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`).join("");
  const iban = inv.iban.replace(/\s/g, "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"><rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:cen.eu:en16931:2017</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext><rsm:ExchangedDocument><ram:ID>${x(inv.number)}</ram:ID><ram:TypeCode>380</ram:TypeCode><ram:IssueDateTime>${day(inv.date)}</ram:IssueDateTime>${inv.note ? `<ram:IncludedNote><ram:Content>${x(inv.note)}</ram:Content></ram:IncludedNote>` : ""}</rsm:ExchangedDocument><rsm:SupplyChainTradeTransaction>${lines}<ram:ApplicableHeaderTradeAgreement>${party("SellerTradeParty", inv.seller)}${party("BuyerTradeParty", inv.buyer)}</ram:ApplicableHeaderTradeAgreement><ram:ApplicableHeaderTradeDelivery><ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime>${day(inv.date)}</ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent></ram:ApplicableHeaderTradeDelivery><ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>${x(inv.currency)}</ram:InvoiceCurrencyCode>${iban ? `<ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${x(iban)}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount></ram:SpecifiedTradeSettlementPaymentMeans>` : ""}${taxes}<ram:SpecifiedTradePaymentTerms>${inv.due ? `<ram:DueDateDateTime>${day(inv.due)}</ram:DueDateDateTime>` : "<ram:Description>Due on receipt</ram:Description>"}</ram:SpecifiedTradePaymentTerms><ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>${money(t.net)}</ram:LineTotalAmount><ram:TaxBasisTotalAmount>${money(t.net)}</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="${x(inv.currency)}">${money(t.tax)}</ram:TaxTotalAmount><ram:GrandTotalAmount>${money(t.gross)}</ram:GrandTotalAmount><ram:DuePayableAmount>${money(t.gross)}</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation></ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;
}

export interface ParsedInvoice {
  invoice: Invoice;
  format: "CII" | "UBL";
  /** Totals as written in the file, to compare with our own sum. */
  stated: { net: number; tax: number; gross: number };
  /** Document-level discounts and charges are summed here. */
  adjustment: number;
}

export function parseInvoice(xml: string): ParsedInvoice {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new Error("This XML file is damaged.");
  const root = doc.documentElement.localName;
  if (root === "CrossIndustryInvoice") return parseCii(doc);
  if (root === "Invoice" || root === "CreditNote") return parseUbl(doc);
  throw new Error("This XML is not an e-invoice (expected ZUGFeRD / Factur-X / XRechnung, CII or UBL).");
}

/** Walk direct children by local name: at(el, "A", "B") = el > A > B. */
const kids = (n: Element | undefined, name: string) => (n ? Array.from(n.children).filter((c) => c.localName === name) : []);
const at = (n: Element | undefined, ...path: string[]) => path.reduce<Element | undefined>((e, name) => kids(e, name)[0], n);
const str = (n: Element | undefined, ...path: string[]) => at(n, ...path)?.textContent?.trim() ?? "";
const val = (n: Element | undefined, ...path: string[]) => Number(str(n, ...path) || 0);

function parseCii(doc: Document): ParsedInvoice {
  const root = doc.documentElement;
  const tx = at(root, "SupplyChainTradeTransaction");
  const settle = at(tx, "ApplicableHeaderTradeSettlement");
  const sums = at(settle, "SpecifiedTradeSettlementHeaderMonetarySummation");
  const day = (s: string) => (/^\d{8}/.test(s) ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}` : s);
  const party = (tag: string): Party => {
    const p = at(tx, "ApplicableHeaderTradeAgreement", tag);
    const a = at(p, "PostalTradeAddress");
    return {
      name: str(p, "Name"), street: str(a, "LineOne"), zip: str(a, "PostcodeCode"), city: str(a, "CityName"), country: str(a, "CountryID"),
      taxId: str(p, "SpecifiedTaxRegistration", "ID"), email: str(p, "URIUniversalCommunication", "URIID"),
    };
  };
  const adjustment = kids(settle, "SpecifiedTradeAllowanceCharge")
    .reduce((s, a) => s + val(a, "ActualAmount") * (str(a, "ChargeIndicator") === "true" ? 1 : -1), 0);
  return {
    format: "CII", adjustment,
    stated: { net: val(sums, "TaxBasisTotalAmount"), tax: val(sums, "TaxTotalAmount"), gross: val(sums, "GrandTotalAmount") },
    invoice: {
      number: str(root, "ExchangedDocument", "ID"), date: day(str(root, "ExchangedDocument", "IssueDateTime")), note: str(root, "ExchangedDocument", "IncludedNote", "Content"),
      due: day(str(settle, "SpecifiedTradePaymentTerms", "DueDateDateTime")), currency: str(settle, "InvoiceCurrencyCode"),
      iban: str(settle, "SpecifiedTradeSettlementPaymentMeans", "PayeePartyCreditorFinancialAccount", "IBANID"),
      seller: party("SellerTradeParty"), buyer: party("BuyerTradeParty"),
      lines: kids(tx, "IncludedSupplyChainTradeLineItem").map((l) => {
        const price = at(l, "SpecifiedLineTradeAgreement", "NetPriceProductTradePrice");
        return {
          name: str(l, "SpecifiedTradeProduct", "Name"), quantity: val(l, "SpecifiedLineTradeDelivery", "BilledQuantity"),
          price: val(price, "ChargeAmount") / (val(price, "BasisQuantity") || 1),
          tax: val(l, "SpecifiedLineTradeSettlement", "ApplicableTradeTax", "RateApplicablePercent"),
        };
      }),
    },
  };
}

function parseUbl(doc: Document): ParsedInvoice {
  const root = doc.documentElement;
  const credit = root.localName === "CreditNote";
  const sums = at(root, "LegalMonetaryTotal");
  const party = (tag: string): Party => {
    const p = at(root, tag, "Party");
    const a = at(p, "PostalAddress");
    return {
      name: str(p, "PartyLegalEntity", "RegistrationName") || str(p, "PartyName", "Name"), street: str(a, "StreetName"), zip: str(a, "PostalZone"), city: str(a, "CityName"),
      country: str(a, "Country", "IdentificationCode"), taxId: str(p, "PartyTaxScheme", "CompanyID"), email: str(p, "Contact", "ElectronicMail") || str(p, "EndpointID"),
    };
  };
  return {
    format: "UBL",
    adjustment: kids(root, "AllowanceCharge").reduce((s, a) => s + val(a, "Amount") * (str(a, "ChargeIndicator") === "true" ? 1 : -1), 0),
    stated: { net: val(sums, "TaxExclusiveAmount"), tax: val(root, "TaxTotal", "TaxAmount"), gross: val(sums, "TaxInclusiveAmount") },
    invoice: {
      number: str(root, "ID"), date: str(root, "IssueDate"), due: str(root, "DueDate") || str(root, "PaymentMeans", "PaymentDueDate"), note: str(root, "Note"),
      currency: str(root, "DocumentCurrencyCode"), iban: str(root, "PaymentMeans", "PayeeFinancialAccount", "ID"),
      seller: party("AccountingSupplierParty"), buyer: party("AccountingCustomerParty"),
      lines: kids(root, credit ? "CreditNoteLine" : "InvoiceLine").map((l) => ({
        name: str(l, "Item", "Name"), quantity: val(l, credit ? "CreditedQuantity" : "InvoicedQuantity"),
        price: val(l, "Price", "PriceAmount") / (val(l, "Price", "BaseQuantity") || 1), tax: val(l, "Item", "ClassifiedTaxCategory", "Percent"),
      })),
    },
  };
}

export function invoiceHtml(inv: Invoice, accent = "#1d4ed8"): string {
  const t = totalsOf(inv);
  const address = (p: Party) => [p.name && `<b>${x(p.name)}</b>`, x(p.street), x(`${p.zip} ${p.city}`.trim()), x(p.country), p.taxId && `Tax no.: ${x(p.taxId)}`, x(p.email)].filter(Boolean).join("<br>");
  const none = "border:0;";
  const right = `${none}text-align:right;`;
  const head = (s: string, align = "left") => `<th style="${none}background-color:${accent};color:#ffffff;text-align:${align}">${s}</th>`;
  const row = (label: string, v: string, strong = false) => `<tr><td style="${right}">${strong ? `<b>${label}</b>` : label}</td><td style="${right}">${strong ? `<b>${v}</b>` : v}</td></tr>`;
  const cur = x(inv.currency);
  return `<h1 style="color:${accent}">INVOICE</h1>
<table data-pdfmake="{'widths':['*','*']}"><tr><td style="${none}">${address(inv.seller) || "&nbsp;"}</td><td style="${right}">Invoice no.: <b>${x(inv.number)}</b><br>Date: ${x(inv.date)}${inv.due ? `<br>Due: ${x(inv.due)}` : ""}</td></tr></table>
<p>&nbsp;</p><p style="color:#666666;margin:0">Bill to</p><p>${address(inv.buyer) || "&nbsp;"}</p><p>&nbsp;</p>
<table data-pdfmake="{'widths':['*','auto','auto','auto','auto']}"><tr>${head("Description")}${head("Qty", "right")}${head("Price", "right")}${head("Tax %", "right")}${head("Amount", "right")}</tr>
${inv.lines.map((l, i) => `<tr><td style="${none}">${x(l.name) || "&nbsp;"}</td><td style="${right}">${num(l.quantity)}</td><td style="${right}">${money(l.price)}</td><td style="${right}">${num(l.tax)}</td><td style="${right}">${money(t.lines[i])}</td></tr>`).join("")}</table><p>&nbsp;</p>
<table data-pdfmake="{'widths':['*','auto']}">${row("Net total", `${money(t.net)} ${cur}`)}${t.taxes.map((g) => row(`Tax ${num(g.rate)}% on ${money(g.base)}`, `${money(g.amount)} ${cur}`)).join("")}${row("Total", `${money(t.gross)} ${cur}`, true)}</table>
${inv.iban ? `<p>&nbsp;</p><p>Please pay to IBAN: <b>${x(inv.iban)}</b></p>` : ""}${inv.note ? `<p>${x(inv.note).replace(/\n/g, "<br>")}</p>` : ""}`;
}
