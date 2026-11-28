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

/** One tap to add plain everyday sides (mash, rice, steamed greens, a side salad) as ordinary recipes. */
function BasicSides() {
  const qc = useQueryClient();
  const toast = useToast();
  const { data } = useQuery({ queryKey: ["starter-sides"], queryFn: () => api.get<{ all: string[]; missing: string[] }>("/api/starter-sides") });
  const [unticked, setUnticked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  if (!data) return null;
  const picked = data.missing.filter((t) => !unticked.includes(t));
  const add = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ added: { slug: string; title: string }[] }>("/api/starter-sides", { titles: picked });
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
          {data.missing.length
            ? "Simple sides to serve with a main, with estimated nutrition. They become ordinary recipes you can edit or delete."
            : `All ${data.all.length} basic sides are in your recipes.`}
        </div>
      </div>
      {data.missing.length > 0 && (
        <>
          <div className="stack tight">
            {data.missing.map((t) => (
              <label className="check" key={t}>
                <input type="checkbox" checked={!unticked.includes(t)} onChange={(e) => setUnticked((u) => (e.target.checked ? u.filter((x) => x !== t) : [...u, t]))} />
                {t}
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
