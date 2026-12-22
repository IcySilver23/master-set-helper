import { useState } from "react";
import type { AccountState } from "../lib/account";
import { href, navigate } from "../lib/router";
import type { SyncState } from "../lib/sync";
import { Icon, Modal } from "./ui";

export function AccountModal({
  open,
  account,
  sync,
  onClose,
}: {
  open: boolean;
  account: AccountState;
  sync?: SyncState;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  const submit = async () => {
    if (account.busy) return;
    const ok =
      mode === "signup"
        ? await account.signUp(email, password, name)
        : await account.signIn(email, password);
    if (ok) {
      setPassword("");
      if (mode === "signup") navigate(href.thanks);
      onClose();
    }
  };

  const joinWith = async (provider: "google" | "github") => {
    const result = await account.signInWith(provider);
    if (!result) return;
    if (result === "created") navigate(href.thanks);
    onClose();
  };

  const title = account.user ? "Your account" : mode === "signup" ? "Create an account" : "Sign in";
  const subtitle = account.user
    ? "Your collection syncs with this account."
    : "Sign in to sync your collection across devices and publish sets.";

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle}>
      {account.user ? (
        <div className="form">
          <div className="account-who">
            <strong dir="auto">{account.user.name}</strong>
            <span dir="auto">{account.user.email}</span>
            {account.moderator ? <span className="account-role">Moderator: approvals, accounts and bans</span> : null}
          </div>
          {account.ban ? (
            <div className="account-ban">
              <strong>
                <Icon name="lock" size={14} /> Account banned
              </strong>
              <p>
                {account.ban.reason ? `Reason: ${account.ban.reason}` : "No reason was given."} You can still use your
                collection tracker, but you cannot post, comment, publish sets or edit your profile.
              </p>
            </div>
          ) : null}
          {sync ? (
            sync.status === "error" ? (
              <p className="form-error">{sync.message ?? "Sync did not work. Try again."}</p>
            ) : (
              <p className="muted small">
                {sync.status === "syncing"
                  ? "Syncing your collection…"
                  : sync.status === "synced"
                    ? "Your collection syncs with this account. Sign in on each device to see the same data."
                    : "Sign in again to sync your collection."}
              </p>
            )
          ) : null}
          <div className="form-actions">
            {account.moderator ? (
              <a className="btn primary" href={href.moderation} onClick={onClose}>
                <Icon name="shield" size={15} /> Open moderation
              </a>
            ) : null}
            <a className="btn" href={href.profile()} onClick={onClose}>
              View my profile
            </a>
            <button type="button" className="btn ghost" onClick={onClose}>
              Close
            </button>
            <button type="button" className="btn danger" onClick={() => void account.signOut()} disabled={account.busy}>
              Sign out
            </button>
          </div>
        </div>
      ) : (
        <>
          {account.error ? <p className="form-error">{account.error}</p> : null}
          <div className="auth-options">
            <button
              type="button"
              className="btn auth-provider"
              onClick={() => void joinWith("google")}
              disabled={account.busy}
            >
              <span className="provider-mark">
                <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              </span>
              Continue with Google
            </button>
            <button
              type="button"
              className="btn auth-provider"
              onClick={() => void joinWith("github")}
              disabled={account.busy}
            >
              <span className="provider-mark provider-github">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                </svg>
              </span>
              Continue with GitHub
            </button>
          </div>
          <div className="auth-sep">or use email</div>
          <form
            className="form"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
          {mode === "signup" ? (
            <label className="field">
              <span>Name shown on your sets</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name or handle"
                maxLength={60}
                dir="auto"
                autoComplete="nickname"
              />
            </label>
          ) : null}
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          <label className="field">
            <span>Password (8 characters or more)</span>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          </label>
          <div className="form-actions">
            <button
              type="button"
              className="btn ghost"
              onClick={() => {
                account.clearError();
                setMode(mode === "signup" ? "signin" : "signup");
              }}
            >
              {mode === "signup" ? "I already have an account" : "Create an account"}
            </button>
            <button
              type="submit"
              className="btn primary"
              disabled={
                account.busy ||
                !email.trim() ||
                password.length < 8 ||
                (mode === "signup" && !password.trim())
              }
            >
              {account.busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
            </button>
          </div>
          </form>
        </>
      )}
    </Modal>
  );
}
