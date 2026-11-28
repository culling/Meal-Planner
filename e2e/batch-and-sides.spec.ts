import sharp from "sharp";
import { expect, isPhone, shot, test } from "./helpers";

// Several recipes photographed from one book at once, and adding the basic sides from the More page.

test.describe.configure({ mode: "serial" });

const picture = (text: string) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="100%" height="100%" fill="#f6f1e6"/><text x="60" y="140" font-size="56" font-family="Georgia">${text}</text></svg>`)).jpeg().toBuffer();

test("several recipes from one book: the book is typed once, a two-page recipe is joined, each is saved as its own photo", async ({ page, request }) => {
  const book = isPhone() ? "Phone Batch Book" : "Desk Batch Book";
  await page.goto("/import?tab=photo");
  await page.getByRole("tab", { name: "Several from one book" }).click();
  await page.getByLabel("Book title").fill(book);
  await page.getByLabel("Author").fill("A. Cook");
  await page.getByLabel("Choose photos", { exact: true }).setInputFiles([
    { name: "IMG_1001.jpg", mimeType: "image/jpeg", buffer: await picture("Soup, page 1") },
    { name: "IMG_1002.jpg", mimeType: "image/jpeg", buffer: await picture("Soup, page 2") },
    { name: "Lemon Tart.jpg", mimeType: "image/jpeg", buffer: await picture("Lemon tart") },
  ]);
  const recipes = page.getByTestId("batch-recipe");
  await expect(recipes).toHaveCount(3);
  // each picture starts as its own recipe; the second is the next page of the first
  await recipes.nth(1).getByRole("button", { name: "Join to recipe 1" }).click();
  await expect(recipes).toHaveCount(2);
  await expect(recipes.first().locator("img")).toHaveCount(2);
  await expect(recipes.nth(1).getByLabel("Name", { exact: true })).toHaveValue("Lemon Tart"); // named from the file
  await recipes.first().getByLabel("Page", { exact: true }).fill("12");
  await expect(recipes.first().getByLabel("Name", { exact: true })).toHaveAttribute("placeholder", `${book} p. 12`);
  await shot(page, "import-book-batch");

  // splitting it again works too, then join it back
  await recipes.first().getByRole("button", { name: "Separate recipe" }).click();
  await expect(recipes).toHaveCount(3);
  await recipes.nth(1).getByRole("button", { name: "Join to recipe 1" }).click();

  await page.getByRole("button", { name: "Save 2 for later" }).click();
  await expect(page).toHaveURL(/\/photos$/);
  const saved = (await (await request.get("/api/photos")).json()).photos.filter((p: any) => p.book?.title === book);
  expect(saved.map((p: any) => [p.name, p.images.length, p.book.author, p.book.page]).sort((a: any, b: any) => a[1] - b[1])).toEqual([
    ["Lemon Tart", 1, "A. Cook", null],
    [`${book} p. 12`, 2, "A. Cook", "12"],
  ]);
  await expect(page.getByText(`${book} p. 12`)).toBeVisible();
  await page.goto("/more"); // leave the page before deleting, so it isn't still loading their thumbnails
  for (const p of saved) await request.delete(`/api/photos/${p.id}`);
});

test("the basic sides are added from the More page, only the ones ticked", async ({ page, request }) => {
  test.skip(isPhone(), "one run is enough: it adds recipes to the shared test data");
  await page.goto("/more");
  const box = page.getByTestId("basic-sides");
  await expect(box.getByRole("heading", { name: "Basic sides" })).toBeVisible();
  // 100 g and 100 kcal to start with, whichever is smaller
  await expect(box.getByLabel("Most grams per serving")).toHaveValue("100");
  await expect(box.getByLabel("Most calories per serving")).toHaveValue("100");
  await expect(box.getByText("Mashed Potatoes · 95 g, 100 kcal per serving (serves 12)")).toBeVisible();
  await expect(box.getByText("Steamed Broccoli · 100 g, 40 kcal per serving (serves 5)")).toBeVisible();
  // no limits: the sides at their own size
  await box.getByLabel("Most grams per serving").fill("");
  await box.getByLabel("Most calories per serving").fill("");
  await expect(box.getByText("Mashed Potatoes · 290 g, 300 kcal per serving")).toBeVisible();
  await box.getByLabel("Most grams per serving").fill("100");
  await box.getByLabel("Most calories per serving").fill("100");
  await shot(page, "more-basic-sides");
  await box.getByLabel(/^Side Salad with Dressing/).uncheck();
  await box.getByRole("button", { name: "Add 6 sides" }).click();
  await expect(box.getByLabel(/^Side Salad with Dressing/)).toBeVisible(); // still offered, the rest are gone
  await expect(box.getByLabel(/^Steamed Broccoli/)).toHaveCount(0);
  await page.goto("/recipes/cooked-brown-rice");
  await expect(page.getByRole("heading", { level: 1, name: "Cooked Brown Rice" })).toBeVisible();
  await page.goto("/recipes/mashed-potatoes");
  await expect(page.getByTestId("serving-size")).toHaveText("A serving is about 95 g.");
  await page.getByText("Notes from the original recipe").click();
  await expect(page.getByText(/One serving is about 95 g cooked \(100 kcal\): the batch is shared into 12 smaller servings to keep each one to at most 100 g and 100 kcal/)).toBeVisible();
  for (const slug of ["mashed-potatoes", "roast-potatoes", "cooked-white-rice", "cooked-brown-rice", "steamed-green-beans", "steamed-broccoli"]) await request.delete(`/api/recipes/${slug}`);
});
