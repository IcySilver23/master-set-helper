import { useEffect, useMemo, useRef, useState } from "react";
import { BanNotice } from "../components/BanNotice";
import { Chip, Icon, Segmented } from "../components/ui";
import { initials } from "../lib/format";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";
import {
  addComment,
  createPost,
  deleteComment,
  deletePost,
  loadComments,
  loadFollowState,
  loadPosts,
  loadProfiles,
  toggleFollow,
  togglePostLike,
  type Comment,
  type Post,
  type Profile,
} from "../lib/social";

function timeAgo(ms: number): string {
  if (!ms) return "";
  const diff = Date.now() - ms;
  if (diff < 60000) return "just now";
  const minutes = Math.floor(diff / 60000);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function message(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

function Avatar({ src, name }: { src: string; name: string }) {
  return (
    <span className="post-avatar">
      {src ? <img src={src} alt="" /> : <span>{initials(name) || "?"}</span>}
    </span>
  );
}

export function Social({ account, openAccount }: ViewProps) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [comments, setComments] = useState<Record<string, Comment[]>>({});
  const [commentDraft, setCommentDraft] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);
  const [following, setFollowing] = useState<string[]>([]);
  const [feed, setFeed] = useState<"all" | "following">("all");
  const [tick, setTick] = useState(0);
  const postingRef = useRef(false);
  const commentBusyRef = useRef(false);
  const pendingRef = useRef<Set<string>>(new Set());

  const once = async (key: string, work: () => Promise<void>) => {
    if (pendingRef.current.has(key)) return;
    pendingRef.current.add(key);
    try {
      await work();
    } finally {
      pendingRef.current.delete(key);
    }
  };

  const reload = () => setTick((value) => value + 1);
  const me = account.user;
  const myProfile = me ? profiles[me.id] : undefined;
  const myName = myProfile?.displayName || me?.name || "Collector";
  const myAvatar = myProfile?.avatar || "";
  const banned = !!account.ban;

  useEffect(() => {
    if (!account.ready) return;
    let alive = true;
    setLoading(true);
    void (async () => {
      try {
        const [foundPosts, foundProfiles] = await Promise.all([loadPosts(), loadProfiles()]);
        if (alive) {
          setPosts(foundPosts);
          setProfiles(foundProfiles);
        }
      } catch (cause) {
        if (alive) setError(message(cause));
      }
      if (me) {
        try {
          const state = await loadFollowState(me.id);
          if (alive) setFollowing(state.following);
        } catch {
          /* follow state is optional */
        }
      } else if (alive) {
        setFollowing([]);
      }
      if (alive) setLoading(false);
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, me?.id, account.ready]);

  const nameOf = (authorId: string, fallback: string) => profiles[authorId]?.displayName || fallback || "Collector";
  const avatarOf = (authorId: string, fallback: string) => profiles[authorId]?.avatar || fallback;

  const others = useMemo(
    () =>
      Object.values(profiles)
        .filter((entry) => entry.uid !== me?.id)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 12),
    [profiles, me?.id],
  );

  const followingPosts = useMemo(
    () => posts.filter((item) => following.includes(item.authorId)),
    [posts, following],
  );
  const shownPosts = feed === "following" ? followingPosts : posts;
  const shownOthers = useMemo(
    () => (feed === "following" ? others.filter((entry) => following.includes(entry.uid)) : others),
    [others, following, feed],
  );

  const submitPost = async () => {
    if (!me || !draft.trim() || banned || postingRef.current) return;
    postingRef.current = true;
    setPosting(true);
    setError(null);
    try {
      await createPost(me.id, myName, myAvatar, draft.trim().slice(0, 1000));
      setDraft("");
      reload();
    } catch (cause) {
      setError(message(cause));
    } finally {
      postingRef.current = false;
      setPosting(false);
    }
  };

  const removePost = async (item: Post) => {
    if (!window.confirm("Delete this post? Its comments go too.")) return;
    await once(`delete-post:${item.id}`, async () => {
      setError(null);
      try {
        await deletePost(item.id);
        if (openId === item.id) setOpenId(null);
        reload();
      } catch (cause) {
        setError(message(cause));
      }
    });
  };

  const like = async (item: Post) => {
    if (!me) {
      openAccount();
      return;
    }
    if (banned) return;
    await once(`like:${item.id}`, async () => {
      const liked = item.likedBy.includes(me.id);
      setError(null);
      try {
        await togglePostLike(item, me.id);
        setPosts((prev) =>
          prev.map((entry) =>
            entry.id === item.id
              ? { ...entry, likedBy: liked ? entry.likedBy.filter((id) => id !== me.id) : [...entry.likedBy, me.id] }
              : entry,
          ),
        );
      } catch (cause) {
        setError(message(cause));
      }
    });
  };

  const toggleComments = async (item: Post) => {
    if (openId === item.id) {
      setOpenId(null);
      return;
    }
    setOpenId(item.id);
    setCommentDraft("");
    if (!comments[item.id]) {
      try {
        const list = await loadComments(item.id);
        setComments((prev) => ({ ...prev, [item.id]: list }));
      } catch (cause) {
        setError(message(cause));
      }
    }
  };

  const sendComment = async (postId: string) => {
    if (!me || !commentDraft.trim() || banned || commentBusyRef.current) return;
    commentBusyRef.current = true;
    setCommentBusy(true);
    setError(null);
    try {
      await addComment(postId, me.id, myName, myAvatar, commentDraft.trim().slice(0, 600));
      setCommentDraft("");
      const list = await loadComments(postId);
      setComments((prev) => ({ ...prev, [postId]: list }));
    } catch (cause) {
      setError(message(cause));
    } finally {
      commentBusyRef.current = false;
      setCommentBusy(false);
    }
  };

  const removeComment = async (postId: string, commentId: string) => {
    await once(`delete-comment:${commentId}`, async () => {
      setError(null);
      try {
        await deleteComment(postId, commentId);
        const list = await loadComments(postId);
        setComments((prev) => ({ ...prev, [postId]: list }));
      } catch (cause) {
        setError(message(cause));
      }
    });
  };

  const follow = async (uid: string) => {
    if (!me) {
      openAccount();
      return;
    }
    if (banned) return;
    await once(`follow:${uid}`, async () => {
      setError(null);
      try {
        const now = await toggleFollow(me.id, uid);
        setFollowing((prev) => (now ? [...new Set([...prev, uid])] : prev.filter((id) => id !== uid)));
      } catch (cause) {
        setError(message(cause));
      }
    });
  };

  if (!account.ready) {
    return (
      <div className="page">
        <header className="page-head">
          <span className="eyebrow">Social</span>
          <h1>Talk cards with other collectors</h1>
          <p>Accounts are not set up on this site yet.</p>
        </header>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Social</span>
        <h1>Talk cards with other collectors</h1>
        <p>Share pulls and goals, comment on posts, and follow other collectors.</p>
        <div className="head-actions">
          {me ? (
            <a className="btn" href={href.profile()}>
              <Icon name="users" size={15} /> Your profile
            </a>
          ) : (
            <button type="button" className="btn primary" onClick={openAccount}>
              <Icon name="users" size={15} /> Sign in to join
            </button>
          )}
        </div>
      </header>

      {account.ban ? <BanNotice ban={account.ban} /> : null}
      {error ? <p className="form-error">{error}</p> : null}

      {me ? (
        banned ? null : (
        <section className="panel composer">
          <Avatar src={myAvatar} name={myName} />
          <div className="composer-body">
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              maxLength={1000}
              dir="auto"
              placeholder={`What are you chasing today, ${myName.split(" ")[0]}?`}
            />
            <div className="composer-foot">
              <span className="muted small">{draft.length} / 1000</span>
              <button type="button" className="btn primary" disabled={posting || !draft.trim()} onClick={() => void submitPost()}>
                {posting ? "Posting…" : "Post"}
              </button>
            </div>
          </div>
        </section>
        )
      ) : (
        <section className="panel empty join-panel">
          <h3>Join the conversation</h3>
          <p>Sign in to post, comment, like and follow other collectors.</p>
          <button type="button" className="btn primary" onClick={openAccount}>
            Sign in
          </button>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Posts</h2>
            <p>
              {loading && !posts.length
                ? "Loading posts…"
                : feed === "following"
                  ? !me
                    ? "Sign in to see posts from people you follow."
                    : following.length
                      ? `${followingPosts.length} post${followingPosts.length === 1 ? "" : "s"} from people you follow.`
                      : "You are not following anyone yet."
                  : posts.length
                    ? `${posts.length} recent posts`
                    : "Nothing here yet."}
            </p>
          </div>
          <Segmented
            value={feed}
            onChange={setFeed}
            options={[
              { value: "all", label: "All", count: posts.length },
              { value: "following", label: "Following", count: followingPosts.length },
            ]}
          />
        </div>
        {shownPosts.length ? (
          <div className="post-list">
            {shownPosts.map((item) => {
              const name = nameOf(item.authorId, item.authorName);
              const avatar = avatarOf(item.authorId, item.authorAvatar);
              const liked = !!me && item.likedBy.includes(me.id);
              const mine = !!me && (item.authorId === me.id || account.moderator);
              const list = comments[item.id] ?? [];
              return (
                <article className="panel post" key={item.id}>
                  <div className="post-head">
                    <a href={href.profile(item.authorId)} aria-label={`${name} profile`}>
                      <Avatar src={avatar} name={name} />
                    </a>
                    <div className="post-who">
                      <a href={href.profile(item.authorId)}>
                        <strong dir="auto">{name}</strong>
                      </a>
                      <span className="muted small">{timeAgo(item.createdAt)}</span>
                    </div>
                    {mine ? (
                      <button type="button" className="btn small ghost" onClick={() => void removePost(item)} aria-label="Delete post">
                        <Icon name="trash" size={13} />
                      </button>
                    ) : null}
                  </div>
                  <p className="post-text" dir="auto">{item.text}</p>
                  <div className="post-actions">
                    <button
                      type="button"
                      className={`btn small${liked ? " active" : ""}`}
                      onClick={() => void like(item)}
                      disabled={banned}
                      title={banned ? "Banned accounts cannot like posts" : undefined}
                      aria-label="Like this post"
                    >
                      <Icon name="star-fill" size={13} /> {item.likedBy.length}
                    </button>
                    <button type="button" className="btn small" onClick={() => void toggleComments(item)}>
                      <Icon name="message" size={13} /> {openId === item.id ? "Hide comments" : "Comments"}
                    </button>
                  </div>
                  {openId === item.id ? (
                    <div className="comments">
                      {list.length ? (
                        list.map((entry) => {
                          const cName = nameOf(entry.authorId, entry.authorName);
                          const cAvatar = avatarOf(entry.authorId, entry.authorAvatar);
                          const own = !!me && (entry.authorId === me.id || account.moderator);
                          return (
                            <div className="comment" key={entry.id}>
                              <a href={href.profile(entry.authorId)} aria-label={`${cName} profile`}>
                                <Avatar src={cAvatar} name={cName} />
                              </a>
                              <div className="comment-body">
                                <div className="comment-head">
                                  <a href={href.profile(entry.authorId)}>
                                    <strong dir="auto">{cName}</strong>
                                  </a>
                                  <span className="muted small">{timeAgo(entry.createdAt)}</span>
                                  {own ? (
                                    <button
                                      type="button"
                                      className="comment-x"
                                      onClick={() => void removeComment(item.id, entry.id)}
                                      aria-label="Delete comment"
                                    >
                                      <Icon name="x" size={12} />
                                    </button>
                                  ) : null}
                                </div>
                                <p dir="auto">{entry.text}</p>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="muted small">No comments yet.</p>
                      )}
                      {me ? (
                        banned ? (
                          <p className="page-note">Banned accounts cannot comment.</p>
                        ) : (
                        <div className="comment-form">
                          <input
                            value={openId === item.id ? commentDraft : ""}
                            onChange={(event) => setCommentDraft(event.target.value)}
                            placeholder="Write a comment…"
                            maxLength={600}
                            dir="auto"
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                void sendComment(item.id);
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="btn small primary"
                            disabled={commentBusy || !commentDraft.trim()}
                            onClick={() => void sendComment(item.id)}
                          >
                            Send
                          </button>
                        </div>
                        )
                      ) : (
                        <button type="button" className="link" onClick={openAccount}>
                          Sign in to comment
                        </button>
                      )}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : (
          <p className="page-note">
            {loading
              ? "Loading posts…"
              : feed === "following"
                ? !me
                  ? "Sign in to follow collectors and see their posts here."
                  : following.length
                    ? "No posts from people you follow yet."
                    : "Follow collectors below to see their posts here."
                : "No posts yet. Be the first to say hello."}
          </p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <div>
            <h2>Collectors</h2>
            <p>
              {feed === "following"
                ? !me
                  ? "Sign in to see the collectors you follow."
                  : "Collectors you follow."
                : "People on Master Set Helper. Follow them to connect."}
            </p>
          </div>
        </div>
        {shownOthers.length ? (
          <div className="people-grid">
            {shownOthers.map((entry) => {
              const isFollowing = following.includes(entry.uid);
              return (
                <article className="panel person" key={entry.uid}>
                  <div className="person-head">
                    <Avatar src={entry.avatar} name={entry.displayName} />
                    <div>
                      <strong dir="auto">{entry.displayName || "Collector"}</strong>
                      <p className="muted small" dir="auto">{entry.bio || "No bio yet."}</p>
                    </div>
                  </div>
                  <div className="person-actions">
                    <a className="btn small" href={href.profile(entry.uid)}>
                      View profile
                    </a>
                    {me && me.id !== entry.uid ? (
                      <button
                        type="button"
                        className={`btn small${isFollowing ? "" : " primary"}`}
                        onClick={() => void follow(entry.uid)}
                        disabled={banned}
                        title={banned ? "Banned accounts cannot follow collectors" : undefined}
                      >
                        {isFollowing ? <Chip tone="good">Following</Chip> : "Follow"}
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="page-note">
            {feed === "following"
              ? !me
                ? "Sign in to follow collectors."
                : following.length
                  ? "The people you follow have not set up a profile yet."
                  : "You are not following anyone yet. Switch to All to find collectors."
              : "No other profiles yet. Set up your profile and share your link with friends."}
          </p>
        )}
      </section>
    </div>
  );
}
