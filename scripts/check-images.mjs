// Checks the picture URL of every card in public/data/catalog.json.
//
// The card host answers a missing picture with a branded "not found" image and
// a 404 status, so a status check is the only reliable test. Cards with no
// source at all are listed as "blank" without a request.
//
// Output: .cache/image-report.json, plus a summary in the terminal.
// Exit code 1 means at least one card has no usable picture.
import { readFile, writeFile, mkdir, stat } from "node:fs/promises";

const catalog = JSON.parse(await readFile("public/data/catalog.json", "utf8"));
const setByIndex = new Map(catalog.sets.map((set) => [set.index, set]));
const CONCURRENCY = 12;
const UA = "master-set-helper/1.0 (personal collection tracker)";

function pictureUrl(row, large = false) {
  const set = setByIndex.get(row[0]);
  if (row[8] === "") return null;
  if (row[8]) {
    if (/\.(png|jpe?g|webp)$/i.test(row[8])) return row[8];
    return row[8].startsWith("https://images.pokemontcg.io/")
      ? `${row[8]}${large ? "_hires" : ""}.png`
      : `${row[8]}/${large ? "high" : "low"}.png`;
  }
  return `https://images.pokemontcg.io/${set.id}/${encodeURIComponent(row[1])}${large ? "_hires" : ""}.png`;
}

async function statusOf(url, tries = 3) {
  for (let attempt = 0; attempt < tries; attempt++) {
    try {
      const res = await fetch(url, {
        method: "HEAD",
        headers: { "user-agent": UA },
        signal: AbortSignal.timeout(20000),
      });
      if (res.status >= 500) throw new Error(String(res.status));
      return res.status;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
  return "error";
}

// A scan saved in the project counts when the file has content. The app serves
// it from public/, so look there as well.
async function savedFile(url) {
  const clean = url.replace(/^\//, "");
  for (const candidate of [`public/${clean}`, clean]) {
    try {
      if ((await stat(candidate)).size > 0) return true;
    } catch {
      // try the next path
    }
  }
  return false;
}

const results = [];
let cursor = 0;
let done = 0;

async function worker() {
  while (cursor < catalog.cards.length) {
    const row = catalog.cards[cursor++];
    const set = setByIndex.get(row[0]);
    const url = pictureUrl(row);
    let state;
    if (!url) state = "blank";
    else if (!/^https?:/i.test(url)) state = (await savedFile(url)) ? "ok" : "missing";
    else {
      const code = await statusOf(url);
      state = code === 200 ? "ok" : code === 404 ? "missing" : `http-${code}`;
    }
    let large = null;
    if (row[8]) {
      const big = pictureUrl(row, true);
      if (!/^https?:/i.test(big)) large = (await savedFile(big)) ? "ok" : "missing";
      else {
        const code = await statusOf(big);
        large = code === 200 ? "ok" : code === 404 ? "missing" : `http-${code}`;
      }
    }
    results.push({
      key: `${set.id}-${row[1]}`,
      set: set.id,
      number: row[1],
      name: row[2],
      size: "low",
      url,
      state,
      large,
    });
    done += 1;
    if (done % 2000 === 0) console.log(`${done}/${catalog.cards.length} checked`);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, worker));

const bySet = new Map();
for (const row of results) {
  const bucket = bySet.get(row.set) ?? { ok: 0, missing: 0, blank: 0, other: 0, samples: [] };
  if (row.state === "ok") bucket.ok += 1;
  else if (row.state === "missing") {
    bucket.missing += 1;
    if (bucket.samples.length < 8) bucket.samples.push(row.number);
  } else if (row.state === "blank") bucket.blank += 1;
  else {
    bucket.other += 1;
    if (bucket.samples.length < 8) bucket.samples.push(`${row.number} (${row.state})`);
  }
  if (row.large === "missing" && bucket.samples.length < 8) bucket.samples.push(`${row.number} high`);
  bySet.set(row.set, bucket);
}

const totals = results.reduce(
  (acc, row) => {
    if (row.state === "ok") acc.ok += 1;
    else if (row.state === "missing") acc.missing += 1;
    else if (row.state === "blank") acc.blank += 1;
    else acc.other += 1;
    return acc;
  },
  { ok: 0, missing: 0, blank: 0, other: 0 },
);

const problems = catalog.sets
  .map((set) => ({ set, counts: bySet.get(set.id) }))
  .filter((entry) => entry.counts && (entry.counts.missing || entry.counts.blank || entry.counts.other));

console.log(`\nCards: ${results.length} · with picture: ${totals.ok} · missing: ${totals.missing} · blank: ${totals.blank} · other: ${totals.other}`);
console.log(`Sets with a problem: ${problems.length} of ${catalog.sets.length}`);
for (const { set, counts } of problems) {
  console.log(
    `${set.id} | ${set.name} | cards ${counts.ok + counts.missing + counts.blank + counts.other} | missing ${counts.missing} | blank ${counts.blank} | other ${counts.other} | ${counts.samples.join(",")}`,
  );
}

await mkdir(".cache", { recursive: true });
await writeFile(
  ".cache/image-report.json",
  JSON.stringify({ generated: new Date().toISOString(), totals, problems, results }, null, 1),
);
console.log("\nReport written to .cache/image-report.json");
process.exit(totals.missing || totals.other ? 1 : 0);
