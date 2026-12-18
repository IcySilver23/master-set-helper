import { useState } from "react";
import { Icon, Modal, type IconName } from "./ui";

// Change the version to show the popup again after a new changelog entry.
const SEEN_KEY = "master-set-helper/changelog-seen";
const CHANGELOG_VERSION = "2026-12-18";

interface ChangelogItem {
  icon: IconName;
  title: string;
  text: string;
}

const ITEMS: ChangelogItem[] = [
  {
    icon: "sync",
    title: "Your collection syncs with your account",
    text: "Sign in to save your collection, wants, notes and lists to your account. Sign in on another device to load them there.",
  },
  {
    icon: "menu",
    title: "New mobile tabs",
    text: "On phones, the main tabs are Home, My Sets, Social and More. Sets, Pokémon, Trainers, Illustrators, Community and Settings are now in More.",
  },
  {
    icon: "left",
    title: "Back returns to My Sets",
    text: "When you open a set from My Sets, the Back link now takes you back to My Sets.",
  },
  {
    icon: "grid",
    title: "See the cards in profile showcases",
    text: "Click a showcase on any profile to see its cards. Use All, Have and Missing to check each card and printing.",
  },
  {
    icon: "sparkle",
    title: "Old showcases fill in automatically",
    text: "Existing profile showcases now get their card details from your lists in this browser. You do not need to save your profile again.",
  },
];

function hasSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === CHANGELOG_VERSION;
  } catch {
    return false;
  }
}

function markSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, CHANGELOG_VERSION);
  } catch {
    /* the popup still closes for this visit when storage is blocked */
  }
}

export function ChangelogPopup() {
  const [open, setOpen] = useState(() => !hasSeen());

  if (!open) return null;

  const close = () => {
    markSeen();
    setOpen(false);
  };

  return (
    <Modal open onClose={close} title="What's new" subtitle="Recent updates to Master Set Helper.">
      <div className="changelog">
        <ul className="changelog-list">
          {ITEMS.map((item) => (
            <li className="changelog-item" key={item.title}>
              <span className="changelog-icon">
                <Icon name={item.icon} size={19} />
              </span>
              <div className="changelog-copy">
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="changelog-actions">
          <button type="button" className="btn primary" onClick={close}>
            Got it
          </button>
        </div>
      </div>
    </Modal>
  );
}
