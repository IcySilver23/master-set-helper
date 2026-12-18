import { useRef, useState } from "react";
import { Chip, Icon } from "../components/ui";
import { ACCENTS } from "../lib/catalog";
import { backupSize, createStore, exportStore, importStore, updateSettings } from "../lib/collection";
import { num } from "../lib/format";
import type { ViewProps } from "../lib/props";

export function Settings({ catalog, store, updateStore, account, openChangelog }: ViewProps & { openChangelog: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const wants = Object.values(store.wants).reduce((sum, variants) => sum + variants.length, 0);
  const printings = Object.values(store.collection).reduce((sum, variants) => sum + Object.keys(variants).length, 0);

  const onFile = async (file: File) => {
    try {
      const next = importStore(await file.text());
      updateStore(() => next);
      setMessage("Backup loaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That file could not be read.");
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <span className="eyebrow">Settings</span>
        <h1>Make it yours</h1>
        <p>The look of the tracker, plus your backup and reset tools.</p>
      </header>

      <section className="panel settings-block">
        <div className="settings-head">
          <h2>Look</h2>
          <p>Accent colours change buttons, rings and the binder glow.</p>
        </div>
        <div className="setting-row">
          <span className="setting-label">Accent</span>
          <div className="swatches">
            {Object.entries(ACCENTS).map(([key, colors]) => (
              <button
                key={key}
                type="button"
                className={`swatch${store.settings.accent === key ? " active" : ""}`}
                style={{ background: `linear-gradient(135deg, ${colors.a}, ${colors.b})` }}
                onClick={() => updateStore((state) => updateSettings(state, { accent: key }))}
                title={colors.label}
                aria-label={colors.label}
              />
            ))}
          </div>
        </div>
        <div className="setting-row">
          <span className="setting-label">Binder size</span>
          <div className="seg">
            {(["s", "m", "l"] as const).map((size) => (
              <button
                key={size}
                type="button"
                className={`seg-item${store.settings.cardSize === size ? " active" : ""}`}
                onClick={() => updateStore((state) => updateSettings(state, { cardSize: size }))}
              >
                {size === "s" ? "Small" : size === "m" ? "Medium" : "Large"}
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <span className="setting-label">Hide card images</span>
          <button
            type="button"
            className={`switch${store.settings.hideImages ? " on" : ""}`}
            onClick={() => updateStore((state) => updateSettings(state, { hideImages: !state.settings.hideImages }))}
            aria-label="Hide card images"
          />
        </div>
        <div className="setting-row">
          <span className="setting-label">Compact rows</span>
          <button
            type="button"
            className={`switch${store.settings.compact ? " on" : ""}`}
            onClick={() => updateStore((state) => updateSettings(state, { compact: !state.settings.compact }))}
            aria-label="Compact rows"
          />
        </div>
      </section>

      <section className="panel settings-block">
        <div className="settings-head">
          <h2>Your data</h2>
          <p>
            {account.user
              ? `${num(printings)} ${printings === 1 ? "printing" : "printings"} and ${num(wants)} wants. They save in this browser and in your account, so your other devices load them when you sign in.`
              : `${num(printings)} ${printings === 1 ? "printing" : "printings"} and ${num(wants)} wants, saved in this browser. Sign in to sync them across devices, or export a copy before you clear site data.`}
          </p>
        </div>
        <div className="setting-row">
          <span className="setting-label">Backup</span>
          <div className="setting-actions">
            <button type="button" className="btn" onClick={() => exportStore(store)}>
              <Icon name="download" size={15} /> Export JSON
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Icon name="upload" size={15} /> Import JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onFile(file);
                event.target.value = "";
              }}
            />
            <span className="setting-note">{(backupSize(store) / 1024).toFixed(1)} KB</span>
          </div>
        </div>
        <div className="setting-row">
          <span className="setting-label">Want list</span>
          <button
            type="button"
            className="btn"
            disabled={!wants}
            onClick={() => {
              if (!confirm("Clear every card from the want list?")) return;
              updateStore((state) => ({ ...state, wants: {} }));
            }}
          >
            Clear want list ({num(wants)})
          </button>
        </div>
        <div className="setting-row">
          <span className="setting-label">Collection</span>
          <div className="setting-actions">
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                if (!confirm("Clear the whole collection, notes and want list? Your master sets stay.")) return;
                updateStore((state) => ({ ...state, collection: {}, wants: {}, notes: {}, overrides: {} }));
                setMessage("Collection cleared.");
              }}
            >
              Clear collection
            </button>
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                if (!confirm("Reset everything, including your master sets?")) return;
                updateStore(() => createStore(catalog));
                setMessage("Everything reset.");
              }}
            >
              Reset all
            </button>
          </div>
        </div>
        {message ? <p className="setting-message">{message}</p> : null}
      </section>

      <section className="panel settings-block">
        <div className="settings-head">
          <h2>Catalog</h2>
          <p>
            {num(catalog.sets.length)} sets, {num(catalog.cards.length)} cards and {num(catalog.species.length)}{" "}
            Pokémon from the open Pokémon TCG card data. Updated {catalog.generated}.
          </p>
        </div>
        <div className="setting-row">
          <span className="setting-label">Printings per card</span>
          <p className="setting-copy">
            Only cards that have a reverse holo printing get a reverse holo slot. Base, Gym and Neo sets also get a 1st
            Edition slot. Add or hide printings per card in the card sheet.
          </p>
        </div>
        <div className="setting-row">
          <span className="setting-label">Prices</span>
          <p className="setting-copy">
            Card prices are market prices in US dollars, saved on the day of the last price update. They are a guide, not
            an offer. Older sets update more slowly, and a few printings or sets have no price yet.
          </p>
        </div>
        <div className="setting-row">
          <span className="setting-label">Images</span>
          <p className="setting-copy">
            Card images load from images.pokemontcg.io. The tracker works without them: the frame shows the number and
            name.
          </p>
        </div>
        <div className="setting-row">
          <span className="setting-label">Storage</span>
          <p className="setting-copy">
            Your collection stays in this browser first. When you sign in, a copy saves to your account so your other
            devices can load it. <Chip>Local first</Chip>
          </p>
        </div>
      </section>

      <section className="panel settings-block">
        <div className="settings-head">
          <h2>Updates</h2>
          <p>See the latest features and changes in Master Set Helper.</p>
        </div>
        <div className="setting-row">
          <span className="setting-label">Changelog</span>
          <button type="button" className="btn" onClick={openChangelog}>
            <Icon name="sparkle" size={15} /> What's new
          </button>
        </div>
      </section>
    </div>
  );
}
