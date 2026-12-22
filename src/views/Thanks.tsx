import { Icon } from "../components/ui";
import type { ViewProps } from "../lib/props";
import { href } from "../lib/router";

export function Thanks({ account, openAccount }: ViewProps) {
  const signedIn = !!account.user;
  const first = account.user?.name.trim().split(/\s+/)[0] || "";
  return (
    <div className="page thanks-page">
      <section className="panel thanks-card">
        <div className="thanks-mark" aria-hidden="true">
          <Icon name="check" size={28} />
        </div>
        <span className="eyebrow">{signedIn ? "Account ready" : "Welcome"}</span>
        <h1 dir="auto">
          {signedIn ? (first ? `Thank you, ${first}!` : "Thank you for joining!") : "Thank you for stopping by!"}
        </h1>
        <p>
          {signedIn
            ? "Your account is ready. Your collection now syncs on every device where you sign in with the same account."
            : "Your collection stays in this browser. Sign in to sync it across devices and share your binder with other collectors."}
        </p>
        <div className="thanks-steps">
          <span>
            <strong>1</strong> Open a set, a Pokémon, a Trainer or an illustrator.
          </span>
          <span>
            <strong>2</strong> Tick the printings you own.
          </span>
          <span>
            <strong>3</strong> Sign in on your phone to see the same progress.
          </span>
        </div>
        <div className="hero-actions thanks-actions">
          <a className="btn primary" href={href.sets}>
            Browse sets <Icon name="right" size={16} />
          </a>
          {signedIn ? (
            <a className="btn" href={href.profile()}>
              Open my profile
            </a>
          ) : (
            <button type="button" className="btn" onClick={openAccount}>
              Sign in to sync
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
