import express, { type Request, type Response, type NextFunction } from "express";
import { generateXsd, jsonToXml, validateXsd, xmlToObject, type Format } from "./convert";

const app = express();
app.use(express.json({ limit: "2mb" }));

function read(body: unknown) {
  const { input, from, xsd } = (body ?? {}) as { input?: unknown; from?: unknown; xsd?: unknown };
  if (typeof input !== "string" || !input.trim()) throw new Error("Input is empty");
  if (from !== "xml" && from !== "json") throw new Error('"from" must be "xml" or "json"');
  return { input, from: from as Format, xsd: typeof xsd === "string" ? xsd.trim() : "" };
}

app.post("/api/convert", async (req, res) => {
  const { input, from, xsd } = read(req.body);
  const output = from === "xml" ? JSON.stringify(xmlToObject(input), null, 2) : jsonToXml(input);
  const errors = xsd ? await validateXsd(from === "xml" ? input : output, xsd) : [];
  res.json({ output, validated: Boolean(xsd), errors });
});

app.post("/api/xsd", (req, res) => {
  const { input, from } = read(req.body);
  res.json({ xsd: generateXsd(from === "xml" ? input : jsonToXml(input)) });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  res.status(400).json({ error: err.message });
});

const port = Number(process.env.PORT) || 4000;
app.listen(port, () => console.log(`API on http://localhost:${port}`));
