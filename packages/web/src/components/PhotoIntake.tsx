import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, useStatus, type PhotoState } from "../api";
import { Alert, Camera, Image as ImageIcon, X } from "../icons";
import { Spinner, errMsg, useToast } from "../ui";

const IMAGE_RE = /\.(jpe?g|png|webp|gif|bmp|tiff?|avif)$/i;
const looksLikeImage = (f: File) => f.type.startsWith("image/") || IMAGE_RE.test(f.name);

/** A title worth showing from a file name; empty for camera names like IMG_2043 or PXL_2026…. */
export function suggestName(file: string): string {
  const base = file.replace(/\.[^.]+$/, "").replace(/_+/g, " ").replace(/\s+/g, " ").trim();
  const compact = base.toLowerCase().replace(/[\s._-]+/g, "");
  if (!base || /^(img|pxl|dsc|dscn|image|photo|mvimg|screenshot|scan|pano|wp|signal)?\d{4,}[a-z]{0,6}$/.test(compact) || /^(image|photo|picture|untitled|scan|img)\d{0,3}$/.test(compact)) return "";
  return base;
}

/** True on phones/tablets, where the "take a photo" button opens the camera. */
const useTouch = () => {
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia("(pointer: coarse)").matches), []);
  return touch;
};

/** The two ways to get a picture in: camera, or files from the gallery / computer (with drag and drop). */
export function PhotoPicker({ onAdd, many = true, compact }: { onAdd: (files: File[]) => void; many?: boolean; compact?: boolean }) {
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const touch = useTouch();
  const [over, setOver] = useState(false);
  const add = (list: FileList | File[]) => {
    const files = Array.from(list).filter(looksLikeImage);
    if (files.length) onAdd(files);
  };
  return (
    <div
      className={`dropzone ${over ? "over" : ""}`}
      style={compact ? { padding: 14 } : undefined}
      onDragOver={(e) => (e.preventDefault(), setOver(true))}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => (e.preventDefault(), setOver(false), add(e.dataTransfer.files))}
    >
      {/* the camera input opens the phone's camera app straight away; the other lets you pick from the gallery or files */}
      <input ref={camera} className="hidden-input" type="file" accept="image/*" capture="environment" tabIndex={-1} aria-label="Take a photo" onChange={(e) => (e.target.files && add(e.target.files), (e.target.value = ""))} />
      <input ref={gallery} className="hidden-input" type="file" accept="image/*" multiple={many} tabIndex={-1} aria-label="Choose photos" onChange={(e) => (e.target.files && add(e.target.files), (e.target.value = ""))} />
      {!compact && <Camera style={{ width: 34, height: 34 }} />}
      {!compact && (
        <div style={{ fontWeight: 800, margin: "4px 0 10px" }}>{touch ? "Photograph the recipe, or pick a picture" : "Drop a picture of the recipe here"}</div>
      )}
      <div className="row wrap" style={{ justifyContent: "center" }}>
        {touch && (
          <button type="button" className="btn primary" onClick={() => camera.current?.click()}>
            <Camera /> Take a photo
          </button>
        )}
        <button type="button" className={`btn ${touch ? "" : "primary"}`} onClick={() => gallery.current?.click()}>
          <ImageIcon /> {touch ? "Choose from gallery" : "Choose pictures…"}
        </button>
      </div>
      {!compact && <div className="small" style={{ marginTop: 8 }}>If the recipe runs over two pages, add both. JPEG, PNG or WebP.</div>}
    </div>
  );
}

