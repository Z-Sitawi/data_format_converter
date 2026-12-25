import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";
import { validateXML } from "xmllint-wasm";

export type Format = "xml" | "json";
type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const base = { ignoreAttributes: false, attributeNamePrefix: "@_" };

function assertXml(xml: string) {
  const result = XMLValidator.validate(xml);
  if (result !== true) throw new Error(`Invalid XML at line ${result.err.line}: ${result.err.msg}`);
}

export function xmlToObject(xml: string, typed = true): Obj {
  assertXml(xml);
  return new XMLParser({
    ...base,
    ignoreDeclaration: true,
    parseTagValue: typed,
    numberParseOptions: { leadingZeros: false, hex: false },
  }).parse(xml);
}

export function jsonToXml(json: string): string {
  let data: unknown = JSON.parse(json);
  // XML needs exactly one root element
  if (Array.isArray(data)) data = { root: { item: data } };
  else if (!isObj(data) || Object.keys(data).length !== 1 || Array.isArray(Object.values(data)[0]))
    data = { root: data };
  const body: string = new XMLBuilder({ ...base, format: true, suppressBooleanAttributes: false }).build(data);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${body}`;
  assertXml(xml); // catches JSON keys that are not legal XML names
  return xml;
}

export async function validateXsd(xml: string, xsd: string): Promise<string[]> {
  const result = await validateXML({
    xml: [{ fileName: "input.xml", contents: xml }],
    schema: [{ fileName: "schema.xsd", contents: xsd }],
  });
  return result.errors.map((e) => e.message);
}

function typeOf(values: unknown[]): string {
  const all = (re: RegExp) => values.every((v) => re.test(String(v)));
  if (all(/^(true|false)$/)) return "xs:boolean";
  if (all(/^-?(0|[1-9]\d*)$/)) return "xs:integer";
  if (all(/^-?(0|[1-9]\d*)(\.\d+)?$/)) return "xs:decimal";
  return "xs:string";
}

function element(name: string, values: unknown[], occurs: string, pad: string): string {
  const open = `${pad}<xs:element name="${name}"${occurs}`;
  const objects = values.filter(isObj);
  if (!objects.length) return `${open} type="${typeOf(values)}"/>`;

  const keys = [...new Set(objects.flatMap(Object.keys))];
  const attributes = keys
    .filter((k) => k.startsWith("@_") && !k.includes(":") && k !== "@_xmlns")
    .map((k) => {
      const found = objects.filter((o) => k in o).map((o) => o[k]);
      const use = found.length === values.length ? ' use="required"' : "";
      return `${pad}    <xs:attribute name="${k.slice(2)}" type="${typeOf(found)}"${use}/>`;
    });
  const children = keys
    .filter((k) => !k.startsWith("@_") && k !== "#text")
    .map((k) => {
      const found = objects.filter((o) => k in o).map((o) => o[k]);
      const min = found.length < values.length ? ' minOccurs="0"' : "";
      const max = found.some(Array.isArray) ? ' maxOccurs="unbounded"' : "";
      return element(k, found.flat(), min + max, pad + "      ");
    });

  if (!children.length && keys.includes("#text")) {
    const text = typeOf(objects.map((o) => o["#text"] ?? ""));
    return [
      `${open}>`, `${pad}  <xs:complexType>`, `${pad}    <xs:simpleContent>`,
      `${pad}      <xs:extension base="${text}">`, ...attributes.map((a) => `    ${a}`),
      `${pad}      </xs:extension>`, `${pad}    </xs:simpleContent>`,
      `${pad}  </xs:complexType>`, `${pad}</xs:element>`,
    ].join("\n");
  }
  const mixed = keys.includes("#text") ? ' mixed="true"' : "";
  const sequence = children.length ? [`${pad}    <xs:sequence>`, ...children, `${pad}    </xs:sequence>`] : [];
  return [`${open}>`, `${pad}  <xs:complexType${mixed}>`, ...sequence, ...attributes,
    `${pad}  </xs:complexType>`, `${pad}</xs:element>`].join("\n");
}

export function generateXsd(xml: string): string {
  const [name, value] = Object.entries(xmlToObject(xml, false))[0] ?? [];
  if (!name) throw new Error("No root element found");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">',
    element(name, [value], "", "  "),
    "</xs:schema>",
  ].join("\n");
}
