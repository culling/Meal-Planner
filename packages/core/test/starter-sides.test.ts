import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aggregateShopping } from "../src/mealplan";
import { STARTER_SIDES, addStarterSides, missingStarterSides, sizeSide } from "../src/starter-sides";
import { tempStore } from "./helpers";

let ctx: Awaited<ReturnType<typeof tempStore>>;
beforeEach(async () => {
  ctx = await tempStore();
});
afterEach(async () => {
  await ctx.cleanup();
});

describe("basic sides", () => {
  it("adds every basic side as a side recipe with parsed ingredients and estimated nutrition", async () => {
    const { added, skipped } = await addStarterSides(ctx.store);
    expect(added.map((a) => a.title)).toEqual(STARTER_SIDES.map((s) => s.title));
    expect(skipped).toEqual([]);
    for (const { slug } of added) {
      const r = ctx.store.requireRecipe(slug);
      expect(r.meta.role).toEqual(["side"]);
      expect(r.meta.nutrition.source).toBe("estimated");
      expect(r.meta.nutrition.perServing.calories).toBeGreaterThan(0);
      expect(r.ingredients.length).toBeGreaterThan(1);
      expect(r.ingredients.every((i) => i.name)).toBe(true);
      expect(r.meta.servingDescription).toMatch(/^about \d+ g/);
      expect(r.sourceNotes).toMatch(/One serving is about \d+ g cooked/);
    }
    const rice = ctx.store.requireRecipe("cooked-white-rice");
    expect(aggregateShopping([{ recipe: rice, title: "Rice", scale: 1 }]).map((i) => i.text)).toEqual(["300 g long-grain or jasmine rice"]); // no tap water, no optional salt
    const mash = ctx.store.requireRecipe("mashed-potatoes");
    expect(mash.ingredients[0]).toMatchObject({ quantity: 1, unit: "kg" });
  });

  it("only adds the ones that are missing, or just the ones asked for", async () => {
    await ctx.store.createRecipe({ title: "mashed potatoes" });
    expect(missingStarterSides(ctx.store)).not.toContain("Mashed Potatoes");
    const first = await addStarterSides(ctx.store, ["Steamed Broccoli", "Mashed Potatoes"]);
    expect(first.added.map((a) => a.title)).toEqual(["Steamed Broccoli"]);
    expect(first.skipped).toEqual(["Mashed Potatoes"]);
    const rest = await addStarterSides(ctx.store);
    expect(rest.added).toHaveLength(STARTER_SIDES.length - 2);
    expect(missingStarterSides(ctx.store)).toEqual([]);
  });

  it("keeps every serving under a calorie limit by sharing the same batch into more, smaller servings", async () => {
    const mash = STARTER_SIDES.find((s) => s.title === "Mashed Potatoes")!;
    expect(sizeSide(mash)).toMatchObject({ servings: 4, grams: 290, calories: 300, shrunk: false });
    expect(sizeSide(mash, 400)).toMatchObject({ servings: 4, shrunk: false }); // already fits: never made bigger
    expect(sizeSide(mash, 200)).toMatchObject({ servings: 6, grams: 195, calories: 200, shrunk: true });

    const { added } = await addStarterSides(ctx.store, ["Mashed Potatoes", "Steamed Broccoli"], { maxCalories: 200 });
    const r = ctx.store.requireRecipe(added[0].slug);
    expect(r.meta.servings).toBe(6);
    expect(r.meta.nutrition.perServing).toMatchObject({ calories: 200, proteinG: 3.7, fatG: 7.7 });
    expect(r.meta.servingDescription).toBe("about 195 g");
    expect(r.sourceNotes).toContain("shared into 6 smaller servings to stay under 200 kcal");
    expect(r.ingredients[0]).toMatchObject({ quantity: 1, unit: "kg" }); // the amounts stay as they were
    expect(ctx.store.requireRecipe("steamed-broccoli").meta.servings).toBe(4); // 50 kcal already fits
  });
});
