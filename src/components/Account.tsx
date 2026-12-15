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
              <span className="provider-mark provider-github">GH</span>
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
