import { loadPdfjs } from "@/lib/pdfjs";
import { baseName, pdfBlob, type OutputFile } from "../engine";

type Args = (input: string, output: string) => string[];

/** Run qpdf (WebAssembly) on one file. Each job gets a fresh instance, so no document stays in memory. */
async function qpdf(file: File, suffix: string, args: Args): Promise<OutputFile> {
  const { default: createModule } = await import("@neslinesli93/qpdf-wasm");
  const wasm = new URL("@neslinesli93/qpdf-wasm/dist/qpdf.wasm", import.meta.url).toString();
  const q = await createModule({ locateFile: () => wasm });
  const fs = q.FS as typeof q.FS & { writeFile(path: string, data: Uint8Array): void };
  fs.writeFile("/in.pdf", new Uint8Array(await file.arrayBuffer()));
  const code = q.callMain(args("/in.pdf", "/out.pdf"));
  // 0 = fine, 3 = written with warnings (normal when repairing)
  if (code !== 0 && code !== 3) throw new Error("This PDF could not be processed. It is too badly damaged, or protected with a password.");
  return { name: `${baseName(file.name)}${suffix}.pdf`, blob: pdfBlob(fs.readFile("/out.pdf")) };
}

export interface ProtectOptions {
  userPassword: string;
  ownerPassword: string;
  allowPrint: boolean;
  allowCopy: boolean;
  allowEdit: boolean;
}

export function protectPdf(file: File, p: ProtectOptions) {
  if (!p.userPassword && !p.ownerPassword) throw new Error("Enter a password to open the PDF, a permissions password, or both.");
  // Without a separate owner password the restrictions could be lifted by anyone, so make a random one
  const owner = p.ownerPassword || crypto.randomUUID();
  return qpdf(file, "_protected", (i, o) => [
    "--encrypt", `--user-password=${p.userPassword}`, `--owner-password=${owner}`, "--bits=256",
    `--print=${p.allowPrint ? "full" : "none"}`, `--extract=${p.allowCopy ? "y" : "n"}`, `--modify=${p.allowEdit ? "all" : "none"}`,
    "--", i, o,
  ]);
}

/** qpdf does not say why it failed, pdf.js does. */
async function passwordRefused(file: File, password: string): Promise<boolean> {
  const task = (await loadPdfjs()).getDocument({ data: new Uint8Array(await file.arrayBuffer()), password });
  try {
    await task.promise;
    return false;
  } catch (e) {
    return e instanceof Error && e.name === "PasswordException";
  } finally {
    await task.destroy();
  }
}

export async function unlockPdf(file: File, password: string): Promise<OutputFile> {
  if (await passwordRefused(file, password)) throw new Error(password ? "That is not the right password." : "This PDF is locked. Enter its password above.");
  return qpdf(file, "_unlocked", (i, o) => [`--password=${password}`, "--decrypt", i, o]);
}

export const linearizePdf = (file: File) => qpdf(file, "_web", (i, o) => ["--linearize", "--object-streams=generate", i, o]);
export const repairPdf = (file: File) => qpdf(file, "_repaired", (i, o) => [i, o]);
export const flattenPdf = (file: File) =>
  qpdf(file, "_flat", (i, o) => ["--generate-appearances", "--flatten-annotations=all", i, o]);

/** Random password without look-alike characters (0/O, 1/l/I). */
export function generatePassword(length: number, symbols: boolean): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789" + (symbols ? "!#$%&*+-=?@_" : "");
  const limit = 256 - (256 % chars.length); // rejection sampling keeps every character equally likely
  let out = "";
  while (out.length < length) {
    for (const b of crypto.getRandomValues(new Uint8Array(64))) {
      if (b < limit && out.length < length) out += chars[b % chars.length];
    }
  }
  return out;
}
