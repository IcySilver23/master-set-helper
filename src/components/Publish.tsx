import { useRef, useState } from "react";
import type { AccountState } from "../lib/account";
import { BanNotice } from "./BanNotice";
import { publishUpload } from "../lib/backend";
import { isReservedAuthor, shelfPayload } from "../lib/community";
import type { MasterList } from "../lib/types";
import { Modal } from "./ui";

const MAX_PAYLOAD = 60000;

export function PublishModal({
  list,
  account,
  onPublished,
  onClose,
}: {
  list: MasterList;
  account: AccountState;
  onPublished: () => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(list.title);
  const [subtitle, setSubtitle] = useState(list.subtitle ?? "");
  const [description, setDescription] = useState(list.description ?? "");
  const [author, setAuthor] = useState(account.user?.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const payload = shelfPayload(list);
  const tooBig = payload.length > MAX_PAYLOAD;
  const shownAuthor = author.trim() || account.user?.name || "";
  const reservedAuthor = isReservedAuthor(shownAuthor);

  const submit = async () => {
    if (!account.user || busyRef.current) return;
    if (account.ban) {
      setError("Banned accounts cannot publish sets.");
      return;
    }
    if (reservedAuthor) {
      setError("That name is for site lists. Pick another name.");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await publishUpload(account.user, {
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        author: shownAuthor,
        accent: list.config.accent,
        payload,
      });
      onPublished();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Publish to Community"
      subtitle="The site owner checks each upload before other people see it."
    >
      <div className="form">
        {account.ban ? <BanNotice ban={account.ban} /> : null}
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} dir="auto" />
        </label>
        <label className="field">
          <span>Short line (optional)</span>
          <input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} maxLength={200} dir="auto" />
        </label>
        <label className="field">
          <span>Note (optional)</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={2000}
            dir="auto"
            placeholder="What is this set about?"
          />
        </label>
        <label className="field">
          <span>Name to show</span>
          <input value={author} onChange={(event) => setAuthor(event.target.value)} maxLength={60} dir="auto" />
        </label>
        {reservedAuthor ? <p className="form-error">That name is for site lists. Pick another name.</p> : null}
        {tooBig ? <p className="form-error">This set is too large to upload. A set can hold about 5,000 cards.</p> : null}
        {error ? <p className="form-error">{error}</p> : null}
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => void submit()}
            disabled={busy || !title.trim() || !shownAuthor || tooBig || reservedAuthor || !account.user || !!account.ban}
          >
            {busy ? "Sending…" : "Send for approval"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
