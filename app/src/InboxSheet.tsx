import { useEffect, useRef, useState, type FormEvent } from "react";
import type { InboxApi } from "./api/console";
import {
  newIdempotencyKey, USE_FOR_OPTIONS, validateDraft,
  type ReferenceItem, type SharedItem,
} from "./inbox";

const kindLabels: Record<ReferenceItem["kind"], string> = {
  link: "Link", image: "Photo", video: "Video", idea: "Idea", social_page: "Page", post: "Post",
};
const statusLabels: Record<ReferenceItem["status"], string> = {
  new: "Waiting", processed: "Learned", failed: "Couldn't read", archived: "Archived",
};

/** Floating "+" plus the capture sheet. Shown on every Console tab. */
export function InboxButton({ api, shared, onSharedUsed }: {
  api: InboxApi;
  shared?: SharedItem | null;
  onSharedUsed?: () => void;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (shared) setOpen(true); }, [shared]);
  return (
    <>
      <button type="button" className="fab" aria-label="Add to inbox" onClick={() => setOpen(true)}>+</button>
      {open && (
        <InboxSheet
          api={api}
          shared={shared ?? null}
          onClose={() => { setOpen(false); onSharedUsed?.(); }}
        />
      )}
    </>
  );
}

export function InboxSheet({ api, shared, onClose }: {
  api: InboxApi;
  shared: SharedItem | null;
  onClose: () => void;
}) {
  const [url, setUrl] = useState(shared?.url ?? "");
  const [note, setNote] = useState(shared?.note ?? "");
  const [file, setFile] = useState<File | null>(shared?.file ?? null);
  const [useFor, setUseFor] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(shared?.problem ?? null);
  const [saved, setSaved] = useState(false);
  const [items, setItems] = useState<ReferenceItem[]>([]);
  // One key per draft: a double tap or a retry reuses it, so the item saves once.
  const key = useRef(newIdempotencyKey());
  const saving = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void api.listReferences().then((list) => { if (active) setItems(list); }, () => {});
    return () => { active = false; };
  }, [api]);

  function changed() {
    setSaved(false);
    setError(null);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const draft = { url, note, file, useFor };
    const problem = validateDraft(draft);
    if (problem) { setError(problem); return; }
    if (saving.current) return;
    saving.current = true;
    try {
      await api.saveReference({ ...draft, idempotencyKey: key.current });
      setItems(await api.listReferences());
      setSaved(true);
      setUrl(""); setNote(""); setFile(null); setUseFor([]);
      if (fileInput.current) fileInput.current.value = "";
      key.current = newIdempotencyKey();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Couldn't save. Try again.");
    } finally {
      saving.current = false;
    }
  }

  return (
    <div className="sheet-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="sheet card" role="dialog" aria-modal="true" aria-labelledby="inbox-title">
        <div className="page-title">
          <h2 id="inbox-title">Add to inbox</h2>
          <button type="button" className="secondary" onClick={onClose}>Close</button>
        </div>
        <form onSubmit={(event) => void save(event)}>
          <label>
            Link
            <input
              name="url" type="url" inputMode="url" placeholder="https://"
              value={url} onChange={(event) => { setUrl(event.target.value); changed(); }}
            />
          </label>
          <label>
            Photo or video (up to 20 MB)
            <input
              ref={fileInput} name="media" type="file" accept="image/*,video/*"
              onChange={(event) => { setFile(event.target.files?.[0] ?? null); changed(); }}
            />
          </label>
          {file && <p className="muted" data-testid="chosen-file">{file.name}</p>}
          <label>
            Note or idea
            <textarea name="note" rows={3} maxLength={2000} value={note} onChange={(event) => { setNote(event.target.value); changed(); }} />
          </label>
          <fieldset className="chips">
            <legend>Use it for</legend>
            {USE_FOR_OPTIONS.map((option) => (
              <label key={option} className="chip">
                <input
                  type="checkbox" checked={useFor.includes(option)}
                  onChange={(event) => {
                    setUseFor((current) => event.target.checked ? [...current, option] : current.filter((item) => item !== option));
                    changed();
                  }}
                />
                {option}
              </label>
            ))}
          </fieldset>
          {error && <p className="err" role="alert">{error}</p>}
          {saved && <p role="status">Saved. The swarm will learn from it.</p>}
          <button type="submit">Save</button>
        </form>
        <h3>Saved references</h3>
        {items.length === 0 ? <p className="muted">Nothing saved yet.</p> : (
          <ul className="reference-list">
            {items.map((item) => (
              <li key={item.id}>
                <span className="kind">{kindLabels[item.kind]}</span>
                <span className="label">{item.label}</span>
                <span className="status">{statusLabels[item.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
