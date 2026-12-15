// Downloads the public Card Cameos pages into .cache/cameos so the cameo data
// can be matched to catalog cards. Run with --refresh to download them again.
//
// Source: https://cardcameos.com/ (English card cameo lists for Pokémon and
// Trainers). The pages are public and the site's robots.txt allows them.
import { mkdir, readFile, writeFile, access } from "node:fs/promises";

const BASE = "https://cardcameos.com";
const OUT = ".cache/cameos";
const PAGES = `${OUT}/pages`;
const CONCURRENCY = 8;
const REFRESH = process.argv.includes("--refresh");
const UA = "master-set-helper/1.0 (personal collection tracker)";

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function getText(url, tries = 4) {
  let last;
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      return await res.text();
    } catch (error) {
      last = error;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw last;
}

function save(path) {
  return path.replace(/^\.cache\/cameos\/pages\//, "").replace(/\/$/, "").replace(/[^a-z0-9-]+/gi, "_");
}

await mkdir(PAGES, { recursive: true });

const sitemapPath = `${OUT}/sitemap.xml`;
const sitemap = !REFRESH && (await exists(sitemapPath)) ? await readFile(sitemapPath, "utf8") : await getText(`${BASE}/sitemap.xml`);
if (REFRESH || !(await exists(sitemapPath))) await writeFile(sitemapPath, sitemap);

const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/\/$/, ""));
const urls = locs
  .map((loc) => loc.replace(BASE, ""))
  .filter((path) => path.endsWith("-cameo-cards"))
  .map((path) => `${BASE}${path}/`);
console.log(`${urls.length} cameo pages in the sitemap`);

let done = 0;
let cursor = 0;
let failed = 0;
async function worker() {
  while (cursor < urls.length) {
    const url = urls[cursor++];
    const file = `${PAGES}/${save(url.replace(BASE, ""))}.html`;
    try {
      if (REFRESH || !(await exists(file))) {
        const html = await getText(url);
        await writeFile(file, html);
      }
    } catch (error) {
      failed += 1;
      console.error(`FAIL ${url}: ${error.message}`);
    }
    done += 1;
    if (done % 100 === 0) console.log(`${done}/${urls.length} pages (${failed} failed)`);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));
console.log(`Done: ${done} pages, ${failed} failed`);
