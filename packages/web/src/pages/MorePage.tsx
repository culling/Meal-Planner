import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Database, Gear, Plus, Utensils } from "../icons";
import { api, usePhotos, useStatus } from "../api";
import { Spinner, errMsg, useToast } from "../ui";

export function MorePage() {
  const { data: status } = useStatus();
  const { data: photos } = usePhotos();
  const waiting = photos?.photos.filter((p) => p.status === "waiting").length ?? 0;
  const items = [
    { to: "/photos", icon: <Camera />, title: "Saved photos", text: waiting ? `${waiting} waiting to be turned into recipes` : "Photos of recipes to read now or later" },
    { to: "/new", icon: <Utensils />, title: "Write a recipe", text: "Type one in yourself" },
    { to: "/nutrition", icon: <Database />, title: "Nutrition data", text: "Every food's calories and nutrients — view and fix them" },
    { to: "/settings", icon: <Gear />, title: "Settings", text: "People, meals, AI models, version history, backup" },
  ];
  return (
    <>
      <div className="page-head">
        <h1>More</h1>
      </div>
      <div className="stack">
        {items.map((i) => (
          <Link key={i.to} to={i.to} className="card row" style={{ color: "inherit", textDecoration: "none" }}>
            <span style={{ width: 28, color: "var(--primary)" }}>{i.icon}</span>
            <div className="grow">
              <div style={{ fontWeight: 800 }}>{i.title}</div>
              <div className="small muted">{i.text}</div>
            </div>
          </Link>
        ))}
      </div>
      <BasicSides />
      {status && (
        <p className="small muted center">
          {status.recipes} recipes · data in <code>{status.dataDir}</code>
        </p>
      )}
    </>
  );
}

interface SideSize {
  title: string;
  servings: number;
  grams: number;
  calories: number;
  shrunk: boolean;
  missing: boolean;
}

/** A whole number in range, or null for "no limit" (empty or out of range). */
const limitOf = (text: string, max: number) => (/^\d+$/.test(text.trim()) && Number(text) >= 10 && Number(text) <= max ? Number(text) : null);

/** One tap to add plain everyday sides (mash, rice, steamed greens, a side salad) as ordinary recipes, sized to stay under a weight and calorie limit per serving. */
function BasicSides() {
  const qc = useQueryClient();
  const toast = useToast();
  // both start at 100: a serving is at most 100 g or 100 kcal, whichever is smaller; empty means no limit
  const [kcalText, setKcalText] = useState("100");
  const [gramsText, setGramsText] = useState("100");
  const maxCalories = limitOf(kcalText, 3000);
  const maxGrams = limitOf(gramsText, 2000);
  const query = new URLSearchParams({ maxCalories: String(maxCalories ?? ""), maxGrams: String(maxGrams ?? "") }).toString();
  const { data } = useQuery({
    queryKey: ["starter-sides", maxCalories, maxGrams],
    queryFn: () => api.get<{ all: string[]; sides: SideSize[] }>(`/api/starter-sides?${query}`),
    placeholderData: (prev) => prev,
  });
  const [unticked, setUnticked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const missing = data.sides.filter((s) => s.missing);
  const picked = missing.filter((s) => !unticked.includes(s.title)).map((s) => s.title);
  const add = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ added: { slug: string; title: string }[] }>("/api/starter-sides", { titles: picked, maxCalories, maxGrams });
      toast(`Added ${r.added.length} side${r.added.length === 1 ? "" : "s"} — find them under Sides on the Recipes page`);
      setUnticked([]);
      await qc.invalidateQueries();
    } catch (e) {
      toast(errMsg(e), "bad");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card stack" data-testid="basic-sides">
      <div>
        <h2 style={{ margin: 0 }}>Basic sides</h2>
        <div className="small muted">
          {missing.length
            ? "Simple sides to serve with a main, with estimated nutrition and the size of a serving in grams. They become ordinary recipes you can edit or delete."
            : `All ${data.all.length} basic sides are in your recipes.`}
        </div>
      </div>
      {missing.length > 0 && (
        <>
          <div className="grid2" style={{ maxWidth: 420 }}>
            <div className="field">
              <label htmlFor="sides-max-g">Most grams per serving</label>
              <input id="sides-max-g" className="input" inputMode="numeric" placeholder="No limit" value={gramsText} onChange={(e) => setGramsText(e.target.value.replace(/[^\d]/g, ""))} />
            </div>
            <div className="field">
              <label htmlFor="sides-max">Most calories per serving</label>
              <input id="sides-max" className="input" inputMode="numeric" placeholder="No limit" value={kcalText} onChange={(e) => setKcalText(e.target.value.replace(/[^\d]/g, ""))} />
            </div>
          </div>
          <div className="small muted" style={{ marginTop: -6 }}>
            {(gramsText && !maxGrams) || (kcalText && !maxCalories)
              ? "Use 10–2000 g and 10–3000 kcal, or leave a box empty for no limit."
              : "A side over either limit is shared into more, smaller servings of the same batch, so the ingredient amounts don't change."}
          </div>
          <div className="stack tight">
            {missing.map((s) => (
              <label className="check" key={s.title}>
                <input type="checkbox" checked={!unticked.includes(s.title)} onChange={(e) => setUnticked((u) => (e.target.checked ? u.filter((x) => x !== s.title) : [...u, s.title]))} />
                <span className="grow">
                  {s.title}
                  <span className="small muted" data-testid="side-size">
                    {" "}
                    · {s.grams} g, {s.calories} kcal per serving{s.shrunk ? ` (serves ${s.servings})` : ""}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <button className="btn primary" style={{ alignSelf: "flex-start" }} disabled={busy || !picked.length} onClick={add}>
            {busy ? <Spinner /> : <Plus />} Add {picked.length} side{picked.length === 1 ? "" : "s"}
          </button>
        </>
      )}
    </div>
  );
}
