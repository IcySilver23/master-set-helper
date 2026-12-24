import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccountModal } from "./components/Account";
import { ChangelogModal, hasSeenChangelog, markChangelogSeen } from "./components/Changelog";
import { CookieBanner } from "./components/CookieBanner";
import type { CardActions } from "./lib/actions";
import { logPageView } from "./lib/analytics";
import { accentStyle, Icon, Modal, type IconName } from "./components/ui";
import { useAccount, useShelves } from "./lib/account";
import { loadCatalog, migrateStorePrintings } from "./lib/catalog";
import { routeMeta, usePageMeta } from "./lib/meta";
import {
  addPrinting,
  clearOverrides,
  hasStoreData,
  hidePrinting,
  loadLocalStamp,
  loadStore,
  parseStore,
  STORE_KEY,
  saveLocalStamp,
  saveStore,
  setList,
  setNote,
  setQty,
  toggleOwned,
  toggleWant,
} from "./lib/collection";
import { COMMUNITY, listFromCommunity, refreshShelves, shelfPreview } from "./lib/community";
import { num } from "./lib/format";
import {
  previewForIllustrator,
  previewForSet,
  previewForSpecies,
  previewForTrainer,
  trackedIllustrator,
  trackedSet,
  trackedSpecies,
  trackedTrainer,
} from "./lib/preview";
import { href, navigate, useRoute } from "./lib/router";
import { backfillOwnShowcases } from "./lib/showcase";
import { CONTACT_EMAIL } from "./lib/site";
import { useCloudSync } from "./lib/sync";
import type { Catalog, Store } from "./lib/types";
import { Community } from "./views/Community";
import { Home } from "./views/Home";
import { Illustrators } from "./views/Illustrators";
import { Privacy, Terms } from "./views/Legal";
import { MasterSet } from "./views/MasterSet";
import { Moderation } from "./views/Moderation";
import { MySets } from "./views/MySets";
import { Pokemon } from "./views/Pokemon";
import { Profile } from "./views/Profile";
import { Sets } from "./views/Sets";
import { Settings } from "./views/Settings";
import { Social } from "./views/Social";
import { Thanks } from "./views/Thanks";
import { Trainers } from "./views/Trainers";

const NAV: { key: string; label: string; icon: IconName; href: string; match: string[] }[] = [
  { key: "home", label: "Home", icon: "home", href: href.home, match: ["home"] },
  { key: "sets", label: "Sets", icon: "layers", href: href.sets, match: ["sets", "set"] },
  { key: "mine", label: "My Sets", icon: "grid", href: href.mine, match: ["mine", "list"] },
  { key: "pokemon", label: "Pokémon", icon: "ball", href: href.pokemon, match: ["pokemon", "species"] },
  { key: "trainers", label: "Trainers", icon: "users", href: href.trainers, match: ["trainers", "trainer"] },
  { key: "illustrators", label: "Illustrators", icon: "brush", href: href.illustrators, match: ["illustrators", "illustrator"] },
  { key: "community", label: "Community", icon: "sparkle", href: href.community, match: ["community", "shelf"] },
  { key: "social", label: "Social", icon: "message", href: href.social, match: ["social", "profile"] },
  { key: "moderation", label: "Moderation", icon: "shield", href: href.moderation, match: ["moderation"] },
  { key: "settings", label: "Settings", icon: "sliders", href: href.settings, match: ["settings"] },
];

const MOBILE_TABS: { key: string; label: string; icon: IconName; href: string }[] = [
  { key: "home", label: "Home", icon: "home", href: href.home },
  { key: "mine", label: "My Sets", icon: "grid", href: href.mine },
  { key: "social", label: "Social", icon: "message", href: href.social },
];

const MORE_KEYS = ["sets", "pokemon", "trainers", "illustrators", "community", "moderation", "settings"];
const MORE_LINKS = NAV.filter((item) => MORE_KEYS.includes(item.key));
const MORE_DESC: Record<string, string> = {
  sets: "Every official set, from Base to the newest release.",
  pokemon: "Follow one species across every set.",
  trainers: "Named characters and the art they appear in.",
  illustrators: "Every card drawn by an artist.",
  community: "Official lists, custom sets and shared shelves.",
  social: "Posts, comments and collector profiles.",
  moderation: "Accounts, posts, comments, uploads and bans.",
  settings: "Accent, binder size, backup and reset.",
};

