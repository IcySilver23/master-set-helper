// First-party page-view counts. One small row per counted page view, kept in
// the site's own Firestore project. No cookies and no personal data are stored.
import { addDoc, collection, getDocs, limit, query, where } from "firebase/firestore";
import { isOffline, socialStore } from "./backend";

export interface TrafficSummary {
  total: number;
  pages: { page: string; count: number }[];
}

const PAGE_LABELS: Record<string, string> = {
  home: "Home",
  sets: "Sets",
  set: "Set pages",
  mine: "My Sets",
  pokemon: "Pokémon",
  species: "Pokémon pages",
  trainers: "Trainers",
  trainer: "Trainer pages",
  illustrators: "Illustrators",
  illustrator: "Illustrator pages",
  community: "Community",
  shelf: "Community shelves",
  social: "Social",
  profile: "Profiles",
  list: "Master sets",
  moderation: "Moderation",
  settings: "Settings",
  privacy: "Privacy policy",
  terms: "Terms of use",
  thanks: "Thank you page",
};

export function pageLabel(page: string): string {
  return PAGE_LABELS[page] ?? "Other";
}

function dayKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Count one page view per page and browser session. Failures stay quiet. */
export async function logPageView(page: string): Promise<void> {
  if (isOffline()) return;
  const db = socialStore();
  if (!db || !PAGE_LABELS[page]) return;
  const day = dayKey();
  const sessionKey = `master-set-helper/viewed/${day}/${page}`;
  try {
    if (window.sessionStorage.getItem(sessionKey)) return;
  } catch {
    // Storage can be blocked. The count still works.
  }
  try {
    await addDoc(collection(db, "views"), { day, page, count: 1 });
    try {
      window.sessionStorage.setItem(sessionKey, "1");
    } catch {
      // Ignore a blocked session store.
    }
  } catch {
    // Analytics must never stop the app or show an error to the visitor.
  }
}

export async function loadVisitStats(days = 7): Promise<TrafficSummary> {
  const db = socialStore();
  const empty: TrafficSummary = { total: 0, pages: [] };
  if (!db) return empty;
  const start = new Date();
  start.setDate(start.getDate() - (days - 1));
  const since = dayKey(start);
  const snap = await getDocs(query(collection(db, "views"), where("day", ">=", since), limit(5000)));
  const byPage = new Map<string, number>();
  let total = 0;
  for (const item of snap.docs) {
    const data = item.data() as Record<string, unknown>;
    const day = String(data.day ?? "");
    const page = String(data.page ?? "");
    const count = Number(data.count ?? 0) || 0;
    if (!day || !page || count < 1) continue;
    total += count;
    byPage.set(page, (byPage.get(page) ?? 0) + count);
  }
  return {
    total,
    pages: [...byPage.entries()].sort((a, b) => b[1] - a[1]).map(([page, count]) => ({ page, count })),
  };
}