/** Add photos, give them a name, and either keep them for later or read them straight away. */
export function PhotoIntake() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: status } = useStatus();
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [book, setBook] = useState({ title: "", author: "", page: "" });
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<null | "save" | "read">(null);

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, [files]);

  // the file name becomes the title until you type your own
  useEffect(() => {
    if (!nameTouched && files[0]) setName(suggestName(files[0].name));
  }, [files, nameTouched]);

  const add = (more: File[]) => setFiles((f) => [...f, ...more].slice(0, 12));

  const submit = async (readNow: boolean) => {
    setBusy(readNow ? "read" : "save");
    try {
      const form = new FormData();
      files.forEach((f) => form.append("files", f));
      form.set("name", name.trim());
      form.set("bookTitle", book.title);
      form.set("bookAuthor", book.author);
      form.set("bookPage", book.page);
      form.set("notes", notes);
      const saved = await api.upload<PhotoState>("/api/photos", form);
      void qc.invalidateQueries({ queryKey: ["photos"] });
      if (readNow) {
        const { jobId } = await api.post<{ jobId: string }>(`/api/photos/${saved.photo.id}/read`, {});
        nav(`/photos/${saved.photo.id}?job=${jobId}`);
      } else {
        toast(`Saved “${saved.photo.name}” — read it whenever you like`);
        nav(`/photos/${saved.photo.id}`);
      }
    } catch (e) {
      toast(errMsg(e), "bad");
      setBusy(null);
    }
  };

  const vision = status?.ollama.models.filter((m) => m.vision) ?? [];
  return (
    <div className="stack">
      <div className="card stack">
        {files.length === 0 ? (
          <PhotoPicker onAdd={add} />
        ) : (
          <>
            <div className="thumbs">
              {previews.map((p, i) => (
                <div className="t" key={p}>
                  <img src={p} alt={`Page ${i + 1}`} />
                  <button className="btn icon sm" aria-label={`Remove page ${i + 1}`} onClick={() => setFiles((f) => f.filter((_, j) => j !== i))}>
                    <X />
                  </button>
                </div>
              ))}
            </div>
            <PhotoPicker onAdd={add} compact />
          </>
        )}

        {files.length > 0 && (
          <>
            <div className="field">
              <label htmlFor="photo-name">Name this recipe</label>
              <input
                id="photo-name"
                className="input"
                value={name}
                placeholder="e.g. Daal curry"
                onChange={(e) => {
                  setName(e.target.value);
                  setNameTouched(true);
                }}
              />
              <div className="hint">So you can find the photo again. It becomes the recipe's title, which you can still change.</div>
            </div>
            <details>
              <summary>Book, page and notes (optional)</summary>
              <div className="stack" style={{ marginTop: 8 }}>
                <div className="grid2">
                  <div className="field">
                    <label>Book title</label>
                    <input className="input" value={book.title} onChange={(e) => setBook({ ...book, title: e.target.value })} />
                  </div>
                  <div className="field">
                    <label>Author</label>
                    <input className="input" value={book.author} onChange={(e) => setBook({ ...book, author: e.target.value })} />
                  </div>
                </div>
                <div className="field" style={{ maxWidth: 200 }}>
                  <label>Page number</label>
                  <input className="input" inputMode="numeric" value={book.page} onChange={(e) => setBook({ ...book, page: e.target.value })} />
                </div>
                <div className="field">
                  <label>Notes</label>
                  <textarea className="input" style={{ minHeight: 70 }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything to remember about it…" />
                </div>
              </div>
            </details>
            <div className="row wrap">
              <button className="btn grow" disabled={!!busy} onClick={() => submit(false)}>
                {busy === "save" ? <Spinner /> : null} Save for later
              </button>
              <button className="btn primary grow" disabled={!!busy} onClick={() => submit(true)}>
                {busy === "read" ? <Spinner /> : null} Save and read it now
              </button>
            </div>
            <p className="small muted" style={{ margin: 0 }}>
              The photo is saved first, so nothing is lost if reading fails. You can read it later with a different model, or type the recipe in yourself with the photo beside you.
            </p>
          </>
        )}
      </div>
      {status && !status.ollama.ok && (
        <div className="notice warn">
          <Alert />
          <div>
            The local AI (Ollama) isn't running — you can still save photos now and read them later. {status.ollama.error}
          </div>
        </div>
      )}
      {status?.ollama.ok && vision.length === 0 && (
        <div className="notice warn">
          <Alert />
          <div>No vision-capable model was found in Ollama. Pull one (for example <code>qwen3-vl:8b</code>) or choose another in Settings.</div>
        </div>
      )}
    </div>
  );
}

interface BatchPage {
  key: string;
  file: File;
  /** true for the first page of a recipe; false when this picture is the next page of the recipe before it */
  starts: boolean;
}

