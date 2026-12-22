import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { HeroLogos, LogoRibbon } from "../components/HeroLogos";
import { ListCard } from "../components/ListCard";
import { Bar, Chip, Icon, Ring, SetLogo } from "../components/ui";
import { computeStats, listCards } from "../lib/catalog";
import { listFromCommunity, COMMUNITY } from "../lib/community";
import { setList } from "../lib/collection";
import { num, pct } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href, navigate } from "../lib/router";
import type { SetInfo } from "../lib/types";

export function Home({ catalog, store, updateStore }: ViewProps) {
  // The card data sorts by year only, so sort by the full date here to find
  // the newest sets.
  const byDate = useMemo(
    () => [...catalog.sets].sort((a, b) => b.released.localeCompare(a.released)),
    [catalog],
  );

  // The hero floats the newest sets, then one main set from each older era.
  // A new set takes its place as soon as the card data has it.
  const showcase = useMemo(() => {
    const newest = byDate.slice(0, 6);
    const seen = new Set(newest.map((set) => set.series));
    const eras: SetInfo[] = [];
    for (const set of byDate) {
      if (eras.length === 6) break;
      if (seen.has(set.series) || set.total < 60) continue;
      seen.add(set.series);
      eras.push(set);
    }
    return [...newest, ...eras];
  }, [byDate]);

  // The band starts with the newest sets, then one main set per era that the
  // hero does not show. It also follows the card data, so no list to keep.
  const band = useMemo(() => {
    const heroIds = new Set(showcase.map((set) => set.id));
    const seen = new Set<string>();
    const eras: SetInfo[] = [];
    for (const set of byDate) {
      if (eras.length === 14) break;
      if (heroIds.has(set.id) || seen.has(set.series) || set.total < 60) continue;
      seen.add(set.series);
      eras.push(set);
    }
    return [...byDate.slice(0, 6), ...eras];
  }, [byDate, showcase]);

  // The hero passes the pointer position to the floating logos.
  const onHeroMove = (event: ReactPointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", ((event.clientX - box.left) / box.width - 0.5).toFixed(3));
    event.currentTarget.style.setProperty("--my", ((event.clientY - box.top) / box.height - 0.5).toFixed(3));
  };

  const onHeroLeave = (event: ReactPointerEvent<HTMLElement>) => {
    event.currentTarget.style.setProperty("--mx", "0");
    event.currentTarget.style.setProperty("--my", "0");
  };
  const tracked = useMemo(
    () => store.lists.map((list) => ({ list, stats: computeStats(listCards(catalog, list, store), store) })),
    [catalog, store],
  );

  const totals = tracked.reduce(
    (acc, item) => ({
      slots: acc.slots + item.stats.slots,
      ownedSlots: acc.ownedSlots + item.stats.ownedSlots,
      complete: acc.complete + (item.stats.slots > 0 && item.stats.ownedSlots === item.stats.slots ? 1 : 0),
    }),
    { slots: 0, ownedSlots: 0, complete: 0 },
  );

  const printings = Object.values(store.collection).reduce((sum, variants) => sum + Object.keys(variants).length, 0);
  const copies = Object.values(store.collection).reduce(
    (sum, variants) => sum + Object.values(variants).reduce((a, b) => a + b, 0),
    0,
  );
  const wants = Object.values(store.wants).reduce((sum, variants) => sum + variants.length, 0);
  const trackedSets = new Set(store.lists.filter((list) => list.kind === "set").map((list) => list.setId));
  const fresh = catalog.sets.filter((set) => !trackedSets.has(set.id)).slice(0, 4);
  const picks = COMMUNITY.slice(0, 3);

  // On a phone, keep the main action on screen after the hero scrolls away,
  // except near the footer so it never covers the legal links.
  const heroActionsRef = useRef<HTMLDivElement>(null);
  const [heroVisible, setHeroVisible] = useState(true);
  const [footerVisible, setFooterVisible] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const hero = heroActionsRef.current;
    const footer = document.querySelector(".site-footer");
    const heroObserver = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry) setHeroVisible(entry.isIntersecting);
    });
    const footerObserver = new IntersectionObserver((entries) => {
      const entry = entries[0];
      if (entry) setFooterVisible(entry.isIntersecting);
    });
    if (hero) heroObserver.observe(hero);
    if (footer) footerObserver.observe(footer);
    return () => {
      heroObserver.disconnect();
      footerObserver.disconnect();
    };
  }, []);
  const showMobileCta = !heroVisible && !footerVisible;

  return (
    <div className="page">
      <section className="hero panel" onPointerMove={onHeroMove} onPointerLeave={onHeroLeave}>
        <HeroLogos sets={showcase} />
        <div className="hero-copy">
          <span className="eyebrow">Master set tracker</span>
          <h1>Every card. Every printing. One binder.</h1>
          <p>
            Follow official sets printing by printing, build single-Pokémon, Trainer and illustrator master sets, and
            collect the official and community lists you like. It saves in this browser and syncs to your account when you
            sign in.
          </p>
          <div className="hero-actions" ref={heroActionsRef}>
            <a className="btn primary" href={href.sets}>
              Browse sets <Icon name="right" size={16} />
            </a>
            <a className="btn ghost" href={href.community}>
              Community lists
            </a>
          </div>
        </div>
        <div className="hero-ring">
          <Ring value={pct(totals.ownedSlots, totals.slots)} size={148} stroke={10} sublabel="master" />
          <span>
            {num(totals.ownedSlots)} / {num(totals.slots)} printings
          </span>
        </div>
      </section>

      <LogoRibbon sets={band} />

      <section className="stats">
        <div className="stat panel">
          <span className="stat-label">Printings owned</span>
          <strong className="stat-value">{num(printings)}</strong>
          <span className="stat-sub">{num(copies)} copies in total</span>
        </div>
        <div className="stat panel">
          <span className="stat-label">Master sets followed</span>
          <strong className="stat-value">{num(store.lists.length)}</strong>
          <span className="stat-sub">{num(totals.complete)} finished</span>
        </div>
        <div className="stat panel">
          <span className="stat-label">On the want list</span>
          <strong className="stat-value">{num(wants)}</strong>
          <span className="stat-sub">printings to hunt</span>
        </div>
        <div className="stat panel">
          <span className="stat-label">Sets in the catalog</span>
          <strong className="stat-value">{num(catalog.sets.length)}</strong>
          <span className="stat-sub">{num(catalog.cards.length)} cards · {num(catalog.species.length)} species</span>
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Your master sets</h2>
            <p>Progress counts every printing in the list.</p>
          </div>
          <a className="link" href={href.mine}>
            All my sets <Icon name="right" size={14} />
          </a>
        </div>
        {tracked.length ? (
          <div className="list-grid">
            {tracked.slice(0, 4).map((item) => (
              <ListCard key={item.list.id} list={item.list} stats={item.stats} />
            ))}
          </div>
        ) : (
          <div className="panel empty">
            <h3>No master sets yet</h3>
            <p>Pick a set, a Pokémon, a Trainer or an illustrator to start tracking.</p>
            <a className="btn primary" href={href.sets}>
              Browse sets
            </a>
          </div>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Five ways to collect</h2>
            <p>One tracker for each kind of master set.</p>
          </div>
        </div>
        <div className="paths">
          <a className="path panel" href={href.sets}>
            <span className="path-icon"><Icon name="layers" size={20} /></span>
            <h3>Official sets</h3>
            <p>Every set in the catalog, with base, reverse holo and secret slots.</p>
            <span className="link">Browse sets <Icon name="right" size={14} /></span>
          </a>
          <a className="path panel" href={href.pokemon}>
            <span className="path-icon"><Icon name="ball" size={20} /></span>
            <h3>Pokémon</h3>
            <p>One species across every set: Pikachu, Charizard, Eevee and the rest.</p>
            <span className="link">Pick a Pokémon <Icon name="right" size={14} /></span>
          </a>
          <a className="path panel" href={href.trainers}>
            <span className="path-icon"><Icon name="users" size={20} /></span>
            <h3>Trainers</h3>
            <p>Named characters with their Trainer cards and the cards where they stand in the art.</p>
            <span className="link">Pick a Trainer <Icon name="right" size={14} /></span>
          </a>
          <a className="path panel" href={href.illustrators}>
            <span className="path-icon"><Icon name="brush" size={20} /></span>
            <h3>Illustrators</h3>
            <p>Every card drawn by an illustrator: Ken Sugimori, 5ban Graphics and the rest.</p>
            <span className="link">Pick an illustrator <Icon name="right" size={14} /></span>
          </a>
          <a className="path panel" href={href.community}>
            <span className="path-icon"><Icon name="sparkle" size={20} /></span>
            <h3>Community</h3>
            <p>Official lists for themes and subsets, plus your own custom sets.</p>
            <span className="link">See lists <Icon name="right" size={14} /></span>
          </a>
        </div>
      </section>

      {fresh.length ? (
        <section className="section">
          <div className="section-head">
            <div>
              <h2>Fresh sets</h2>
              <p>The newest sets you are not following yet.</p>
            </div>
            <a className="link" href={href.sets}>
              All sets <Icon name="right" size={14} />
            </a>
          </div>
          <div className="mini-grid">
            {fresh.map((set) => (
              <a className="mini-set panel" href={href.set(set.id)} key={set.id}>
                <SetLogo set={set} />
                <strong className="mini-name">{set.name}</strong>
                <div className="mini-meta">
                  <span>{set.series}</span>
                  <span>{set.printed} + {set.total - set.printed} secret</span>
                </div>
                <Bar owned={0} total={set.total} small />
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Official picks</h2>
            <p>Lists made by Master Set Helper.</p>
          </div>
          <a className="link" href={href.community}>
            All lists <Icon name="right" size={14} />
          </a>
        </div>
        <div className="community-grid">
          {picks.map((pick) => {
            const added = store.lists.find((list) => list.recipeId === pick.id);
            return (
              <article className="community-card panel" key={pick.id}>
                <div className="community-top">
                  <div className="community-tags">
                    <Chip tone="accent">
                      {pick.kind === "species"
                        ? "Pokémon"
                        : pick.kind === "trainer"
                          ? "Trainers"
                          : pick.kind === "illustrator"
                            ? "Illustrators"
                            : pick.kind === "recipe"
                              ? "Subset"
                              : "Era"}
                    </Chip>
                    {pick.official ? (
                      <Chip tone="official">
                        <Icon name="check" size={11} /> Official
                      </Chip>
                    ) : null}
                  </div>
                  <span className="likes">
                    <Icon name="star-fill" size={12} /> {pick.likes}
                  </span>
                </div>
                <h3>{pick.title}</h3>
                <p>{pick.subtitle}</p>
                <div className="community-foot">
                  <span className="author">by {pick.author}</span>
                  {added ? (
                    <a className="btn small" href={href.list(added.id)}>
                      Open
                    </a>
                  ) : (
                    <button
                      type="button"
                      className="btn small primary"
                      onClick={() => {
                        const list = listFromCommunity(pick);
                        updateStore((state) => setList(state, list));
                        navigate(href.list(list.id));
                      }}
                    >
                      <Icon name="plus" size={13} /> Add
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
      {showMobileCta ? (
        <a className="mobile-cta" href={href.sets}>
          Browse sets <Icon name="right" size={16} />
        </a>
      ) : null}
    </div>
  );
}
