import { useEffect } from "react";
import type { CommunitySet } from "./community";
import { COMMUNITY } from "./community";
import { previewForIllustrator, previewForSet, previewForSpecies, previewForTrainer, trackedIllustrator, trackedSet, trackedSpecies, trackedTrainer } from "./preview";
import type { Route } from "./router";
import { SITE_NAME } from "./site";
import type { Catalog, Store } from "./types";

export interface PageMeta {
  title: string;
  description: string;
}

export const HOME_TITLE = `${SITE_NAME} — Pokémon TCG master set tracker`;
export const HOME_DESCRIPTION =
  "Track every Pokémon card printing in one binder. Free Pokémon TCG master set tracker with official sets, Pokémon, Trainers and illustrators.";

const NOT_FOUND: PageMeta = {
  title: `Page not found — ${SITE_NAME}`,
  description: "That page is not in the catalog or in this browser. Open the tracker to browse sets and community lists.",
};

function page(title: string, description: string): PageMeta {
  return { title: `${title} — ${SITE_NAME}`, description };
}

/** A unique title and description for each page. */
export function routeMeta(route: Route, catalog: Catalog | null, store: Store, shelves: CommunitySet[]): PageMeta {
  switch (route.name) {
    case "home":
      return { title: HOME_TITLE, description: HOME_DESCRIPTION };
    case "mine":
      return page("My master sets", "See the master sets you follow and your progress on each one, printing by printing.");
    case "sets":
      return page("Pokémon sets", "Browse every official Pokémon TCG set in Master Set Helper, from Base Set to the newest release.");
    case "set": {
      if (!catalog) return page("Pokémon set", "Track every printing in an official Pokémon TCG set.");
      const list = trackedSet(store, route.id) ?? previewForSet(catalog, route.id);
      if (!list) return NOT_FOUND;
      return page(
        `${list.title} master set`,
        `Track every printing in the ${list.title} master set, from base cards to secret rares. Mark what you own and what you want.`,
      );
    }
    case "pokemon":
      return page("Pokémon master sets", "Pick a Pokémon and track every card printing of that species across all sets.");
    case "species": {
      if (!catalog) return page("Pokémon master set", "Track every printing of one Pokémon across all sets.");
      const list = trackedSpecies(store, route.dex) ?? previewForSpecies(catalog, route.dex);
      if (!list) return NOT_FOUND;
      return page(
        `${list.title} master set`,
        `Track every ${list.title} card printing across all Pokémon TCG sets. Mark what you own and what you want.`,
      );
    }
    case "trainers":
      return page("Trainer master sets", "Track master sets for named Trainers and the cards where they appear in the art.");
    case "trainer": {
      if (!catalog) return page("Trainer master set", "Track every card for one named Trainer.");
      const list = trackedTrainer(store, route.trainer) ?? previewForTrainer(catalog, route.trainer);
      if (!list) return NOT_FOUND;
      return page(
        `${list.title} master set`,
        `Track every ${list.title} card, from Trainer cards to cards with cameo art. Mark what you own and what you want.`,
      );
    }
    case "illustrators":
      return page("Illustrator master sets", "Track master sets by illustrator and see every card drawn by an artist.");
    case "illustrator": {
      if (!catalog) return page("Illustrator master set", "Track every card drawn by one illustrator.");
      const list = trackedIllustrator(store, route.illustrator) ?? previewForIllustrator(catalog, route.illustrator);
      if (!list) return NOT_FOUND;
      return page(
        `${list.title} master set`,
        `Track every card drawn by ${list.title} across the Pokémon TCG. Mark what you own and what you want.`,
      );
    }
    case "community":
      return page("Community lists", "Browse official lists, community subsets and custom sets made by Pokémon card collectors.");
    case "shelf": {
      const pick = COMMUNITY.find((entry) => entry.id === route.id) ?? shelves.find((entry) => entry.id === route.id);
      if (!pick) return NOT_FOUND;
      return page(`${pick.title} shelf`, `Preview ${pick.title}: ${pick.subtitle}. Add it to your binder and track every printing.`);
    }
    case "social":
      return page("Social", "Share pulls and goals, comment on posts and follow other Pokémon card collectors.");
    case "profile": {
      const uid = route.id;
      if (!uid) return page("Your profile", "Set up your collector profile, showcase your progress and pick favorite cards.");
      return page("Collector profile", "See a collector's Pokémon card progress, favorite cards and showcase.");
    }
    case "list": {
      const list = store.lists.find((entry) => entry.id === route.id);
      if (!list) return NOT_FOUND;
      return page(`${list.title} master set`, `Track your progress on ${list.title}, printing by printing.`);
    }
    case "moderation":
      return page("Moderation", "Review accounts, posts, comments, uploads and bans. Only the site owner can open this page.");
    case "settings":
      return page("Settings", "Change the look of your tracker and back up, import or reset your collection.");
    case "privacy":
      return page("Privacy policy", "How Master Set Helper handles your collection, account details and page views.");
    case "terms":
      return page("Terms of use", "The terms for using Master Set Helper and its community features.");
    case "thanks":
      return page("Thank you", "Thank you for using Master Set Helper. Here is what to do next.");
  }
}

function setMeta(attribute: "name" | "property", key: string, content: string): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!tag) {
    tag = document.createElement("meta");
    tag.setAttribute(attribute, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute("content", content);
}

/** Keep the browser tab, search preview and share preview in step with the page. */
export function usePageMeta(meta: PageMeta): void {
  useEffect(() => {
    document.title = meta.title;
    setMeta("name", "description", meta.description);
    setMeta("property", "og:title", meta.title);
    setMeta("property", "og:description", meta.description);
    setMeta("name", "twitter:title", meta.title);
    setMeta("name", "twitter:description", meta.description);
  }, [meta.title, meta.description]);
}
