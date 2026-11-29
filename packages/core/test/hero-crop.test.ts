import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { afterEach, describe, expect, it } from "vitest";
import { tempStore } from "./helpers";

// The main photo can be a crop of any of the recipe's photos. The photo it was cut from is kept, so the crop can be redone.

let ctx: Awaited<ReturnType<typeof tempStore>>;
afterEach(async () => ctx?.cleanup());

// 400×200: left half red, right half blue
const page = () =>
  sharp({ create: { width: 400, height: 200, channels: 3, background: "#ff0000" } })
    .composite([{ input: { create: { width: 200, height: 200, channels: 3, background: "#0000ff" } }, left: 200, top: 0 }])
    .jpeg()
    .toBuffer();

describe("cropping the main photo", () => {
  it("cuts the main photo from a page, keeps the page, and can be redone or undone", async () => {
    ctx = await tempStore();
    const r = await ctx.store.createRecipe({ title: "Soup", ingredientsMd: "- 1 onion", methodMd: "1. Boil" });
    const { file } = await ctx.store.addImage(r.slug, { data: await page(), originalName: "p.jpg", kind: "source-page" });

    let after = await ctx.store.cropHero(r.slug, file, { x: 0.5, y: 0, w: 0.5, h: 1 });
    const cropped = after.meta.images.hero!;
    expect(cropped).toMatch(/^images\/hero-crop-[a-z0-9]+\.jpg$/);
    expect(after.meta.images.heroCrop).toEqual({ source: file, x: 0.5, y: 0, w: 0.5, h: 1 });
    const out = ctx.store.imagePath(r.slug, cropped);
    const meta = await sharp(out).metadata();
    expect([meta.width, meta.height]).toEqual([200, 200]);
    const { dominant } = await sharp(out).stats();
    expect(dominant.b).toBeGreaterThan(200); // the blue half
    expect(dominant.r).toBeLessThan(60);
    await fs.stat(ctx.store.imagePath(r.slug, file)); // the page is untouched
    expect(after.meta.images.gallery.map((g) => g.file)).toEqual([file]);

    // recrop the left half: a new file (so browsers don't show the old one), and the old copy is gone
    await new Promise((r) => setTimeout(r, 5));
    after = await ctx.store.cropHero(r.slug, file, { x: 0, y: 0, w: 0.5, h: 1 });
    expect(after.meta.images.hero).not.toBe(cropped);
    expect((await sharp(await fs.readFile(ctx.store.imagePath(r.slug, after.meta.images.hero!))).stats()).dominant.r).toBeGreaterThan(200);
    await expect(fs.stat(out)).rejects.toThrow();

    // the whole photo again: no crop, and no cropped copy left behind
    after = await ctx.store.cropHero(r.slug, file, null);
    expect(after.meta.images.hero).toBe(file);
    expect(after.meta.images.heroCrop).toBeNull();
    expect(await fs.readdir(path.dirname(out))).toEqual([path.basename(file)]);
  });

  it("crops an uploaded main photo without losing it, and forgets the crop when the source is deleted", async () => {
    ctx = await tempStore();
    const r = await ctx.store.createRecipe({ title: "Pie", ingredientsMd: "- 1 apple", methodMd: "1. Bake" });
    await ctx.store.addImage(r.slug, { data: await page(), originalName: "pie.jpg", kind: "hero" });
    const first = await ctx.store.cropHero(r.slug, "images/hero.jpg", { x: 0, y: 0, w: 0.5, h: 1 });
    // the crop can be redone from the original upload even though the main photo is now the cropped copy
    const again = await ctx.store.cropHero(r.slug, "images/hero.jpg", { x: 0.25, y: 0, w: 0.5, h: 1 });
    expect(again.meta.images.heroCrop?.source).toBe("images/hero.jpg");
    await expect(ctx.store.cropHero(r.slug, first.meta.images.hero!, { x: 0, y: 0, w: 1, h: 1 })).rejects.toThrow(/photo to crop from/);
    await expect(ctx.store.cropHero(r.slug, "images/nope.jpg", null)).rejects.toThrow(/isn't one of this recipe's photos/);
    // a new upload replaces the crop
    const fresh = await ctx.store.addImage(r.slug, { data: await page(), originalName: "pie2.jpg", kind: "hero" });
    expect(fresh.recipe.meta.images.heroCrop).toBeNull();
  });

  it("gives recipes already read from photos their first page as the main photo, once", async () => {
    ctx = await tempStore();
    const r = await ctx.store.createRecipe({ title: "Daal", ingredientsMd: "- 1 onion", methodMd: "1. Simmer" });
    const { file } = await ctx.store.addImage(r.slug, { data: await page(), originalName: "p.jpg", kind: "source-page" });
    await fs.rm(path.join(ctx.store.cacheDir, "done-default-heroes"), { force: true });
    await (ctx.store as any).defaultHeroesOnce();
    expect(ctx.store.getRecipe(r.slug)!.meta.images.hero).toBe(file);
    // not again: a recipe whose main photo is cleared later stays that way
    await ctx.store.setHero(r.slug, null);
    await (ctx.store as any).defaultHeroesOnce();
    expect(ctx.store.getRecipe(r.slug)!.meta.images.hero).toBeNull();
  });
});
