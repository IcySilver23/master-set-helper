import { useEffect, useMemo, useState } from "react";
import { CardPicker } from "../components/Picker";
import { Bar, Icon } from "../components/ui";
import { cardArtUrl, computeStats, listCards } from "../lib/catalog";
import { initials, num, pct as pctOf, plural } from "../lib/format";
import { shrinkImage } from "../lib/image";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";
import {
  isFollowing,
  loadFollowState,
  loadProfile,
  saveProfile,
  toggleFollow,
  type FollowState,
  type Profile as ProfileData,
  type ProfileShowcase,
} from "../lib/social";
import type { Card } from "../lib/types";

function message(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function FavCard({ card }: { card: Card }) {
  const [failed, setFailed] = useState(false);
  const src = cardArtUrl(card);
  return (
    <a className="fav-card" href={href.set(card.setId)} title={`${card.name} · open set`}>
      <div className="fav-art">
        {src && !failed ? <img src={src} alt={card.name} loading="lazy" onError={() => setFailed(true)} /> : null}
        {!src || failed ? (
          <div className="fav-blank">
            <span>#{card.number}</span>
            <strong>{card.name}</strong>
          </div>
        ) : null}
      </div>
      <span className="fav-name">{card.name}</span>
      <em className="fav-num">#{card.number}</em>
    </a>
  );
}

export function Profile({ id, catalog, store, account, openAccount }: ViewProps & { id: string }) {
  const self = account.user;
  const uid = id || self?.id || "";
  const isSelf = !!uid && !!self && uid === self.id;

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);
  const [followState, setFollowState] = useState<FollowState>({ following: [], followingCount: 0, followerCount: 0 });
  const [followed, setFollowed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [avatarDraft, setAvatarDraft] = useState("");
  const [bannerDraft, setBannerDraft] = useState("");
  const [favoritesDraft, setFavoritesDraft] = useState<string[]>([]);
  const [pickedLists, setPickedLists] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!uid || !account.ready) return;
    let alive = true;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const found = await loadProfile(uid);
        if (alive) setProfile(found);
      } catch {
        if (alive) setProfile(null);
      }
      try {
        const state = await loadFollowState(uid);
        if (alive) setFollowState(state);
      } catch {
        /* counts stay at zero when offline */
      }
      if (self && self.id !== uid) {
        try {
          const on = await isFollowing(self.id, uid);
          if (alive) setFollowed(on);
        } catch {
          if (alive) setFollowed(false);
        }
      } else if (alive) {
        setFollowed(false);
      }
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, [uid, tick, self?.id, account.ready]);

  const localLists = useMemo(
    () =>
      store.lists.map((list) => {
        const stats = computeStats(listCards(catalog, list, store), store);
        return { id: list.id, title: list.title, owned: stats.ownedSlots, total: stats.slots };
      }),
    [catalog, store],
  );

  const displayName = profile?.displayName || (isSelf && self ? self.name : "Collector");
  const bio = profile?.bio ?? "";
  const avatar = profile?.avatar ?? "";
  const banner = profile?.banner ?? "";
  const favorites = profile?.favorites ?? [];
  const showcase = profile?.showcase ?? [];
  const favCards = useMemo(
    () => favorites.map((key) => catalog.byKey.get(key)).filter((card): card is Card => !!card),
    [catalog, favorites],
  );

  const startEdit = () => {
    if (!self) return;
    setName(profile?.displayName || self.name);
    setBioDraft(profile?.bio ?? "");
    setAvatarDraft(profile?.avatar ?? "");
    setBannerDraft(profile?.banner ?? "");
    setFavoritesDraft(profile?.favorites ?? []);
    const titles = new Set((profile?.showcase ?? []).map((entry) => entry.title));
    setPickedLists(localLists.filter((item) => titles.has(item.title)).map((item) => item.id));
    setError(null);
    setNotice(null);
    setEditing(true);
  };

  const pickImage = async (file: File | undefined, kind: "avatar" | "banner") => {
    if (!file) return;
    setError(null);
    try {
      if (kind === "avatar") setAvatarDraft(await shrinkImage(file, 200, 200, 180000));
      else setBannerDraft(await shrinkImage(file, 900, 300, 380000));
    } catch (cause) {
      setError(message(cause));
    }
  };

  const toggleFavorite = (key: string) => {
    setError(null);
    setFavoritesDraft((prev) => {
      if (prev.includes(key)) return prev.filter((entry) => entry !== key);
      if (prev.length >= 12) {
        setError("You can show up to 12 favorite cards. Remove one first.");
        return prev;
      }
      return [...prev, key];
    });
  };

  const toggleList = (listId: string) => {
    setPickedLists((prev) => {
      if (prev.includes(listId)) return prev.filter((entry) => entry !== listId);
      if (prev.length >= 4) {
        setError("You can show up to 4 lists on your profile.");
        return prev;
      }
      return [...prev, listId];
    });
  };

  const save = async () => {
    if (!self) return;
    setSaving(true);
    setError(null);
    try {
      const showcaseNext: ProfileShowcase[] = localLists
        .filter((item) => pickedLists.includes(item.id))
        .slice(0, 4)
        .map((item) => ({
          title: item.title,
          owned: item.owned,
          total: item.total,
          pct: pctOf(item.owned, item.total),
          accent: "violet",
        }));
      const next: ProfileData = {
        uid: self.id,
        displayName: name.trim().slice(0, 60) || self.name,
        bio: bioDraft.trim().slice(0, 500),
        avatar: avatarDraft,
        banner: bannerDraft,
        favorites: favoritesDraft.slice(0, 12),
        showcase: showcaseNext,
        updatedAt: Date.now(),
      };
      await saveProfile(self.id, next);
      setProfile(next);
      setEditing(false);
      setNotice("Profile saved.");
    } catch (cause) {
      setError(message(cause));
    } finally {
      setSaving(false);
    }
  };

  if (!account.ready) {
    return (
      <div className="page">
        <div className="panel empty">
          <h3>Accounts are not set up yet</h3>
          <p>Profiles turn on when the site has its account project.</p>
        </div>
      </div>
    );
  }

  if (!uid) {
    return (
      <div className="page">
        <div className="panel empty">
          <h3>Your collector profile</h3>
          <p>Sign in to set up your profile, showcase your progress and pick favorite cards.</p>
          <button type="button" className="btn primary" onClick={openAccount}>
            <Icon name="users" size={15} /> Sign in
          </button>
        </div>
      </div>
    );
  }

  const onFollow = async () => {
    if (!self) {
      openAccount();
      return;
    }
    setError(null);
    try {
      const now = await toggleFollow(self.id, uid);
      setFollowed(now);
      setTick((value) => value + 1);
    } catch (cause) {
      setError(message(cause));
    }
  };

  const editAvatar = editing ? avatarDraft : avatar;
  const editBanner = editing ? bannerDraft : banner;

  return (
    <div className="page profile-page">
      <div className="crumbs">
        <a href={href.social} className="back">
          <Icon name="left" size={15} /> Social
        </a>
        <span className="crumb-kind">Profile</span>
        {isSelf ? <span className="muted small">This is you</span> : null}
      </div>

      <header className="panel profile-head">
        <div className={`profile-banner${editBanner ? "" : " empty"}`}>
          {editBanner ? <img src={editBanner} alt="" /> : null}
        </div>
        <div className="profile-id">
          <div className="profile-avatar">
            {editAvatar ? <img src={editAvatar} alt="" /> : <span>{initials(editing ? name : displayName) || "?"}</span>}
          </div>
          <div className="profile-meta">
            <h1>{editing ? name.trim() || displayName : displayName}</h1>
            {!editing ? (
              <p className={`profile-bio${bio ? "" : " muted"}`}>{bio || "No bio yet."}</p>
            ) : null}
            <div className="profile-stats">
              <span className="chip">
                {num(followState.followerCount)} {plural(followState.followerCount, "follower")}
              </span>
              <span className="chip">{num(followState.followingCount)} following</span>
            </div>
          </div>
          <div className="profile-actions">
            {isSelf && !editing ? (
              <button type="button" className="btn primary" onClick={startEdit}>
                <Icon name="sliders" size={15} /> Edit profile
              </button>
            ) : null}
            {!isSelf ? (
              self ? (
                <button type="button" className={`btn${followed ? "" : " primary"}`} onClick={() => void onFollow()}>
                  <Icon name={followed ? "check" : "plus"} size={15} /> {followed ? "Following" : "Follow"}
                </button>
              ) : (
                <button type="button" className="btn primary" onClick={openAccount}>
                  Sign in to follow
                </button>
              )
            ) : null}
          </div>
        </div>
      </header>

      {error ? <p className="form-error">{error}</p> : null}
      {notice && !editing ? <p className="master-notice">{notice}</p> : null}

      {editing ? (
        <section className="panel profile-edit">
          <div className="section-head">
            <div>
              <h2>Edit profile</h2>
              <p>These details show to everyone who opens your profile.</p>
            </div>
          </div>
          <div className="form edit-form">
            <label className="field">
              <span>Display name</span>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={60} placeholder="Your name or handle" />
            </label>
            <label className="field">
              <span>Bio</span>
              <textarea
                value={bioDraft}
                onChange={(event) => setBioDraft(event.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Tell people what you collect."
              />
            </label>

            <div className="edit-media">
              <div className="edit-media-row">
                <div>
                  <strong>Profile picture</strong>
                  <p className="muted small">Shown on your profile and posts. A square image works best.</p>
                  <div className="edit-media-actions">
                    <label className="btn small">
                      <Icon name="upload" size={13} /> Choose picture
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(event) => {
                          void pickImage(event.target.files?.[0], "avatar");
                          event.target.value = "";
                        }}
                      />
                    </label>
                    {avatarDraft ? (
                      <button type="button" className="btn small danger" onClick={() => setAvatarDraft("")}>
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
                <div className="edit-preview avatar-preview">
                  {avatarDraft ? <img src={avatarDraft} alt="" /> : <span>{initials(name) || "?"}</span>}
                </div>
              </div>
              <div className="edit-media-row">
                <div>
                  <strong>Banner</strong>
                  <p className="muted small">The wide image at the top of your profile.</p>
                  <div className="edit-media-actions">
                    <label className="btn small">
                      <Icon name="upload" size={13} /> Choose banner
                      <input
                        type="file"
                        accept="image/*"
                        hidden
                        onChange={(event) => {
                          void pickImage(event.target.files?.[0], "banner");
                          event.target.value = "";
                        }}
                      />
                    </label>
                    {bannerDraft ? (
                      <button type="button" className="btn small danger" onClick={() => setBannerDraft("")}>
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>
                <div className="edit-preview banner-preview">
                  {bannerDraft ? <img src={bannerDraft} alt="" /> : <span className="muted small">No banner</span>}
                </div>
              </div>
            </div>

            <div className="edit-block">
              <div className="edit-block-head">
                <div>
                  <strong>Progress showcase</strong>
                  <p className="muted small">Pick up to 4 of your lists. People see a snapshot of your progress.</p>
                </div>
                <span className="muted small">{pickedLists.length} / 4</span>
              </div>
              {localLists.length ? (
                <div className="pick-list">
                  {localLists.map((item) => {
                    const active = pickedLists.includes(item.id);
                    return (
                      <button
                        type="button"
                        key={item.id}
                        className={`pick-item${active ? " active" : ""}`}
                        onClick={() => toggleList(item.id)}
                      >
                        <span className="pick-check">{active ? <Icon name="check" size={13} /> : null}</span>
                        <span className="pick-title">{item.title}</span>
                        <span className="muted small">
                          {pctOf(item.owned, item.total)}% · {num(item.owned)} / {num(item.total)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="page-note">You have no lists yet. Follow a set first.</p>
              )}
            </div>

            <div className="edit-block">
              <div className="edit-block-head">
                <div>
                  <strong>Favorite cards</strong>
                  <p className="muted small">Pick up to 12 cards for a shelf on your profile.</p>
                </div>
                <button type="button" className="btn small primary" onClick={() => setPicking(true)}>
                  <Icon name="search" size={13} /> Search cards
                </button>
              </div>
              {favoritesDraft.length ? (
                <div className="fav-edit-list">
                  {favoritesDraft.map((key) => {
                    const card = catalog.byKey.get(key);
                    return (
                      <button type="button" key={key} className="btn small" onClick={() => toggleFavorite(key)} title="Remove card">
                        {card ? `${card.name} · #${card.number}` : key} <Icon name="x" size={12} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="page-note">No favorite cards picked yet.</p>
              )}
            </div>

            <div className="form-actions">
              <button
                type="button"
                className="btn ghost"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setError(null);
                  setNotice(null);
                }}
              >
                Cancel
              </button>
              <button type="button" className="btn primary" disabled={saving} onClick={() => void save()}>
                {saving ? "Saving…" : "Save profile"}
              </button>
            </div>
          </div>
        </section>
      ) : (
        <>
          {loading && !profile ? <p className="page-note">Loading profile…</p> : null}
          {!loading && !profile && !isSelf ? (
            <p className="page-note">This collector has not set up a profile yet.</p>
          ) : null}

          <section className="section">
            <div className="section-head">
              <div>
                <h2>Progress showcase</h2>
                <p>
                  Master sets {isSelf ? "you follow" : `${displayName} follows`}
                  {showcase.length ? ` · ${showcase.length} list${showcase.length === 1 ? "" : "s"}` : ""}.
                </p>
              </div>
            </div>
            {showcase.length ? (
              <div className="showcase-grid">
                {showcase.map((item) => (
                  <article className="panel showcase-card" key={item.title}>
                    <div className="showcase-top">
                      <h3>{item.title}</h3>
                      <strong>{item.pct}%</strong>
                    </div>
                    <Bar owned={item.owned} total={item.total} />
                    <p className="muted small">
                      {num(item.owned)} / {num(item.total)} printings collected
                    </p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="page-note">
                {isSelf ? "No progress shown yet. Click Edit profile to pick lists." : "No progress shown yet."}
              </p>
            )}
          </section>

          <section className="section">
            <div className="section-head">
              <div>
                <h2>Favorite cards</h2>
                <p>
                  {favCards.length
                    ? `A shelf of ${isSelf ? "your" : `${displayName}'s`} favorite cards.`
                    : isSelf
                      ? "Add favorite cards from Edit profile."
                      : "No favorite cards yet."}
                </p>
              </div>
            </div>
            {favCards.length ? (
              <div className="fav-shelf">
                {favCards.map((card) => (
                  <FavCard key={card.key} card={card} />
                ))}
              </div>
            ) : null}
          </section>
        </>
      )}

      {picking ? (
        <CardPicker
          catalog={catalog}
          selected={favoritesDraft}
          onToggle={toggleFavorite}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </div>
  );
}
