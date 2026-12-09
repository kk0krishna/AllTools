/** RTF in both directions. Pure string work, so it can be tested without a browser. */
export function rtfEscape(s: string): string {
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 9) out += "\\tab ";
    else if (c === 92 || c === 123 || c === 125) out += `\\${s[i]}`;
    else if (c < 32) continue;
    else if (c < 128) out += s[i];
    else out += `\\u${c > 32767 ? c - 65536 : c}?`;
  }
  return out;
}

interface State {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  size: number; // half points
  align: string;
  skip: boolean;
  uc: number;
}

const START: State = { bold: false, italic: false, underline: false, size: 24, align: "left", skip: false, uc: 1 };
/** Groups that hold settings or data rather than document text. */
const HIDDEN = new Set([
  "fonttbl", "colortbl", "stylesheet", "info", "pict", "object", "header", "headerl", "headerr", "footer", "footerl", "footerr",
  "listtable", "listoverridetable", "rsidtbl", "generator", "themedata", "colorschememapping", "latentstyles", "datastore", "xmlnstbl", "fldinst", "mmathPr",
]);
const SYMBOL: Record<string, string> = {
  tab: "    ", line: "<br>", emdash: "—", endash: "–", bullet: "•", lquote: "‘", rquote: "’", ldblquote: "“", rdblquote: "”", cell: "   ", "~": " ", _: "-",
};
const html = (c: string) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c);

const pageDecoder = (rtf: string) => {
  const cp = /\\ansicpg(\d+)/.exec(rtf)?.[1];
  try {
    return new TextDecoder(cp ? `windows-${cp}` : "windows-1252");
  } catch {
    return new TextDecoder("windows-1252");
  }
};

/** Paragraphs, bold/italic/underline, size, alignment and Unicode. Pictures and table borders are dropped. */
export function rtfToHtml(rtf: string): string {
  if (!rtf.trimStart().startsWith("{\\rtf")) throw new Error("This is not an RTF file.");
  const decoder = pageDecoder(rtf);
  const token = /\\([a-zA-Z]+)(-?\d+)? ?|\\'([0-9a-fA-F]{2})|\\([^a-zA-Z])|([{}])|[\r\n]+|([^\\{}\r\n]+)/g;
  const out: string[] = [];
  const stack: State[] = [];
  let state = START;
  let para = "";
  let swallow = 0; // fallback characters to ignore after \uN

  const put = (text: string) => {
    if (state.skip || !text) return;
    let t = text;
    if (state.bold) t = `<b>${t}</b>`;
    if (state.italic) t = `<i>${t}</i>`;
    if (state.underline) t = `<u>${t}</u>`;
    para += `<span style="font-size:${state.size / 2}pt">${t}</span>`;
  };
  const endParagraph = () => {
    out.push(`<p style="text-align:${state.align}">${para || "&nbsp;"}</p>`);
    para = "";
  };

  for (let m = token.exec(rtf); m; m = token.exec(rtf)) {
    const [, word, arg, hex, symbol, brace, text] = m;
    if (brace === "{") stack.push(state);
    else if (brace === "}") state = stack.pop() ?? START;
    else if (hex) {
      if (swallow > 0) swallow--;
      else put(html(decoder.decode(new Uint8Array([parseInt(hex, 16)]))));
    } else if (symbol === "*") state = { ...state, skip: true };
    else if (symbol) put(SYMBOL[symbol] ?? (/[\\{}]/.test(symbol) ? symbol : ""));
    else if (text) {
      const rest = text.slice(swallow);
      swallow = Math.max(0, swallow - text.length);
      put(rest.replace(/[&<>]/g, html));
    } else if (word) {
      const on = arg !== "0";
      if (HIDDEN.has(word)) state = { ...state, skip: true };
      else if (word === "u" && arg) {
        put(html(String.fromCharCode((Number(arg) + 65536) % 65536)));
        swallow = state.uc;
      } else if (word === "uc") state = { ...state, uc: Number(arg ?? 1) };
      else if (word === "b") state = { ...state, bold: on };
      else if (word === "i") state = { ...state, italic: on };
      else if (word === "ul") state = { ...state, underline: on };
      else if (word === "ulnone") state = { ...state, underline: false };
      else if (word === "plain") state = { ...state, bold: false, italic: false, underline: false, size: 24 };
      else if (word === "fs") state = { ...state, size: Number(arg ?? 24) };
      else if (word === "pard") state = { ...state, align: "left" };
      else if (word === "qc") state = { ...state, align: "center" };
      else if (word === "qr") state = { ...state, align: "right" };
      else if (word === "qj") state = { ...state, align: "justify" };
      else if ((word === "par" || word === "row" || word === "page") && !state.skip) endParagraph();
      else if (SYMBOL[word]) put(SYMBOL[word]);
    }
  }
  if (para) endParagraph();
  return out.join("\n");
}
