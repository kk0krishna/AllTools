import type { Certificate, SignedData } from "pkijs";

interface Range {
  signed: Uint8Array;
  cms: Uint8Array;
  coversAll: boolean;
}

/**
 * Find signatures by their /ByteRange. The gap must hold exactly one hex string (the signature),
 * otherwise someone could hide unsigned content in it.
 */
export function signatureRanges(bytes: Uint8Array): (Range | { error: string })[] {
  const text = new TextDecoder("latin1").decode(bytes);
  return [...text.matchAll(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g)].map((m) => {
    const [o1, l1, o2, l2] = m.slice(1).map(Number);
    if (o1 !== 0 || o2 <= l1 || o2 + l2 > bytes.length) return { error: "The signed range is not valid. The file was probably tampered with." };
    const gap = text.slice(l1, o2).trim();
    if (!/^<[0-9a-fA-F\s]+>$/.test(gap)) return { error: "The signature container is not valid. The file was probably tampered with." };
    const hex = gap.slice(1, -1).replace(/\s/g, "");
    const cms = new Uint8Array(hex.length >> 1);
    for (let i = 0; i < cms.length; i++) cms[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    const signed = new Uint8Array(l1 + l2);
    signed.set(bytes.subarray(0, l1));
    signed.set(bytes.subarray(o2, o2 + l2), l1);
    const tail = text.slice(o2 + l2);
    return { signed, cms, coversAll: !tail.trim() };
  });
}

const OID = { commonName: "2.5.4.3", organization: "2.5.4.10", signingTime: "1.2.840.113549.1.9.5" };
const nameOf = (n: Certificate["subject"]) => {
  const get = (oid: string) => n.typesAndValues.find((t) => t.type === oid)?.value.valueBlock.value;
  const [cn, org] = [get(OID.commonName), get(OID.organization)];
  return cn && org && cn !== org ? `${cn} (${org})` : cn || org || "unknown";
};

function signerOf(data: SignedData): Certificate | undefined {
  const sid = data.signerInfos[0]?.sid as { serialNumber?: { isEqual(o: unknown): boolean } } | undefined;
  const certs = (data.certificates ?? []).filter((c): c is Certificate => "subject" in c);
  return certs.find((c) => sid?.serialNumber?.isEqual(c.serialNumber)) ?? certs[0];
}

export async function verifySignatures(file: File): Promise<string> {
  const ranges = signatureRanges(new Uint8Array(await file.arrayBuffer()));
  if (ranges.length === 0) return "This PDF has no digital signature.\n\nA picture of a handwritten signature does not count: it cannot prove who signed or whether the file changed.";
  const [{ fromBER }, pkijs] = await Promise.all([import("asn1js"), import("pkijs")]);
  const out: string[] = [`${ranges.length} digital signature${ranges.length === 1 ? "" : "s"} found`, ""];
  for (const [i, r] of ranges.entries()) {
    out.push(`Signature ${i + 1}`);
    if ("error" in r) {
      out.push(`  ✗ ${r.error}`, "");
      continue;
    }
    try {
      const asn1 = fromBER(r.cms.buffer as ArrayBuffer);
      if (asn1.offset === -1) throw new Error("unreadable");
      const data = new pkijs.SignedData({ schema: new pkijs.ContentInfo({ schema: asn1.result }).content });
      const valid = await data.verify({ signer: 0, data: r.signed.buffer as ArrayBuffer, checkChain: false }).catch(() => false);
      out.push(valid ? "  ✓ The signed content has not been changed." : "  ✗ INVALID: the signed content was changed, or the signature is damaged.");
      if (!r.coversAll) out.push("  ! The file was extended after this signature (a later signature, comments, form data or other changes).");
      const cert = signerOf(data);
      if (cert) {
        const [from, to] = [cert.notBefore.value, cert.notAfter.value];
        out.push(`  Signed by: ${nameOf(cert.subject)}`, `  Issued by: ${nameOf(cert.issuer)}`, `  Certificate valid: ${from.toLocaleDateString()} to ${to.toLocaleDateString()}`);
        if (nameOf(cert.subject) === nameOf(cert.issuer)) out.push("  ! Self-signed: anyone can create such a certificate under any name.");
        const time = data.signerInfos[0]?.signedAttrs?.attributes.find((a) => a.type === OID.signingTime)?.values[0] as { toDate?: () => Date } | undefined;
        const when = time?.toDate?.();
        if (when) {
          out.push(`  Signing time (from the signer's computer): ${when.toLocaleString()}`);
          if (when < from || when > to) out.push("  ! The certificate was not valid at that time.");
        }
      }
    } catch {
      out.push("  ? This signature type is not supported, so it could not be checked.");
    }
    out.push("");
  }
  out.push("Not checked: whether the certificate issuer is trustworthy, and whether the certificate was revoked. For legal use, confirm with Adobe Reader or an official validator.");
  return out.join("\n");
}
