import { useEffect, useState } from "react";

export type Route =
  | { name: "home" }
  | { name: "mine" }
  | { name: "sets" }
  | { name: "set"; id: string }
  | { name: "pokemon" }
  | { name: "species"; dex: number }
  | { name: "trainers" }
  | { name: "trainer"; trainer: string }
  | { name: "illustrators" }
  | { name: "illustrator"; illustrator: string }
  | { name: "community" }
  | { name: "shelf"; id: string }
  | { name: "social" }
  | { name: "profile"; id: string }
  | { name: "list"; id: string }
  | { name: "moderation" }
  | { name: "settings" }
  | { name: "privacy" }
  | { name: "terms" }
  | { name: "thanks" };

export function parseHash(hash: string): Route {
  const clean = hash.replace(/^#\/?/, "");
  const parts = clean.split("/").filter(Boolean).map(decodeURIComponent);
  if (!parts.length) return { name: "home" };
  switch (parts[0]) {
    case "mine":
      return { name: "mine" };
    case "sets":
      return parts[1] ? { name: "set", id: parts[1] } : { name: "sets" };
    case "pokemon":
      return parts[1] ? { name: "species", dex: Number(parts[1]) } : { name: "pokemon" };
    case "trainers":
      return parts[1] ? { name: "trainer", trainer: parts[1] } : { name: "trainers" };
    case "illustrators":
      return parts[1] ? { name: "illustrator", illustrator: parts[1] } : { name: "illustrators" };
    case "lists":
      return parts[1] ? { name: "list", id: parts[1] } : { name: "community" };
    case "community":
      return parts[1] ? { name: "shelf", id: parts[1] } : { name: "community" };
    case "social":
      return { name: "social" };
    case "profile":
      return parts[1] ? { name: "profile", id: parts[1] } : { name: "profile", id: "" };
    case "moderation":
      return { name: "moderation" };
    case "settings":
      return { name: "settings" };
    case "privacy":
      return { name: "privacy" };
    case "terms":
      return { name: "terms" };
    case "thanks":
      return { name: "thanks" };
    default:
      return { name: "home" };
  }
}

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash || "#/");
  useEffect(() => {
    const onHash = () => setHash(window.location.hash || "#/");
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return parseHash(hash);
}

export function navigate(path: string): void {
  window.location.hash = path.startsWith("#") ? path : `#${path}`;
}

export const href = {
  home: "#/",
  mine: "#/mine",
  sets: "#/sets",
  set: (id: string) => `#/sets/${encodeURIComponent(id)}`,
  pokemon: "#/pokemon",
  species: (dex: number) => `#/pokemon/${dex}`,
  trainers: "#/trainers",
  trainer: (name: string) => `#/trainers/${encodeURIComponent(name)}`,
  illustrators: "#/illustrators",
  illustrator: (name: string) => `#/illustrators/${encodeURIComponent(name)}`,
  community: "#/community",
  shelf: (id: string) => `#/community/${encodeURIComponent(id)}`,
  social: "#/social",
  profile: (id?: string) => (id ? `#/profile/${encodeURIComponent(id)}` : "#/profile"),
  list: (id: string) => `#/lists/${encodeURIComponent(id)}`,
  moderation: "#/moderation",
  settings: "#/settings",
  privacy: "#/privacy",
  terms: "#/terms",
  thanks: "#/thanks",
};
