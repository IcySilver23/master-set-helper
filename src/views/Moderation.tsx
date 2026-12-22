import { useEffect, useMemo, useState } from "react";
import { Chip, Icon, Modal, SearchField, Segmented } from "../components/ui";
import { loadVisitStats, pageLabel, type TrafficSummary } from "../lib/analytics";
import { deleteUpload, setUploadApproved, type UploadRow } from "../lib/backend";
import { initials, num } from "../lib/format";
import {
  banAccount,
  loadModerationData,
  removeAccountContent,
  unbanAccount,
  type ModerationAccount,
  type ModerationData,
} from "../lib/moderation";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";
import { deleteComment, deletePost, type Comment, type Post } from "../lib/social";

type Tab = "accounts" | "posts" | "comments" | "uploads";
type AccountFilter = "all" | "banned";
type UploadFilter = "all" | "pending" | "live";

function message(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function dateText(ms: number): string {
  if (!ms) return "Unknown";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function dateTimeText(ms: number): string {
  if (!ms) return "Unknown time";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function snippet(text: string, max = 150): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function displayName(account: ModerationAccount): string {
  return account.name || "Collector";
}

export function Moderation({ account, shelves }: ViewProps) {
  if (!account.ready) {
    return (
      <div className="page">
        <div className="panel empty">
          <div className="empty-icon">
            <Icon name="lock" size={22} />
          </div>
          <h3>Accounts are not set up yet</h3>
          <p>Moderation turns on when the site has its account project.</p>
        </div>
      </div>
    );
  }
  if (!account.moderator) {
    return (
      <div className="page">
        <div className="panel empty">
          <div className="empty-icon">
            <Icon name="lock" size={22} />
          </div>
          <h3>Moderators only</h3>
          <p>This page is for the site owner. Sign in with the owner account to see accounts and moderation tools.</p>
          <a className="btn" href={href.home}>
            Back to Home
          </a>
        </div>
      </div>
    );
  }
  return <ModerationPanel account={account} shelves={shelves} />;
}

function ModerationPanel({ account, shelves }: Pick<ViewProps, "account" | "shelves">) {
  const [tab, setTab] = useState<Tab>("accounts");
  const [data, setData] = useState<ModerationData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [query, setQuery] = useState("");
  const [accountFilter, setAccountFilter] = useState<AccountFilter>("all");
  const [uploadFilter, setUploadFilter] = useState<UploadFilter>("all");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banTarget, setBanTarget] = useState<ModerationAccount | null>(null);
  const [banReason, setBanReason] = useState("");
  const [banError, setBanError] = useState<string | null>(null);
  const [traffic, setTraffic] = useState<TrafficSummary | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadModerationData()
      .then((next) => {
        if (!alive) return;
        setData(next);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (alive) setError(message(cause));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  // Page views are optional. A read error never blocks the moderation tools.
  useEffect(() => {
    let alive = true;
    loadVisitStats(7)
      .then((next) => {
        if (alive) setTraffic(next);
      })
      .catch(() => {
        if (alive) setTraffic(null);
      });
    return () => {
      alive = false;
    };
  }, [tick]);

  const term = query.trim().toLowerCase();
  const myId = account.user?.id ?? "";

  const accounts = useMemo(() => {
    let rows = data?.accounts ?? [];
    if (accountFilter === "banned") rows = rows.filter((entry) => !!entry.ban);
    if (term) {
      rows = rows.filter((entry) => `${entry.name} ${entry.email} ${entry.uid}`.toLowerCase().includes(term));
    }
    return rows;
  }, [data, accountFilter, term]);

  const posts = useMemo(() => {
    const rows = [...(data?.posts ?? [])].sort((a, b) => b.createdAt - a.createdAt);
    if (!term) return rows;
    return rows.filter((post) => `${post.text} ${post.authorName} ${post.authorId}`.toLowerCase().includes(term));
  }, [data, term]);

  const comments = useMemo(() => {
    const rows = [...(data?.comments ?? [])].sort((a, b) => b.createdAt - a.createdAt);
    if (!term) return rows;
    return rows.filter((comment) => `${comment.text} ${comment.authorName} ${comment.authorId}`.toLowerCase().includes(term));
  }, [data, term]);

  const uploads = useMemo(() => {
    let rows = data?.uploads ?? [];
    if (uploadFilter === "pending") rows = rows.filter((row) => !row.approved);
    if (uploadFilter === "live") rows = rows.filter((row) => row.approved);
    if (term) {
      rows = rows.filter((row) =>
        `${row.title} ${row.subtitle} ${row.description} ${row.author} ${row.ownerId}`.toLowerCase().includes(term),
      );
    }
    return rows;
  }, [data, uploadFilter, term]);

  const accountNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of data?.accounts ?? []) map.set(entry.uid, displayName(entry));
    return map;
  }, [data]);

  const commentCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const comment of data?.comments ?? []) map.set(comment.postId, (map.get(comment.postId) ?? 0) + 1);
    return map;
  }, [data]);

  const postById = useMemo(() => {
    const map = new Map<string, Post>();
    for (const post of data?.posts ?? []) map.set(post.id, post);
    return map;
  }, [data]);

  const pendingCount = (data?.uploads ?? []).filter((row) => !row.approved).length;
  const liveCount = (data?.uploads ?? []).length - pendingCount;
  const bannedCount = (data?.bans ?? []).length;
  const topPage = traffic?.pages[0];

  const selectTab = (next: Tab) => {
    setTab(next);
    setQuery("");
    setError(null);
    setNotice(null);
  };

  const runAction = async (key: string, work: () => Promise<void>, done: string, refresh = true) => {
    setError(null);
    setNotice(null);
    setBusyKey(key);
    try {
      await work();
      if (refresh) setTick((value) => value + 1);
      setNotice(done);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusyKey(null);
    }
  };

  const openBan = (target: ModerationAccount) => {
    setBanReason("");
    setBanError(null);
    setError(null);
    setNotice(null);
    setBanTarget(target);
  };

  const closeBan = () => {
    if (busyKey === "ban") return;
    setBanTarget(null);
    setBanError(null);
  };

  const submitBan = async () => {
    if (!banTarget) return;
    setBanError(null);
    setBusyKey("ban");
    try {
      await banAccount(banTarget.uid, banReason);
      setNotice(`${displayName(banTarget)} is banned. They cannot post, comment, like, follow, publish or edit their profile.`);
      setError(null);
      setBanTarget(null);
      setBanReason("");
      setTick((value) => value + 1);
    } catch (cause) {
      setBanError(message(cause));
    } finally {
      setBusyKey(null);
    }
  };

  const unban = (target: ModerationAccount) => {
    if (!window.confirm(`Remove the ban on ${displayName(target)}? They can post and comment again.`)) return;
    void runAction(`account:${target.uid}`, () => unbanAccount(target.uid), `${displayName(target)} is no longer banned.`);
  };

  const removeContent = (target: ModerationAccount) => {
    const total = target.posts + target.comments;
    const text = `Delete ${num(total)} ${total === 1 ? "item" : "items"} by ${displayName(target)}? This removes their posts and comments. Comments by other people on their posts also go.`;
    if (!window.confirm(text)) return;
    void runAction(
      `account:${target.uid}`,
      () => removeAccountContent(target.uid, data?.posts ?? [], data?.comments ?? []),
      `Removed posts and comments by ${displayName(target)}.`,
    );
  };

  const removePost = (post: Post) => {
    if (!window.confirm("Delete this post and all its comments?")) return;
    void runAction(`post:${post.id}`, () => deletePost(post.id), "Post deleted.");
  };

  const removeComment = (comment: Comment) => {
    if (!window.confirm("Delete this comment?")) return;
    void runAction(`comment:${comment.id}`, () => deleteComment(comment.postId, comment.id), "Comment deleted.");
  };

  const approve = (row: UploadRow) => {
    void runAction(
      `upload:${row.id}`,
      async () => {
        await setUploadApproved(row.id, true);
        shelves.reload();
      },
      `"${row.title}" is now live in Community.`,
    );
  };

  const hide = (row: UploadRow) => {
    void runAction(
      `upload:${row.id}`,
      async () => {
        await setUploadApproved(row.id, false);
        shelves.reload();
      },
      `"${row.title}" is hidden from Community.`,
    );
  };

  const removeUpload = (row: UploadRow) => {
    if (!window.confirm(`Delete "${row.title}" from Community?`)) return;
    void runAction(
      `upload:${row.id}`,
      async () => {
        await deleteUpload(row.id);
        shelves.reload();
      },
      `"${row.title}" was deleted.`,
    );
  };

  const retry = () => setTick((value) => value + 1);

  return (
    <div className="page moderation-page">
      <header className="page-head">
        <span className="eyebrow">Moderation</span>
        <h1>Keep the site safe</h1>
        <p>
          See every account, remove posts and comments, approve or hide shared sets, and ban or unban people. Only the
          site owner can open this page.
        </p>
        <div className="head-actions">
          <button type="button" className="btn" onClick={retry} disabled={loading}>
            <Icon name="sync" size={15} /> {loading ? "Refreshing…" : "Refresh"}
          </button>
        </div>
      </header>

      {data ? (
        <section className="stats">
          <div className="stat panel">
            <span className="stat-label">Accounts</span>
            <strong className="stat-value">{num(data.accounts.length)}</strong>
            <span className="stat-sub">{num(bannedCount)} banned</span>
          </div>
          <div className="stat panel">
            <span className="stat-label">Posts</span>
            <strong className="stat-value">{num(data.posts.length)}</strong>
            <span className="stat-sub">
              {num(data.comments.length)} {data.comments.length === 1 ? "comment" : "comments"} in total
            </span>
          </div>
          <div className="stat panel">
            <span className="stat-label">Comments</span>
            <strong className="stat-value">{num(data.comments.length)}</strong>
            <span className="stat-sub">across all posts</span>
          </div>
          <div className="stat panel">
            <span className="stat-label">Uploads waiting</span>
            <strong className="stat-value">{num(pendingCount)}</strong>
            <span className="stat-sub">{num(liveCount)} live in Community</span>
          </div>
          <div className="stat panel">
            <span className="stat-label">Page views (7 days)</span>
            <strong className="stat-value">{traffic ? num(traffic.total) : "—"}</strong>
            <span className="stat-sub">
              {traffic
                ? topPage
                  ? `Top: ${pageLabel(topPage.page)} (${num(topPage.count)})`
                  : "No views counted yet"
                : "Counted without cookies"}
            </span>
          </div>
        </section>
      ) : null}

      {error ? (
        <p className="form-error mod-alert" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mod-notice mod-alert" role="status">
          <Icon name="check" size={14} /> {notice}
        </p>
      ) : null}

      <div className="mod-bar">
        <Segmented
          value={tab}
          onChange={selectTab}
          options={[
            { value: "accounts", label: "Accounts", count: data?.accounts.length },
            { value: "posts", label: "Posts", count: data?.posts.length },
            { value: "comments", label: "Comments", count: data?.comments.length },
            { value: "uploads", label: "Uploads", count: data?.uploads.length },
          ]}
        />
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder={
            tab === "accounts"
              ? "Search name, email or account ID"
              : tab === "posts"
                ? "Search posts or authors"
                : tab === "comments"
                  ? "Search comments or authors"
                  : "Search uploads or authors"
          }
        />
      </div>

      {loading && !data ? (
        <div className="panel empty">
          <p>Loading accounts and posts…</p>
        </div>
      ) : null}

      {!loading && !data && error ? (
        <div className="panel empty">
          <h3>Moderation data did not load</h3>
          <p>{error}</p>
          <button type="button" className="btn primary" onClick={retry}>
            Try again
          </button>
        </div>
      ) : null}

      {data && tab === "accounts" ? (
        <>
          <div className="mod-tools">
            <Segmented
              value={accountFilter}
              onChange={setAccountFilter}
              options={[
                { value: "all", label: "All accounts", count: data.accounts.length },
                { value: "banned", label: "Banned", count: bannedCount },
              ]}
            />
            <span className="result-count">
              {num(accounts.length)} {accounts.length === 1 ? "account" : "accounts"}
            </span>
          </div>
          <p className="page-note">
            Email addresses appear when each person next opens the site signed in. Account IDs are shown for reference.
          </p>
          {accounts.length ? (
            <div className="mod-list">
              {accounts.map((entry) => {
                const isSelf = entry.uid === myId;
                const busy = busyKey === `account:${entry.uid}`;
                const totalContent = entry.posts + entry.comments;
                return (
                  <article
                    className={`panel mod-card mod-account${entry.ban ? " is-banned" : ""}`}
                    key={entry.uid}
                    data-account-id={entry.uid}
                  >
                    <div className="mod-account-top">
                      <span className="mod-avatar">
                        {entry.avatar ? <img src={entry.avatar} alt="" /> : <span>{initials(displayName(entry)) || "?"}</span>}
                      </span>
                      <div className="mod-account-who">
                        <div className="mod-name-row">
                          <strong>{displayName(entry)}</strong>
                          {isSelf ? <Chip tone="accent">You · owner</Chip> : null}
                          {entry.ban ? (
                            <Chip tone="warn">
                              <Icon name="lock" size={11} /> Banned
                            </Chip>
                          ) : null}
                          {entry.hasProfile ? <Chip tone="muted">Profile</Chip> : null}
                        </div>
                        <span className={`mod-email${entry.email ? "" : " muted"}`}>
                          {entry.email || "No email on file yet"}
                        </span>
                        <code className="mod-uid">{entry.uid}</code>
                      </div>
                    </div>
                    <div className="mod-meta-grid">
                      <span>
                        <strong>{num(entry.posts)}</strong> {entry.posts === 1 ? "post" : "posts"}
                      </span>
                      <span>
                        <strong>{num(entry.comments)}</strong> {entry.comments === 1 ? "comment" : "comments"}
                      </span>
                      <span>
                        <strong>{num(entry.uploads)}</strong> {entry.uploads === 1 ? "upload" : "uploads"}
                      </span>
                      <span>{entry.createdAt ? `Joined ${dateText(entry.createdAt)}` : "Joined date not tracked yet"}</span>
                      <span>{entry.lastSeen ? `Last seen ${dateText(entry.lastSeen)}` : "Not seen signed in yet"}</span>
                    </div>
                    {entry.ban ? (
                      <p className="mod-ban">
                        <Icon name="lock" size={13} /> Banned {dateText(entry.ban.bannedAt)}
                        {entry.ban.reason ? ` · ${entry.ban.reason}` : " · No reason given"}
                      </p>
                    ) : null}
                    <div className="mod-actions">
                      <a className="btn small" href={href.profile(entry.uid)}>
                        View profile
                      </a>
                      {!isSelf ? (
                        entry.ban ? (
                          <button
                            type="button"
                            className="btn small primary"
                            disabled={busyKey !== null}
                            onClick={() => unban(entry)}
                          >
                            <Icon name="check" size={13} /> Unban
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn small danger"
                            disabled={busyKey !== null}
                            onClick={() => openBan(entry)}
                          >
                            <Icon name="lock" size={13} /> Ban
                          </button>
                        )
                      ) : null}
                      {totalContent > 0 ? (
                        <button
                          type="button"
                          className="btn small danger"
                          disabled={busyKey !== null}
                          onClick={() => removeContent(entry)}
                        >
                          <Icon name="trash" size={13} /> Remove posts &amp; comments ({num(totalContent)})
                        </button>
                      ) : null}
                      {busy ? <span className="muted small">Working…</span> : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="panel empty">
              <h3>No accounts match</h3>
              <p>Try another name, email or account ID, or switch the filter.</p>
            </div>
          )}
        </>
      ) : null}

      {data && tab === "posts" ? (
        posts.length ? (
          <div className="mod-list">
            {posts.map((post) => {
              const author = accountNames.get(post.authorId) || post.authorName || "Collector";
              const count = commentCounts.get(post.id) ?? 0;
              return (
                <article className="panel mod-card" key={post.id} data-post-id={post.id}>
                  <div className="mod-card-head">
                    <div className="mod-who">
                      <a href={href.profile(post.authorId)}>
                        <strong>{author}</strong>
                      </a>
                      <span className="muted small">
                        {dateTimeText(post.createdAt)} · {num(post.likedBy.length)} {post.likedBy.length === 1 ? "like" : "likes"} · {num(count)}{" "}
                        {count === 1 ? "comment" : "comments"}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn small danger"
                      disabled={busyKey === `post:${post.id}`}
                      onClick={() => removePost(post)}
                    >
                      <Icon name="trash" size={13} /> Delete post
                    </button>
                  </div>
                  <p className="mod-text">{post.text}</p>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="panel empty">
            <h3>{term ? "No posts match" : "No posts yet"}</h3>
            <p>{term ? "Try another word or author." : "Posts from Social will show here for review."}</p>
          </div>
        )
      ) : null}

      {data && tab === "comments" ? (
        comments.length ? (
          <div className="mod-list">
            {comments.map((comment) => {
              const author = accountNames.get(comment.authorId) || comment.authorName || "Collector";
              const post = postById.get(comment.postId);
              const postAuthor = post ? accountNames.get(post.authorId) || post.authorName || "Collector" : "";
              return (
                <article className="panel mod-card" key={comment.id} data-comment-id={comment.id}>
                  <div className="mod-card-head">
                    <div className="mod-who">
                      <a href={href.profile(comment.authorId)}>
                        <strong>{author}</strong>
                      </a>
                      <span className="muted small">
                        {dateTimeText(comment.createdAt)}
                        {post ? ` · on ${postAuthor}'s post` : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn small danger"
                      disabled={busyKey === `comment:${comment.id}`}
                      onClick={() => removeComment(comment)}
                    >
                      <Icon name="trash" size={13} /> Delete comment
                    </button>
                  </div>
                  <p className="mod-text">{comment.text}</p>
                  {post ? <p className="mod-context">Post: “{snippet(post.text)}”</p> : null}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="panel empty">
            <h3>{term ? "No comments match" : "No comments yet"}</h3>
            <p>{term ? "Try another word or author." : "Comments from Social will show here for review."}</p>
          </div>
        )
      ) : null}

      {data && tab === "uploads" ? (
        <>
          <div className="mod-tools">
            <Segmented
              value={uploadFilter}
              onChange={setUploadFilter}
              options={[
                { value: "all", label: "All uploads", count: data.uploads.length },
                { value: "pending", label: "Waiting", count: pendingCount },
                { value: "live", label: "Live", count: liveCount },
              ]}
            />
            <span className="result-count">
              {num(uploads.length)} {uploads.length === 1 ? "upload" : "uploads"}
            </span>
          </div>
          {uploads.length ? (
            <div className="upload-list">
              {uploads.map((row) => {
                const busy = busyKey === `upload:${row.id}`;
                return (
                  <article className="panel upload-row mod-upload" key={row.id} data-upload-id={row.id}>
                    <div className="upload-info">
                      <h3>{row.title}</h3>
                      <p className="muted small">
                        by{" "}
                        <a className="author-link" href={href.profile(row.ownerId)}>
                          {row.author || "Collector"}
                        </a>
                        {row.createdAt ? ` · ${dateText(Date.parse(row.createdAt))}` : ""}
                      </p>
                      {row.subtitle ? <p className="muted small">{row.subtitle}</p> : null}
                      {row.description ? <p className="muted small">{row.description}</p> : null}
                    </div>
                    <Chip tone={row.approved ? "good" : "warn"}>{row.approved ? "Live" : "Waiting"}</Chip>
                    <div className="upload-actions">
                      <a className="btn small" href={href.shelf(`upload:${row.id}`)}>
                        Preview
                      </a>
                      {row.approved ? (
                        <button
                          type="button"
                          className="btn small"
                          disabled={busyKey !== null}
                          onClick={() => hide(row)}
                        >
                          <Icon name="lock" size={13} /> Hide
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn small primary"
                          disabled={busyKey !== null}
                          onClick={() => approve(row)}
                        >
                          <Icon name="check" size={13} /> Approve
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn small danger"
                        disabled={busyKey !== null}
                        onClick={() => removeUpload(row)}
                      >
                        <Icon name="trash" size={13} /> Delete
                      </button>
                      {busy ? <span className="muted small">Working…</span> : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="panel empty">
              <h3>{term ? "No uploads match" : uploadFilter === "pending" ? "No uploads wait for approval" : uploadFilter === "live" ? "No live uploads yet" : "No uploads yet"}</h3>
              <p>Sets that people share from their lists show here.</p>
            </div>
          )}
        </>
      ) : null}

      <Modal
        open={!!banTarget}
        onClose={closeBan}
        title={banTarget ? `Ban ${displayName(banTarget)}` : "Ban account"}
        subtitle="Banned accounts cannot post, comment, like, follow, publish sets or change their profile."
      >
        <div className="form">
          {banTarget?.email ? <p className="muted small">{banTarget.email}</p> : null}
          <label className="field">
            <span>Reason (optional, shown to them)</span>
            <textarea
              value={banReason}
              onChange={(event) => setBanReason(event.target.value)}
              rows={3}
              maxLength={300}
              placeholder="For example: spam or abusive posts."
            />
          </label>
          <p className="page-note">
            They can still use their collection tracker. Remove their posts and comments from the account card if
            needed.
          </p>
          {banError ? <p className="form-error">{banError}</p> : null}
          <div className="form-actions">
            <button type="button" className="btn ghost" onClick={closeBan} disabled={busyKey === "ban"}>
              Cancel
            </button>
            <button type="button" className="btn danger" onClick={() => void submitBan()} disabled={busyKey === "ban"}>
              {busyKey === "ban" ? "Banning…" : "Ban account"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
