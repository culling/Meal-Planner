import type { NewRecipeInput, DataStore } from "./store";
import type { Nutrients } from "./schemas";

/**
 * Plain everyday sides to put next to a main. They are ordinary recipes once added (edit or delete them freely).
 * Nutrition is a per-serving estimate from typical food values, marked "estimated" so it isn't taken as exact.
 */
interface StarterSide {
  title: string;
  servings: number;
  /** cooked weight of one serving, in grams, at the recipe's own number of servings */
  grams: number;
  /** a handy measure to go with the grams, e.g. "about 1 cup" */
  measure?: string;
  prep: number;
  cook: number;
  tags: string[];
  diet: string[];
  ingredients: string[];
  method: string[];
  notes?: string;
  nutrition: Nutrients;
  leftovers: { fridgeDays: number; freezerDays: number | null; freezable: boolean; reheatNotes: string | null };
}

const n = (calories: number, proteinG: number, carbsG: number, fatG: number, saturatedFatG: number, fibreG: number, sugarG: number, sodiumMg: number): Nutrients => ({
  calories,
  proteinG,
  carbsG,
  fatG,
  saturatedFatG,
  fibreG,
  sugarG,
  sodiumMg,
});

export const STARTER_SIDES: StarterSide[] = [
  {
    title: "Mashed Potatoes",
    servings: 4,
    grams: 290,
    measure: "about 1¼ cups",
    prep: 10,
    cook: 20,
    tags: ["basic side", "potato"],
    diet: ["vegetarian", "gluten-free"],
    ingredients: ["1 kg floury potatoes (e.g. Agria), peeled", "50 g butter", "125 ml milk, warmed", "1 tsp salt", "pepper, to taste"],
    method: [
      "Cut the potatoes into even chunks and put them in a pot of cold, salted water.",
      "Bring to the boil and simmer for 15–20 minutes, until a knife slides in easily.",
      "Drain well and let them steam dry in the pot for a minute.",
      "Mash with the butter, then beat in the warm milk a little at a time until smooth. Season with salt and pepper.",
    ],
    nutrition: n(300, 5.5, 45, 11.5, 7, 4.5, 3, 450),
    leftovers: { fridgeDays: 3, freezerDays: 30, freezable: true, reheatNotes: "Reheat covered in the microwave or in a pan with a splash of milk, stirring." },
  },
  {
    title: "Roast Potatoes",
    servings: 4,
    grams: 175,
    measure: "6–8 chunks",
    prep: 10,
    cook: 50,
    tags: ["basic side", "potato"],
    diet: ["vegan", "vegetarian", "gluten-free"],
    ingredients: ["1 kg floury potatoes, peeled", "3 tbsp olive oil", "1 tsp salt", "2 sprigs rosemary, optional"],
    method: [
      "Heat the oven to 220 °C (200 °C fan). Put the oil in a roasting dish and heat it in the oven.",
      "Cut the potatoes into large chunks and boil in salted water for 8–10 minutes, until the edges are soft.",
      "Drain, then shake in the colander to rough up the edges.",
      "Tip into the hot oil, turn to coat, and sprinkle with salt (and rosemary).",
      "Roast for 40–50 minutes, turning once, until golden and crisp.",
    ],
    nutrition: n(290, 5, 43, 10.5, 1.5, 4.5, 1.5, 450),
    leftovers: { fridgeDays: 3, freezerDays: 30, freezable: true, reheatNotes: "Reheat in a hot oven (200 °C) for 10–15 minutes to crisp up again." },
  },
  {
    title: "Cooked White Rice",
    servings: 4,
    grams: 190,
    measure: "about 1¼ cups cooked",
    prep: 2,
    cook: 20,
    tags: ["basic side", "rice"],
    diet: ["vegan", "vegetarian", "gluten-free"],
    ingredients: ["300 g long-grain or jasmine rice", "450 ml water", "½ tsp salt, optional"],
    method: [
      "Rinse the rice in a sieve until the water runs mostly clear.",
      "Put the rice, water and salt in a pot with a tight lid and bring to the boil.",
      "Turn the heat right down, cover and cook for 12 minutes without lifting the lid.",
      "Take off the heat and leave covered for 10 minutes, then fluff with a fork.",
    ],
    notes: "Cool leftover rice quickly (spread it out) and get it into the fridge within an hour.",
    nutrition: n(270, 5, 59, 0.5, 0.2, 1, 0, 0),
    leftovers: { fridgeDays: 2, freezerDays: 30, freezable: true, reheatNotes: "Reheat until piping hot all the way through, with a splash of water, covered." },
  },
  {
    title: "Cooked Brown Rice",
    servings: 4,
    grams: 200,
    measure: "about 1¼ cups cooked",
    prep: 2,
    cook: 45,
    tags: ["basic side", "rice"],
    diet: ["vegan", "vegetarian", "gluten-free"],
    ingredients: ["300 g brown rice", "750 ml water", "½ tsp salt, optional"],
    method: [
      "Rinse the rice in a sieve.",
      "Put the rice, water and salt in a pot with a tight lid and bring to the boil.",
      "Turn the heat down low, cover and simmer for 35–40 minutes, until the water is absorbed.",
      "Take off the heat and leave covered for 10 minutes, then fluff with a fork.",
    ],
    notes: "Cool leftover rice quickly (spread it out) and get it into the fridge within an hour.",
    nutrition: n(280, 6, 57, 2.2, 0.4, 2.6, 0.7, 0),
    leftovers: { fridgeDays: 2, freezerDays: 30, freezable: true, reheatNotes: "Reheat until piping hot all the way through, with a splash of water, covered." },
  },
  {
    title: "Steamed Green Beans",
    servings: 4,
    grams: 105,
    measure: "a good handful",
    prep: 5,
    cook: 6,
    tags: ["basic side", "vegetables", "quick"],
    diet: ["vegetarian", "gluten-free"],
    ingredients: ["400 g green beans, ends trimmed", "1 tbsp butter or olive oil", "salt, to taste"],
    method: [
      "Bring a little water to the boil in a pot with a steamer basket.",
      "Steam the beans, covered, for 4–6 minutes, until bright green and just tender.",
      "Toss with the butter or oil and a pinch of salt.",
    ],
    nutrition: n(55, 2, 7, 3, 2, 3, 3, 100),
    leftovers: { fridgeDays: 3, freezerDays: null, freezable: false, reheatNotes: "Best eaten fresh; reheat briefly in the microwave or toss cold into a salad." },
  },
  {
    title: "Steamed Broccoli",
    servings: 4,
    grams: 125,
    measure: "about 1½ cups of florets",
    prep: 5,
    cook: 5,
    tags: ["basic side", "vegetables", "quick"],
    diet: ["vegetarian", "gluten-free"],
    ingredients: ["1 head broccoli (about 500 g), cut into florets", "1 tsp butter, optional", "½ lemon, for squeezing", "salt, to taste"],
    method: [
      "Bring a little water to the boil in a pot with a steamer basket.",
      "Steam the florets, covered, for 4–5 minutes, until bright green and just tender.",
      "Toss with the butter, a squeeze of lemon and a pinch of salt.",
    ],
    nutrition: n(50, 3.5, 5, 1.5, 0.8, 3.3, 2, 100),
    leftovers: { fridgeDays: 3, freezerDays: null, freezable: false, reheatNotes: "Reheat briefly in the microwave so it doesn't go soft." },
  },
  {
    title: "Side Salad with Dressing",
    servings: 4,
    grams: 190,
    measure: "a small bowl",
    prep: 10,
    cook: 0,
    tags: ["basic side", "salad", "vegetables", "quick"],
    diet: ["vegetarian", "gluten-free"],
    ingredients: [
      "120 g mixed salad leaves",
      "1 telegraph cucumber, sliced",
      "200 g cherry tomatoes, halved",
      "¼ red onion, thinly sliced",
      "3 tbsp extra virgin olive oil",
      "1 tbsp red wine vinegar or lemon juice",
      "1 tsp Dijon mustard",
      "½ tsp honey",
      "salt and pepper, to taste",
    ],
    method: [
      "Shake the oil, vinegar, mustard, honey, salt and pepper together in a jar until thick.",
      "Put the leaves, cucumber, tomatoes and onion in a bowl.",
      "Dress just before serving and toss.",
    ],
    notes: "Keep the dressing separate if you're making it ahead: undressed salad keeps a day or two and the dressing keeps a week in the fridge.",
    nutrition: n(130, 1.5, 6, 11, 1.6, 1.8, 4, 120),
    leftovers: { fridgeDays: 1, freezerDays: null, freezable: false, reheatNotes: null },
  },
];

