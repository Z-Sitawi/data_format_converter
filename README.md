# Data Format Converter

📚 **Academic Project:** Interoperability & Data Exchange Course  
👨‍🏫 **Instructor:** Pr. El Habib Nfaoui  
👩‍🎓 **Developer:** AAICHAOU ZAKARIA - Master WISD Student 2026-2028

A full-stack web application that converts data between XML and JSON, validates XML against an XML Schema (XSD), and infers an XSD from a sample document.

## Table of contents

1. [Objectives](#objectives)
2. [Features](#features)
3. [Technology stack](#technology-stack)
4. [Architecture](#architecture)
5. [Project structure](#project-structure)
6. [Getting started](#getting-started)
7. [Usage](#usage)
8. [API reference](#api-reference)
9. [Conversion rules](#conversion-rules)
10. [XSD support](#xsd-support)
11. [Limitations](#limitations)
12. [Troubleshooting](#troubleshooting)
13. [Possible improvements](#possible-improvements)

## Objectives

Systems often exchange the same information in different formats. This project illustrates that interoperability problem through:

- the mapping between a markup format (XML) and an object notation (JSON);
- the difference between a well-formed document and a valid one;
- the use of XSD as a data contract;
- a REST API that separates processing from presentation.

## Features

- XML → JSON and JSON → XML conversion
- XML syntax checking with line numbers in error messages
- Optional XSD validation
- XSD generation from XML or JSON input
- File import (`.xml`, `.json`, `.xsd`)
- Copy and download of results, and download of the schema
- One-click direction swap and responsive layout

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4 |
| Backend | Node.js, Express 5, TypeScript |
| XML parsing and building | fast-xml-parser |
| XSD validation | xmllint-wasm |
| Tooling | tsx, concurrently |

## Architecture

```
┌──────────────────────┐   HTTP / JSON   ┌──────────────────────┐
│ React client         │ ──────────────▶ │ Express API          │
│ http://localhost:5173│ ◀────────────── │ http://localhost:4000│
└──────────────────────┘                 └──────────┬───────────┘
                                                    │
                                     fast-xml-parser, xmllint-wasm
```

During development, Vite forwards requests starting with `/api` to the backend. The application uses no database.

## Project structure

```
data_format_converter/
├── package.json            # Scripts for both applications
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts        # Routes, input checks, error handling
│       └── convert.ts      # Conversion, validation, XSD generation
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts      # React, Tailwind, API proxy
    ├── index.html
    └── src/
        ├── main.tsx        # Entry point
        ├── App.tsx         # User interface
        └── index.css       # Tailwind theme
```

## Getting started

### Prerequisites

- Node.js 22.12 or later
- npm

### Installation and development

Run these commands from the `format_converter` folder:

```bash
npm run setup   # install all dependencies
npm run dev     # start the API and the web client
```

Then open <http://localhost:5173>.

### Production build

```bash
npm run build
npm start --prefix backend            # API, port 4000 (or the PORT variable)
npm run preview --prefix frontend     # local preview of the client, in a second terminal
```

The preview server is meant for local testing, not for hosting. If you change `PORT`, update the proxy in `vite.config.ts`.

## Usage

1. Choose the direction with the **⇄** button.
2. Type, paste or open a file in the input panel.
3. Optionally paste, open or generate an XSD.
4. Select **Convert**.
5. Copy or download the result.

### Example

XML input:

```xml
<library>
  <book id="1">
    <title>Clean Code</title>
    <price>32.5</price>
  </book>
  <book id="2">
    <title>Refactoring</title>
    <price>40</price>
  </book>
</library>
```

JSON result:

```json
{
  "library": {
    "book": [
      { "@_id": "1", "title": "Clean Code", "price": 32.5 },
      { "@_id": "2", "title": "Refactoring", "price": 40 }
    ]
  }
}
```

## API reference

Both endpoints accept a JSON body of up to 2 MB.

### `POST /api/convert`

| Field | Type | Required | Description |
|---|---|---|---|
| `input` | string | yes | Document to convert |
| `from` | `"xml"` or `"json"` | yes | Format of the input |
| `xsd` | string | no | Schema used to validate the XML |

```bash
curl -X POST http://localhost:4000/api/convert \
  -H "Content-Type: application/json" \
  -d '{"input":"<note><to>Ali</to></note>","from":"xml"}'
```

The response contains:

- `output`: the converted document, as a string;
- `validated`: `true` if an XSD was supplied;
- `errors`: the list of schema violations, empty if there are none.

### `POST /api/xsd`

Takes `input` and `from`, and returns `{ "xsd": "..." }`.

### Errors

Rejected requests, such as empty input or malformed XML or JSON, return status `400` with `{ "error": "message" }`. A schema violation is not a request error: the conversion succeeds and the violations are listed in `errors`.

## Conversion rules

| XML | JSON |
|---|---|
| Element | Object key |
| Attribute `id="1"` | `"@_id": "1"` |
| Text next to attributes or children | `"#text"` |
| Repeated sibling elements | Array |
| Numeric or boolean element text | Number or boolean |

When converting JSON to XML, a `<root>` element is added if the data does not have a single root. A top-level array becomes repeated `<item>` elements inside `<root>`.

## XSD support

**Validation** always applies to the XML side: the input for XML → JSON, or the result for JSON → XML.

**Generation** infers:

- element and attribute names;
- the types `xs:boolean`, `xs:integer`, `xs:decimal` and `xs:string`;
- repeated elements (`maxOccurs="unbounded"`);
- optional child elements (`minOccurs="0"`).

The result describes only the sample provided. Review it before using it as a contract.

## Limitations

- A round trip does not always return an identical document.
- Comments and the original XML declaration are not preserved.
- An element that appears once becomes an object, not a one-item array.
- The order of interleaved or mixed content may be lost.
- Number formatting can change (`32.50` becomes `32.5`), and very precise numbers may lose precision.
- Namespaces are not handled by the XSD generator.

## Troubleshooting

| Problem | Solution |
|---|---|
| "The API is not reachable" or a failed request | Check that the backend is running |
| Port already in use | Stop the other process using port 4000 or 5173 |
| Installation or startup fails | Check your version with `node -v` |
| Generated XSD rejects another document | Adjust the types or occurrence rules in the schema |

## Possible improvements

- Unit tests for conversion and validation
- Namespace support
- Syntax highlighting in the editors
- Support for other formats, such as YAML or CSV
- Docker configuration
