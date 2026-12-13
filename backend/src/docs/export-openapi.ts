import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateOpenApiDocument } from "./openapi.js";

const outFile = resolve(dirname(fileURLToPath(import.meta.url)), "../../../docs/api/openapi.json");

mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, `${JSON.stringify(generateOpenApiDocument(), null, 2)}\n`);
console.log(`OpenAPI spec ditulis ke ${outFile}`);