/** Sizes are rounded to the nearest 5 g; nutrients to whole numbers (one decimal under 10). */
const round5 = (g: number) => Math.max(5, Math.round(g / 5) * 5);
const roundN = (v: number | null) => (v == null ? null : v >= 10 ? Math.round(v) : Math.round(v * 10) / 10);

export interface SizedSide {
  title: string;
  servings: number;
  grams: number;
  calories: number;
  /** true when the servings were made smaller to stay under the limits */
  shrunk: boolean;
}

/** Most a serving may weigh or provide; either can be left out. The default is 100 g and 100 kcal, whichever is smaller. */
export interface SideLimits {
  maxCalories?: number | null;
  maxGrams?: number | null;
}
export const DEFAULT_SIDE_LIMITS = { maxCalories: 100, maxGrams: 100 } as const;

/**
 * Fit a side under the limits per serving: the batch stays the same (so the amounts stay round) and is shared into
 * enough servings that each one is under both limits. Without limits, or when it already fits, it's left as it is.
 */
export function sizeSide(s: StarterSide, limits: SideLimits = {}): SizedSide & { factor: number } {
  const kcal = s.nutrition.calories ?? 0;
  const needed = (per: number, max?: number | null) => (max && per > max ? Math.ceil((per * s.servings) / max) : s.servings);
  const servings = Math.max(needed(kcal, limits.maxCalories), needed(s.grams, limits.maxGrams));
  const factor = s.servings / servings;
  // rounded to 5 g, but never shown over the limit because of the rounding
  const grams = Math.min(round5(s.grams * factor), limits.maxGrams && servings !== s.servings ? limits.maxGrams : Infinity);
  return { title: s.title, servings, grams, calories: Math.round(kcal * factor), shrunk: servings !== s.servings, factor };
}

