import { useState } from "react";
import type { AccountState } from "../lib/account";
import { publishUpload } from "../lib/backend";
import { shelfPayload } from "../lib/community";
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
  const payload = shelfPayload(list);
  const tooBig = payload.length > MAX_PAYLOAD;

  const submit = async () => {
    if (!account.user) return;
    setBusy(true);
    setError(null);
    try {
      await publishUpload(account.user, {
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        author: author.trim() || account.user.name,
        accent: list.config.accent,
        payload,
      });
      onPublished();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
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
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} />
        </label>
        <label className="field">
          <span>Short line (optional)</span>
          <input value={subtitle} onChange={(event) => setSubtitle(event.target.value)} maxLength={200} />
        </label>
        <label className="field">
          <span>Note (optional)</span>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="What is this list about?"
          />
        </label>
        <label className="field">
          <span>Name to show</span>
          <input value={author} onChange={(event) => setAuthor(event.target.value)} maxLength={60} />
        </label>
        {tooBig ? <p className="form-error">This list is too large to upload. A list can hold about 5,000 cards.</p> : null}
        {error ? <p className="form-error">{error}</p> : null}
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => void submit()}
            disabled={busy || !title.trim() || !author.trim() || tooBig || !account.user}
          >
            {busy ? "Sending…" : "Send for approval"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
