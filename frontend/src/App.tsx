import { useState, type ReactNode } from "react";

type Format = "xml" | "json";
type Status = { ok: boolean; lines: string[] } | null;

const samples: Record<Format, string> = {
  xml: `<library>
  <book id="1">
    <title>Clean Code</title>
    <price>32.5</price>
  </book>
  <book id="2">
    <title>Refactoring</title>
    <price>40</price>
  </book>
</library>`,
  json: `{
  "library": {
    "book": [
      { "@_id": 1, "title": "Clean Code", "price": 32.5 },
      { "@_id": 2, "title": "Refactoring", "price": 40 }
    ]
  }
}`,
};

const accent = { xml: "border-t-xml", json: "border-t-json" };
const textAccent = { xml: "text-xml", json: "text-json" };

async function post<T>(url: string, body: object): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ error: "The API is not reachable. Start the backend." }));
  if (!res.ok) throw new Error(data.error);
  return data as T;
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
  Object.assign(document.createElement("a"), { href: url, download: name }).click();
  URL.revokeObjectURL(url);
}

type PaneProps = {
  title: string; border: string; value: string; placeholder: string;
  onChange?: (v: string) => void; accept?: string; children?: ReactNode;
};

function Pane({ title, border, value, placeholder, onChange, accept, children }: PaneProps) {
  return (
    <section className={`flex min-w-0 flex-col rounded-lg border border-t-4 border-ink/10 bg-white ${border}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-ink/10 px-4 py-2">
        <h2 className="mr-auto font-semibold">{title}</h2>
        {accept && (
          <label className="btn focus-within:outline-2">
            Open file
            <input type="file" accept={accept} className="sr-only" onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) onChange?.(await file.text());
              e.target.value = "";
            }} />
          </label>
        )}
        {children}
      </div>
      <textarea
        aria-label={title} value={value} placeholder={placeholder} readOnly={!onChange}
        onChange={(e) => onChange?.(e.target.value)} spellCheck={false}
        className="h-80 w-full resize-y p-4 font-mono text-sm leading-6"
      />
    </section>
  );
}

export default function App() {
  const [from, setFrom] = useState<Format>("xml");
  const [input, setInput] = useState(samples.xml);
  const [output, setOutput] = useState("");
  const [xsd, setXsd] = useState("");
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);
  const to: Format = from === "xml" ? "json" : "xml";

  function edit(value: string) {
    setInput(value);
    setOutput("");
    setStatus(null);
  }

  function swap() {
    setFrom(to);
    edit(output || samples[to]);
  }

  async function run(task: () => Promise<Status>) {
    setBusy(true);
    setStatus(null);
    try {
      setStatus(await task());
    } catch (e) {
      setStatus({ ok: false, lines: [(e as Error).message] });
    } finally {
      setBusy(false);
    }
  }

  const convert = () => run(async () => {
    setOutput("");
    const r = await post<{ output: string; validated: boolean; errors: string[] }>("/api/convert", { input, from, xsd });
    setOutput(r.output);
    if (r.errors.length) return { ok: false, lines: ["Converted, but the XML does not match the XSD:", ...r.errors] };
    return { ok: true, lines: [r.validated ? "Converted. The XML matches the XSD." : "Converted."] };
  });

  const generate = () => run(async () => {
    setXsd((await post<{ xsd: string }>("/api/xsd", { input, from })).xsd);
    return { ok: true, lines: ["XSD generated from your input."] };
  });

  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      <main className="mx-auto max-w-6xl space-y-4 p-4 md:p-8">
        <header className="flex flex-wrap items-end justify-between gap-4 pb-2">
          <h1 className="text-4xl font-semibold tracking-tight md:text-6xl">
            <span className={textAccent[from]}>{from.toUpperCase()}</span>
            <button onClick={swap} disabled={busy} aria-label="Swap direction" title="Swap direction"
              className="mx-3 cursor-pointer rounded-full px-2 hover:bg-white">⇄</button>
            <span className={textAccent[to]}>{to.toUpperCase()}</span>
          </h1>
          <div className="flex gap-2">
            <button className="btn" onClick={generate} disabled={busy}>Generate XSD</button>
            <button className="btn !border-ink !bg-ink text-white" onClick={convert} disabled={busy}>
              {busy ? "Working…" : "Convert"}
            </button>
          </div>
        </header>

        {status && (
          <ul role="status" className={`rounded-lg p-3 text-sm ${status.ok ? "bg-emerald-100" : "bg-red-100"}`}>
            {status.lines.map((line, i) => <li key={i}>{line}</li>)}
          </ul>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <Pane title={`${from.toUpperCase()} input`} border={accent[from]} value={input} onChange={edit}
            accept={`.${from}`} placeholder={`Paste ${from.toUpperCase()} here`} />
          <Pane title={`${to.toUpperCase()} result`} border={accent[to]} value={output} placeholder="Select Convert to see the result">
            <button className="btn" disabled={!output} onClick={() => navigator.clipboard.writeText(output)}>Copy</button>
            <button className="btn" disabled={!output} onClick={() => download(`result.${to}`, output)}>Download</button>
          </Pane>
        </div>

        <Pane title="XSD schema (optional)" border="border-t-ink" value={xsd} onChange={setXsd} accept=".xsd"
          placeholder="Paste or generate an XSD to validate the XML">
          <button className="btn" disabled={!xsd} onClick={() => download("schema.xsd", xsd)}>Download</button>
          <button className="btn" disabled={!xsd} onClick={() => setXsd("")}>Clear</button>
        </Pane>
      </main>
    </div>
  );
}
