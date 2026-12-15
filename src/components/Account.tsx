import { useState } from "react";
import type { AccountState } from "../lib/account";
import { Modal } from "./ui";

export function AccountModal({
  open,
  account,
  onClose,
}: {
  open: boolean;
  account: AccountState;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  const submit = async () => {
    const ok =
      mode === "signup"
        ? await account.signUp(email, password, name)
        : await account.signIn(email, password);
    if (ok) {
      setPassword("");
      onClose();
    }
  };

  const title = account.user ? "Your account" : mode === "signup" ? "Create an account" : "Sign in";
  const subtitle = account.user
    ? "Your uploads are tied to this account."
    : "Sign in so you can publish lists to Community.";

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={subtitle}>
      {account.user ? (
        <div className="form">
          <div className="account-who">
            <strong>{account.user.name}</strong>
            <span>{account.user.email}</span>
            {account.moderator ? <span className="account-role">Can approve Community uploads</span> : null}
          </div>
          <div className="form-actions">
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
          <div className="auth-options">
            <button
              type="button"
              className="btn auth-provider"
              onClick={() => void account.signInWith("google")}
              disabled={account.busy}
            >
              <span className="provider-mark provider-google">G</span>
              Continue with Google
            </button>
            <button
              type="button"
              className="btn auth-provider"
              onClick={() => void account.signInWith("github")}
              disabled={account.busy}
            >
              <span className="provider-mark provider-github">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                  <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.95 0-1.09.39-1.99 1.03-2.69-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.03a9.56 9.56 0 0 1 5 0c1.91-1.3 2.75-1.03 2.75-1.03.55 1.38.2 2.4.1 2.65.64.7 1.03 1.6 1.03 2.69 0 3.85-2.34 4.7-4.57 4.95.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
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
              <span>Name shown on your lists</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name or handle"
                maxLength={60}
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
              autoComplete="email"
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
          {account.error ? <p className="form-error">{account.error}</p> : null}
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
              disabled={account.busy || !email.trim() || password.length < 8}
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
