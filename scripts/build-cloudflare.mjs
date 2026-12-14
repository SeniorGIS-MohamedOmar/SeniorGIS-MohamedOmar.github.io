// Build an exact static-asset mirror from the approved main-branch website.
// No external dependencies, credentials, transformations, or preview files.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "dist-cloudflare");
const release = JSON.parse(readFileSync(join(root, "data/portfolio.json"), "utf8")).release;
if (!release?.publishedAt || !release?.version || /dev|preview/i.test(release.version)) throw new Error("Only a production release may be mirrored.");
rmSync(out, {recursive:true, force:true});
mkdirSync(out, {recursive:true});
for (const item of ["index.html", "assets", "data", "src"]) cpSync(join(root,item),join(out,item),{recursive:true});
function walk(dir, prefix="") {
  return readdirSync(dir,{withFileTypes:true}).flatMap(e => {
    const rel = prefix + e.name;
    return e.isDirectory() ? walk(join(dir,e.name),rel+"/") : [rel];
  });
}
const sha = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const files = walk(out).sort();
for (const file of files) {
  if (sha(join(root,file)) !== sha(join(out,file))) throw new Error("Mirror mismatch: "+file);
  console.log(sha(join(out,file))+"  "+file);
}
console.log("Verified static mirror "+release.version+": "+files.length+" files.");
