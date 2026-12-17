import { useEffect, useState } from "react";
import { createCustomList, setList } from "../lib/collection";
import { CREATE_CUSTOM_SET_LABEL, NEW_CUSTOM_SET_TITLE } from "../lib/props";
import { href, navigate } from "../lib/router";
import type { Store } from "../lib/types";
import { Modal } from "./ui";

/** Ask for a name and description, then open the new custom set. */
export function NewCustomList({
  open,
  onClose,
  updateStore,
}: {
  open: boolean;
  onClose: () => void;
  updateStore: (fn: (state: Store) => Store) => void;
}) {
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setNote("");
  }, [open]);

  const create = () => {
    if (!title.trim()) return;
    const list = createCustomList(title, note);
    updateStore((state) => setList(state, list));
    onClose();
    navigate(href.list(list.id));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={NEW_CUSTOM_SET_TITLE}
      subtitle="Name it now, then pick cards from any set."
    >
      <form
        className="form"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
      >
        <label className="field">
          <span>Name</span>
          <input data-autofocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="My chase binder" />
        </label>
        <label className="field">
          <span>Description (optional)</span>
          <textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} placeholder="What goes in this set?" />
        </label>
        <div className="form-actions">
          <button type="button" className="btn ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn primary" disabled={!title.trim()}>
            {CREATE_CUSTOM_SET_LABEL}
          </button>
        </div>
      </form>
    </Modal>
  );
}
