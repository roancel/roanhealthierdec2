import { type ReactNode, type Ref, useEffect, useState } from "react";
import { SHUFFLES } from "./shuffle";
import type { Settings } from "./settings";
import styles from "./reticle-playground.module.css";

export interface Shown { list: { id: string; name: string; own: boolean }[]; current: string; edited: boolean; all: boolean; landing: boolean; light: boolean; playing: boolean }
export interface Actions {
  open(id: string): void;
  save(): void;
  update(): void;
  revert(): void;
  rename(name: string): void;
  remove(): void;
  shuffle(how: (s: Settings) => Settings): void;
  all(on: boolean): void;
  landing(on: boolean): void;
  play(): void;
  copy(): Promise<boolean>;
}

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.25">{children}</svg>
);
const Shuffle = () => <Icon><path d="M1.5 4.5H4c3.6 0 4.4 7 8 7h2M1.5 11.5H4c1.4 0 2.4-1 3.2-2.3M8.9 6.6C9.7 5.4 10.6 4.5 12 4.500h2M12 2.500l2 2-2 2M12 9.500l2 2-2 2" /></Icon>;

export default function Panel({ shown, actions, dials, said, say }: { shown: Shown; actions: () => Actions; dials: Ref<HTMLDivElement>; said: string; say(text: string): void }) {
  const [open, setOpen] = useState(true);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const { list, current, edited, all, landing, playing } = shown;
  const chosen = list.find(({ id }) => id === current);
  useEffect(() => {
    setSure(false);
    setRenaming(null);
  }, [current]);
  const finish = () => {
    if (renaming !== null) actions().rename(renaming);
    setRenaming(null);
  };

  return (
    <>
      <button type="button" className={styles.pgOpen} hidden={open} aria-label="Show the panel" onClick={() => setOpen(true)}>
        <Icon><path d="M2 5h12M2 11h12" /><circle cx="10.5" cy="5" r="1.75" /><circle cx="5.5" cy="11" r="1.75" /></Icon>
      </button>
      <aside className={styles.pgPanel} hidden={!open} aria-label="Reticle playground">
        <div className={styles.pgTop}>
          <div className={styles.pgViews} role="group" aria-label="View">
            <button type="button" aria-pressed={!landing} onClick={() => actions().landing(false)}>Reticle</button>
            <button type="button" aria-pressed={landing} onClick={() => actions().landing(true)}>Landing page</button>
          </div>
          <button type="button" className={styles.pgIcon} aria-label="Hide the panel" onClick={() => setOpen(false)}><Icon><path d="M4 4l8 8M12 4l-8 8" /></Icon></button>
        </div>

        <div className={styles.pgPart}>
          {renaming !== null ? (
            <input
              autoFocus
              aria-label="Name"
              maxLength={40}
              value={renaming}
              onChange={(event) => setRenaming(event.target.value)}
              onBlur={finish}
              onKeyDown={(event) => {
                if (event.key === "Enter") finish();
                if (event.key === "Escape") setRenaming(null);
              }}
            />
          ) : (
            <label className={styles.pgSelect}>
              <select aria-label="Variation" value={current} onChange={(event) => actions().open(event.target.value)}>
                {list.map(({ id, name }) => <option key={id} value={id}>{name}{id === current && edited ? " · edited" : ""}</option>)}
              </select>
              <Icon><path d="M4.5 6.500L8 10l3.5-3.5" /></Icon>
            </label>
          )}
          <div className={styles.pgLinks}>
            <button type="button" onClick={() => actions().save()}>Save as new</button>
            {list.length > 1 && <button type="button" onClick={() => actions().all(!all)}>{all ? "Back to one" : "See all"}</button>}
            {edited && chosen?.own && <button type="button" onClick={() => actions().update()}>Update</button>}
            {edited && <button type="button" onClick={() => actions().revert()}>Undo edits</button>}
            {chosen?.own && <button type="button" onClick={() => setRenaming(chosen.name)}>Rename</button>}
            {chosen?.own && <button type="button" onBlur={() => setSure(false)} onClick={() => (sure ? actions().remove() : setSure(true))}>{sure ? "Really delete?" : "Delete"}</button>}
          </div>
        </div>

        <section>
          <h2 className={styles.pgLabel}>Shuffle</h2>
          <ul className={styles.pgShuffles} aria-label="Shuffle">
          {SHUFFLES.map(([name, how]) => (
            <li key={name}>
              <span>{name}</span>
              <button type="button" className={styles.pgIcon} aria-label={`Shuffle ${name.toLowerCase()}`} onClick={() => actions().shuffle(how)}><Shuffle /></button>
            </li>
          ))}
        </ul>
        </section>

        <div ref={dials} className={styles.pgDials} />

        <div className={styles.pgLinks}>
          <button type="button" onClick={() => actions().play()}>{playing ? "Pause" : "Play"}</button>
          <button type="button" onClick={() => actions().copy().then((done) => say(done ? "Copied" : "Could not copy"))}>Copy settings</button>
          <span role="status">{said}</span>
        </div>
      </aside>
    </>
  );
}
