import { useEffect, useState } from "react";
import { href } from "../lib/router";

const NOTICE_KEY = "master-set-helper/cookie-notice";

export function CookieBanner() {
  const [open, setOpen] = useState(() => {
    try {
      return window.localStorage.getItem(NOTICE_KEY) !== "ok";
    } catch {
      return true;
    }
  });

  // Other fixed bottom elements step aside while the notice is open.
  useEffect(() => {
    document.body.classList.toggle("consent-open", open);
    return () => document.body.classList.remove("consent-open");
  }, [open]);

  if (!open) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(NOTICE_KEY, "ok");
    } catch {
      // The notice can show again if storage is blocked.
    }
    setOpen(false);
  };

  return (
    <aside className="cookie-banner" aria-label="Cookies and storage">
      <div className="cookie-text">
        <strong>Cookies and privacy</strong>
        <p>
          This site uses no tracking cookies. Your collection stays in this browser. We count page views without cookies.{" "}
          <a href={href.privacy}>Privacy policy</a>
        </p>
      </div>
      <button type="button" className="btn small primary" onClick={dismiss}>
        Okay
      </button>
    </aside>
  );
}
