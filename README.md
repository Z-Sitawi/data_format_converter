# Data Format Convertor
XML ⇄ JSON converter with XSD validation and XSD generation. Needs Node.js 22.12+.

    npm run setup
    npm run dev

App: http://localhost:5173 — API: http://localhost:4000

## API (JSON body)
- POST /api/convert `{ "input": "...", "from": "xml" | "json", "xsd": "optional" }`
- POST /api/xsd `{ "input": "...", "from": "xml" | "json" }`

Rules: XML attributes map to "@_name" keys and mixed text to "#text".
The XSD validates the XML side (the input for XML, the result for JSON).
Generated XSDs are inferred from one sample: review them before relying on them. Namespaces are not inferred.
