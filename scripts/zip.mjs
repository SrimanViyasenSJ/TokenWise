import { zipSync } from "fflate";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const files = {};
for (const f of readdirSync("dist", { recursive: true, withFileTypes: true }))
  if (f.isFile()) {
    const path = f.parentPath.replaceAll("\\", "/") + "/" + f.name;
    files[path.slice(5)] = readFileSync(path);
  }
writeFileSync("TokenWise.zip", zipSync(files));