/** The recipes in a batch: runs of pictures, each run starting at a page marked `starts`. */
function groupPages(pages: BatchPage[]): BatchPage[][] {
  const groups: BatchPage[][] = [];
  pages.forEach((p, i) => (i === 0 || p.starts ? groups.push([p]) : groups[groups.length - 1].push(p)));
  return groups;
}

let batchKey = 0;
const noMeta = { name: "", page: "" };

/**
 * Several recipes photographed from the same book: the book is typed once, each picture becomes its own saved photo
 * (or a run of pictures, for a recipe over two pages), and they can all be read one after another.
 */
export function BookBatchIntake() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: status } = useStatus();
  const [pages, setPages] = useState<BatchPage[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [book, setBook] = useState({ title: "", author: "" });
  // name and page number per recipe, keyed by the recipe's first picture
  const [meta, setMeta] = useState<Record<string, { name: string; page: string }>>({});
  const [busy, setBusy] = useState<null | { done: number; total: number }>(null);

  useEffect(() => {
    const urls = Object.fromEntries(pages.map((p) => [p.key, URL.createObjectURL(p.file)]));
    setPreviews(urls);
    return () => Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
  }, [pages]);

  const add = (files: File[]) => {
    const more = files.map((file) => ({ key: `b${++batchKey}`, file, starts: true }));
    setMeta((m) => ({ ...m, ...Object.fromEntries(more.map((p) => [p.key, { name: suggestName(p.file.name), page: "" }])) }));
    setPages((cur) => [...cur, ...more].slice(0, 60));
  };
  const setStarts = (key: string, starts: boolean) => setPages((cur) => cur.map((p) => (p.key === key ? { ...p, starts } : p)));
  const remove = (key: string) => {
    const i = pages.findIndex((p) => p.key === key);
    const next = pages.filter((p) => p.key !== key);
    // removing a recipe's first page: the next page of that recipe now starts it, keeping its name and page number
    if (i >= 0 && (i === 0 || pages[i].starts) && next[i] && !next[i].starts) {
      next[i] = { ...next[i], starts: true };
      setMeta((m) => ({ ...m, [next[i].key]: m[key] ?? noMeta }));
    }
    setPages(next);
  };

  const groups = groupPages(pages);
  const metaOf = (g: BatchPage[]) => meta[g[0].key] ?? noMeta;
  const setMetaOf = (g: BatchPage[], patch: Partial<{ name: string; page: string }>) => setMeta((m) => ({ ...m, [g[0].key]: { ...(m[g[0].key] ?? noMeta), ...patch } }));
  /** what the saved photo is called when no name is typed: the book and page, so the list of saved photos stays readable */
  const nameFor = (g: BatchPage[], i: number) => {
    const { name, page } = metaOf(g);
    if (name.trim()) return name.trim();
    const where = book.title.trim() || "Recipe";
    return page.trim() ? `${where} p. ${page.trim()}` : `${where} ${i + 1}`;
  };

  const submit = async (readNow: boolean) => {
    setBusy({ done: 0, total: groups.length });
    const ids: string[] = [];
    try {
      for (const [i, g] of groups.entries()) {
        const form = new FormData();
        g.forEach((p) => form.append("files", p.file));
        form.set("name", nameFor(g, i));
        form.set("bookTitle", book.title);
        form.set("bookAuthor", book.author);
        form.set("bookPage", metaOf(g).page);
        const saved = await api.upload<PhotoState>("/api/photos", form);
        ids.push(saved.photo.id);
        setBusy({ done: i + 1, total: groups.length });
      }
      void qc.invalidateQueries({ queryKey: ["photos"] });
      if (readNow) {
        const { jobId } = await api.post<{ jobId: string }>("/api/photos/read-many", { ids });
        nav(`/photos?job=${jobId}`);
      } else {
        toast(`Saved ${ids.length} recipe photo${ids.length === 1 ? "" : "s"} — read them whenever you like`);
        nav("/photos");
      }
    } catch (e) {
      // the ones already saved are kept: take them out of the batch so trying again doesn't save them twice
      if (ids.length) {
        const savedKeys = new Set(groups.slice(0, ids.length).flat().map((p) => p.key));
        setPages((cur) => cur.filter((p) => !savedKeys.has(p.key)));
        void qc.invalidateQueries({ queryKey: ["photos"] });
        toast(`Saved ${ids.length}, then: ${errMsg(e)}`, "bad");
      } else toast(errMsg(e), "bad");
      setBusy(null);
    }
  };

  const vision = status?.ollama.models.filter((m) => m.vision) ?? [];
  const n = groups.length;
  return (
    <div className="stack">
      <div className="card stack">
        <div className="grid2">
          <div className="field">
            <label htmlFor="batch-book">Book title</label>
            <input id="batch-book" className="input" value={book.title} onChange={(e) => setBook({ ...book, title: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="batch-author">Author</label>
            <input id="batch-author" className="input" value={book.author} onChange={(e) => setBook({ ...book, author: e.target.value })} />
          </div>
        </div>
        <div className="hint" style={{ marginTop: -4 }}>
          Typed once for every recipe below. Each picture becomes its own recipe; if a recipe runs over two pages, join the second picture to the one before it.
        </div>
        <PhotoPicker onAdd={add} compact={pages.length > 0} />
      </div>

      {groups.map((g, i) => (
        <div className="card stack" key={g[0].key} data-testid="batch-recipe">
          <div className="row between">
            <b>Recipe {i + 1}</b>
            {i > 0 && (
              <button type="button" className="btn sm ghost" onClick={() => setStarts(g[0].key, false)} title="These pictures are more pages of the recipe above">
                Join to recipe {i}
              </button>
            )}
          </div>
          <div className="thumbs">
            {g.map((p, j) => (
              <div key={p.key}>
                <div className="t">
                  {previews[p.key] && <img src={previews[p.key]} alt={`Recipe ${i + 1}, page ${j + 1}`} />}
                  <button className="btn icon sm" aria-label={`Remove recipe ${i + 1} page ${j + 1}`} onClick={() => remove(p.key)}>
                    <X />
                  </button>
                </div>
                {j > 0 && (
                  <button type="button" className="btn sm" style={{ position: "static", marginTop: 4, width: "100%" }} onClick={() => setStarts(p.key, true)}>
                    Separate recipe
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="grid2">
            <div className="field">
              <label htmlFor={`bn-${g[0].key}`}>Name</label>
              <input id={`bn-${g[0].key}`} className="input" value={metaOf(g).name} placeholder={nameFor(g, i)} onChange={(e) => setMetaOf(g, { name: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor={`bp-${g[0].key}`}>Page</label>
              <input id={`bp-${g[0].key}`} className="input" inputMode="numeric" value={metaOf(g).page} onChange={(e) => setMetaOf(g, { page: e.target.value })} />
            </div>
          </div>
        </div>
      ))}

      {n > 0 && (
        <div className="card stack">
          {busy && (
            <div className="row">
              <Spinner /> Saving {Math.min(busy.done + 1, busy.total)} of {busy.total}…
            </div>
          )}
          <div className="row wrap">
            <button className="btn grow" disabled={!!busy} onClick={() => submit(false)}>
              Save {n} for later
            </button>
            <button className="btn primary grow" disabled={!!busy || status?.ollama.ok === false} onClick={() => submit(true)}>
              Save and read all
            </button>
          </div>
          <p className="small muted" style={{ margin: 0 }}>
            They're read one after another in the background, a minute or two each with a local model. Each one then waits under Saved photos for you to check before it becomes a recipe.
          </p>
        </div>
      )}
      {status && !status.ollama.ok && (
        <div className="notice warn">
          <Alert />
          <div>The local AI (Ollama) isn't running — you can still save the photos now and read them later. {status.ollama.error}</div>
        </div>
      )}
      {status?.ollama.ok && vision.length === 0 && (
        <div className="notice warn">
          <Alert />
          <div>No vision-capable model was found in Ollama. Pull one (for example <code>qwen3-vl:8b</code>) or choose another in Settings.</div>
        </div>
      )}
    </div>
  );
}