export default function App() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [store, setStore] = useState<Store>(() => refreshShelves(loadStore()));
  const storeRef = useRef(store);
  storeRef.current = store;
  const localStampRef = useRef(loadLocalStamp());
  const pendingLocalRef = useRef(false);
  const account = useAccount();
  const shelves = useShelves(account.user, account.moderator);
  const sync = useCloudSync({
    member: account.user,
    getStore: () => storeRef.current,
    getStamp: () => localStampRef.current,
    setStamp: (stamp) => {
      localStampRef.current = stamp;
      saveLocalStamp(stamp);
    },
    applyRemote: (next) => setStore(refreshShelves(next)),
  });
  const queueUpload = sync.queueUpload;
  const [accountOpen, setAccountOpen] = useState(false);
  const [changelogOpen, setChangelogOpen] = useState(() => !hasSeenChangelog());
  const [moreOpen, setMoreOpen] = useState(false);
  const route = useRoute();
  const routeKey = useRef("");
  const backfillUidRef = useRef("");
  const [profileTick, setProfileTick] = useState(0);
  const [backfillRetry, setBackfillRetry] = useState(0);
  const [backfillFailed, setBackfillFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const currentKey = JSON.stringify(route);
  const meta = routeMeta(route, catalog, store, shelves.all);
  usePageMeta(meta);

  useEffect(() => {
    void logPageView(route.name);
  }, [route.name]);

  useEffect(() => {
    let alive = true;
    setError(null);
    loadCatalog()
      .then((loaded) => {
        if (alive) setCatalog(loaded);
      })
      .catch((cause: unknown) => {
        if (alive) setError(cause instanceof Error ? cause.message : String(cause));
      });
    return () => {
      alive = false;
    };
  }, [loadAttempt]);

  // A second tab saves the collection: keep this tab in step.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== STORE_KEY || !event.newValue) return;
      const next = parseStore(event.newValue);
      if (!next) return;
      pendingLocalRef.current = false;
      localStampRef.current = loadLocalStamp();
      setStore(refreshShelves(next));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    saveStore(store);
    if (!pendingLocalRef.current) return;
    pendingLocalRef.current = false;
    const stamp = Date.now();
    localStampRef.current = stamp;
    saveLocalStamp(stamp);
    queueUpload(store, stamp);
  }, [store, queueUpload]);

  useEffect(() => {
    if (routeKey.current !== currentKey) {
      routeKey.current = currentKey;
      setMoreOpen(false);
      setAccountOpen(false);
      window.scrollTo({ top: 0 });
    }
  }, [currentKey]);

  // Old profile showcases get their card details from this browser's lists
  // without a manual profile save. Wait until cloud sync finishes its first
  // check for this account, so a device with only some data cannot replace it.
  useEffect(() => {
    if (!account.user) {
      backfillUidRef.current = "";
      setBackfillFailed(false);
      return;
    }
    const uid = account.user.id;
    if (account.ban) return;
    if (!catalog || sync.checked !== uid) return;
    if (backfillUidRef.current === uid) return;
    if (!hasStoreData(storeRef.current)) return;
    backfillUidRef.current = uid;
    void backfillOwnShowcases(uid, catalog, storeRef.current, { trusted: sync.status === "synced" })
      .then((result) => {
        setBackfillFailed(false);
        if (result.filled) setProfileTick((value) => value + 1);
      })
      .catch(() => {
        if (backfillUidRef.current === uid) backfillUidRef.current = "";
        setBackfillFailed(true);
      });
  }, [catalog, account.user, account.ban, sync.status, sync.checked, backfillRetry]);

  // Try the showcase fill again when the page gets focus or the network returns.
  useEffect(() => {
    if (!backfillFailed || account.ban) return;
    const retry = () => setBackfillRetry((value) => value + 1);
    window.addEventListener("focus", retry);
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("focus", retry);
      window.removeEventListener("online", retry);
    };
  }, [backfillFailed, account.ban]);

  const updateStore = useCallback((fn: (state: Store) => Store) => {
    pendingLocalRef.current = true;
    setStore((state) => fn(state));
  }, []);

  // Move old guessed or renamed printing ticks to the real TCGplayer printing
  // slots once, after the printing list is loaded. Version 6 also moves a tick
  // from Cosmos Holo to Cracked Ice Holo when a card's pattern was corrected.
  useEffect(() => {
    if (!catalog || store.version >= 6) return;
    updateStore((state) => (state.version >= 6 ? state : migrateStorePrintings(state, catalog)));
  }, [catalog, store.version, updateStore]);

  const actions = useMemo<CardActions>(
    () => ({
      toggleOwned: (key, variant) => updateStore((state) => toggleOwned(state, key, variant)),
      setQty: (key, variant, qty) => updateStore((state) => setQty(state, key, variant, qty)),
      toggleWant: (key, variant) => updateStore((state) => toggleWant(state, key, variant)),
      setNote: (key, note) => updateStore((state) => setNote(state, key, note)),
      addPrinting: (key, variant) => updateStore((state) => addPrinting(state, key, variant)),
      hidePrinting: (key, variant) => updateStore((state) => hidePrinting(state, key, variant)),
      resetPrintings: (key) => updateStore((state) => clearOverrides(state, key)),
    }),
    [updateStore],
  );

  const printings = Object.values(store.collection).reduce((sum, variants) => sum + Object.keys(variants).length, 0);
  const wants = Object.values(store.wants).reduce((sum, variants) => sum + variants.length, 0);
  const setsTracked = store.lists.filter((list) => list.kind === "set").length;
  const active = NAV.find((item) => item.match.includes(route.name))?.key ?? "";
  const navItems = NAV.filter((item) => item.key !== "moderation" || account.moderator);
  const moreLinks = MORE_LINKS.filter((item) => item.key !== "moderation" || account.moderator);
  const moreActive = moreLinks.some((item) => item.key === active);
  const syncNote = !account.user
    ? "Saved in this browser. Sign in to sync."
    : sync.status === "error"
      ? "Sync needs attention. Open your account."
      : sync.status === "syncing"
        ? "Syncing your collection…"
        : "Saved in this browser and your account.";

  if (error) {
    return (
      <div className="boot">
        <div className="boot-card panel">
          <h1>Catalog did not load</h1>
          <p>{error}</p>
          <button type="button" className="btn primary" onClick={() => setLoadAttempt((value) => value + 1)}>
            Try again
          </button>
          <p className="muted">Check your connection. The catalog loads again when you try.</p>
        </div>
      </div>
    );
  }

  if (!catalog) {
    return (
      <div className="boot">
        <div className="boot-mark">
          <Icon name="ball" size={26} />
        </div>
        <p>Loading the master set catalog…</p>
        <span className="boot-line" />
      </div>
    );
  }

  const props = { catalog, store, actions, updateStore, account, shelves, openAccount: () => setAccountOpen(true) };
  let view: JSX.Element;

  switch (route.name) {
    case "sets":
      view = <Sets {...props} />;
      break;
    case "mine":
      view = <MySets {...props} />;
      break;
    case "set": {
      const list = trackedSet(store, route.id) ?? previewForSet(catalog, route.id);
      view = list ? (
        <MasterSet
          key={list.id}
          {...props}
          list={list}
          tracked={!list.id.startsWith("preview")}
          backHref={href.sets}
        />
      ) : (
        <NotFound title="Set not found" text="That set is not in the catalog." />
      );
      break;
    }
    case "pokemon":
      view = <Pokemon {...props} />;
      break;
    case "species": {
      const list = trackedSpecies(store, route.dex) ?? previewForSpecies(catalog, route.dex);
      view = list ? (
        <MasterSet
          key={list.id}
          {...props}
          list={list}
          tracked={!list.id.startsWith("preview")}
          backHref={href.pokemon}
        />
      ) : (
        <NotFound title="Pokémon not found" text="That National Dex number is not in the catalog." />
      );
      break;
    }
    case "trainers":
      view = <Trainers {...props} />;
      break;
    case "trainer": {
      const list = trackedTrainer(store, route.trainer) ?? previewForTrainer(catalog, route.trainer);
      view = list ? (
        <MasterSet
          key={list.id}
          {...props}
          list={list}
          tracked={!list.id.startsWith("preview")}
          backHref={href.trainers}
        />
      ) : (
        <NotFound title="Trainer not found" text="That Trainer name is not in the catalog." />
      );
      break;
    }
    case "illustrators":
      view = <Illustrators {...props} />;
      break;
    case "illustrator": {
      const list = trackedIllustrator(store, route.illustrator) ?? previewForIllustrator(catalog, route.illustrator);
      view = list ? (
        <MasterSet
          key={list.id}
          {...props}
          list={list}
          tracked={!list.id.startsWith("preview")}
          backHref={href.illustrators}
        />
      ) : (
        <NotFound title="Illustrator not found" text="That illustrator is not in the catalog." />
      );
      break;
    }
    case "community":
      view = <Community {...props} />;
      break;
    case "social":
      view = <Social {...props} />;
      break;
    case "profile":
      view = <Profile key={route.id || "me"} {...props} id={route.id} profileTick={profileTick} />;
      break;
    case "shelf": {
      const pick =
        COMMUNITY.find((entry) => entry.id === route.id) ?? shelves.all.find((entry) => entry.id === route.id);
      view = pick ? (
        <MasterSet
          key={`preview:${pick.id}`}
          {...props}
          list={shelfPreview(pick)}
          tracked={false}
          backHref={href.community}
          onFollow={() => {
            const list = listFromCommunity(pick);
            updateStore((state) => setList(state, list));
            navigate(href.list(list.id));
          }}
        />
      ) : (
        <NotFound title="Shelf not found" text="That shelf is not in the community list." />
      );
      break;
    }
    case "list": {
      const list = store.lists.find((entry) => entry.id === route.id);
      view = list ? (
        <MasterSet key={list.id} {...props} list={list} tracked backHref={href.mine} />
      ) : (
        <NotFound title="List not found" text="That master set is not in this browser." />
      );
      break;
    }
    case "moderation":
      view = <Moderation {...props} />;
      break;
    case "settings":
      view = <Settings {...props} openChangelog={() => setChangelogOpen(true)} />;
      break;
    case "privacy":
      view = <Privacy />;
      break;
    case "terms":
      view = <Terms />;
      break;
    case "thanks":
      view = <Thanks {...props} />;
      break;
    default:
      view = <Home {...props} />;
  }

  return (
    <>
    <div
      className="app"
      style={accentStyle(store.settings.accent)}
      data-hide-images={store.settings.hideImages ? "true" : undefined}
      data-compact={store.settings.compact ? "true" : undefined}
      data-card-size={store.settings.cardSize}
    >
      <aside className="sidebar">
        <a className="brand" href={href.home}>
          <span className="brand-mark">
            <Icon name="ball" size={20} />
          </span>
          <span className="brand-text">
            <strong>Master Set</strong>
            <span>Helper</span>
          </span>
        </a>
        <nav className="nav" aria-label="Main">
          {navItems.map((item) => (
            <a key={item.key} href={item.href} className={`nav-item${active === item.key ? " active" : ""}`}>
              <Icon name={item.icon} size={17} />
              <span>{item.label}</span>
              {item.key === "sets" && setsTracked ? <em>{setsTracked}</em> : null}
              {item.key === "mine" && store.lists.length ? <em>{store.lists.length}</em> : null}
              {item.key === "moderation" && shelves.pending.length ? <em>{shelves.pending.length}</em> : null}
            </a>
          ))}
        </nav>
        {account.ready ? (
          <button type="button" className="account-chip" onClick={() => setAccountOpen(true)} title="Account">
            <Icon name="users" size={16} />
            <span>{account.user ? account.user.name.split(" ")[0] : "Sign in"}</span>
          </button>
        ) : null}
        <div className="sidebar-foot">
          <div className="foot-stat">
            <strong>{num(printings)}</strong>
            <span>printings owned</span>
          </div>
          <div className="foot-stat">
            <strong>{num(wants)}</strong>
            <span>on the want list</span>
          </div>
          <p className="foot-note">{syncNote}</p>
        </div>
      </aside>
      <header className="mobile-top">
        <a className="brand" href={href.home} aria-label="Master Set Helper home">
          <span className="brand-mark">
            <Icon name="ball" size={19} />
          </span>
          <span className="brand-text">
            <strong>Master Set</strong>
            <span>Helper</span>
          </span>
        </a>
        {account.ready ? (
          <button
            type="button"
            className="account-chip mobile-account"
            onClick={() => setAccountOpen(true)}
            title="Account"
            aria-label={account.user ? `Account: ${account.user.name}` : "Sign in"}
          >
            <Icon name="users" size={16} />
            <span>{account.user ? account.user.name.split(" ")[0] : "Sign in"}</span>
          </button>
        ) : null}
      </header>
      <main className="main">
        {view}
        <footer className="site-footer">
          <span>© {new Date().getFullYear()} Master Set Helper · Unofficial fan project</span>
          <nav aria-label="Site links">
            <a href={href.privacy}>Privacy policy</a>
            <a href={href.terms}>Terms of use</a>
            <a href={`mailto:${CONTACT_EMAIL}`}>Contact: {CONTACT_EMAIL}</a>
          </nav>
        </footer>
      </main>
      <nav className="mobile-nav" aria-label="Mobile main">
        {MOBILE_TABS.map((item) => (
          <a
            key={item.key}
            href={item.href}
            className={`mobile-tab${active === item.key ? " active" : ""}`}
            aria-current={active === item.key ? "page" : undefined}
          >
            <Icon name={item.icon} size={22} />
            <span>{item.label}</span>
            {item.key === "mine" && store.lists.length ? (
              <span className="mobile-tab-badge">{store.lists.length > 99 ? "99+" : store.lists.length}</span>
            ) : null}
          </a>
        ))}
        <button
          type="button"
          className={`mobile-tab${moreActive || moreOpen ? " active" : ""}`}
          onClick={() => setMoreOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
        >
          <Icon name="menu" size={22} />
          <span>More</span>
        </button>
      </nav>
      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="More"
        subtitle="Browse by collection type and open your tools."
      >
        <nav className="more-menu" aria-label="More pages">
          {moreLinks.map((item) => (
            <a
              key={item.key}
              href={item.href}
              className={`more-link${active === item.key ? " active" : ""}`}
              onClick={() => setMoreOpen(false)}
              aria-current={active === item.key ? "page" : undefined}
            >
              <span className="more-icon">
                <Icon name={item.icon} size={19} />
              </span>
              <span className="more-text">
                <strong>{item.label}</strong>
                <span>{MORE_DESC[item.key]}</span>
              </span>
              <Icon name="right" size={16} />
            </a>
          ))}
        </nav>
        <div className="more-summary">
          <div>
            <strong>{num(printings)}</strong>
            <span>printings owned</span>
          </div>
          <div>
            <strong>{num(wants)}</strong>
            <span>on the want list</span>
          </div>
        </div>
        <p className="more-note">{syncNote}</p>
      </Modal>
    </div>
    <AccountModal open={accountOpen} account={account} sync={sync} onClose={() => setAccountOpen(false)} />
    <CookieBanner />
    <ChangelogModal
      open={changelogOpen}
      onClose={() => {
        markChangelogSeen();
        setChangelogOpen(false);
      }}
    />
    </>
  );
}

function NotFound({ title, text }: { title: string; text: string }) {
  return (
    <div className="page">
      <div className="panel empty">
        <h1>{title}</h1>
        <p>{text}</p>
        <a className="btn primary" href={href.sets}>
          Browse sets
        </a>
      </div>
    </div>
  );
}