function describeLimits(l: SideLimits): string {
  const parts = [l.maxGrams ? `${l.maxGrams} g` : null, l.maxCalories ? `${l.maxCalories} kcal` : null].filter(Boolean);
  return parts.join(" and ");
}

function toInput(s: StarterSide, limits: SideLimits): NewRecipeInput {
  const size = sizeSide(s, limits);
  const perServing = Object.fromEntries(Object.entries(s.nutrition).map(([k, v]) => [k, roundN(v == null ? null : v * size.factor)])) as Nutrients;
  perServing.calories = size.calories;
  const sizeNote = size.shrunk
    ? `One serving is about ${size.grams} g cooked (${size.calories} kcal): the batch is shared into ${size.servings} smaller servings to keep each one to at most ${describeLimits(limits)}.`
    : `One serving is about ${size.grams} g cooked (${s.measure ? `${s.measure}, ` : ""}${size.calories} kcal).`;
  return {
    title: s.title,
    servings: size.servings,
    servingDescription: size.shrunk ? `about ${size.grams} g` : `about ${size.grams} g${s.measure ? ` (${s.measure})` : ""}`,
    times: { prepMinutes: s.prep, cookMinutes: s.cook, totalMinutes: s.prep + s.cook },
    tags: s.tags,
    course: ["side"],
    role: ["side"],
    diet: s.diet,
    source: { type: "manual", url: null, site: null, author: null, book: null, importedAt: null },
    nutrition: { perServing, source: "estimated", confidence: "medium", calculatedAt: null, breakdown: [] },
    leftovers: { ...s.leftovers, source: "manual" },
    ingredientsMd: s.ingredients.map((i) => `- ${i}`).join("\n"),
    methodMd: s.method.map((m, i) => `${i + 1}. ${m}`).join("\n"),
    sourceNotes: [sizeNote, s.notes].filter(Boolean).join("\n\n"),
  };
}

const key = (title: string) => title.trim().toLowerCase();

/** Which basic sides aren't in the collection yet (matched by title, so a renamed or deleted one can be added again). */
export function missingStarterSides(store: DataStore): string[] {
  const have = new Set(store.listRecipes().map((r) => key(r.meta.title)));
  return STARTER_SIDES.filter((s) => !have.has(key(s.title))).map((s) => s.title);
}

/** Add the basic sides that are missing (all of them, or just the titles given). Returns the new recipes' slugs. */
export async function addStarterSides(store: DataStore, titles?: string[], limits: SideLimits = {}): Promise<{ added: { slug: string; title: string }[]; skipped: string[] }> {
  const missing = new Set(missingStarterSides(store).map(key));
  const wanted = titles ? new Set(titles.map(key)) : null;
  const added: { slug: string; title: string }[] = [];
  const skipped: string[] = [];
  for (const s of STARTER_SIDES) {
    if (wanted && !wanted.has(key(s.title))) continue;
    if (!missing.has(key(s.title))) {
      skipped.push(s.title);
      continue;
    }
    const r = await store.createRecipe(toInput(s, limits));
    added.push({ slug: r.slug, title: r.meta.title });
  }
  return { added, skipped };
}
