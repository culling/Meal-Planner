import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { aggregateShopping } from "../src/mealplan";
import { STARTER_SIDES, addStarterSides, missingStarterSides } from "../src/starter-sides";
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
});
