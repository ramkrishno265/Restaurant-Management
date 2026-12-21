const prisma = require("../../config/db");
const { handle, fail, assertOwned } = require("../../utils/helpers");

const include = {
  items: { include: { ingredient: true, subRecipe: true } },
  menuItems: { select: { id: true } },
};

// sub-recipe ঘুরে আবার নিজের কাছে ফিরছে কিনা
async function usesRecipe(startId, targetId, seen = new Set()) {
  if (startId === targetId) return true;
  if (seen.has(startId)) return false;
  seen.add(startId);
  const rows = await prisma.recipeItem.findMany({ where: { recipeId: startId, subRecipeId: { not: null } } });
  for (const row of rows) if (await usesRecipe(row.subRecipeId, targetId, seen)) return true;
  return false;
}

async function cleanBody(body, restaurantId, recipeId) {
  const { name, yieldQty = 1, items } = body;
  if (!name?.trim() || !(Number(yieldQty) > 0) || !Array.isArray(items) || !items.length)
    throw fail(400, "নাম, yield আর অন্তত একটা row দাও");

  const rows = items.map((i) => ({
    ingredientId: i.ingredientId ? Number(i.ingredientId) : null,
    subRecipeId: i.subRecipeId ? Number(i.subRecipeId) : null,
    quantity: Number(i.quantity),
    isRemovable: Boolean(i.isRemovable && i.ingredientId),
  }));
  const keys = new Set();
  for (const r of rows) {
    if (!r.ingredientId === !r.subRecipeId) throw fail(400, "প্রতি row-তে ingredient বা sub-recipe যেকোনো একটা দাও");
    if (!(r.quantity > 0)) throw fail(400, "পরিমাণ ০-এর বেশি হতে হবে");
    const key = r.ingredientId ? `i${r.ingredientId}` : `r${r.subRecipeId}`;
    if (keys.has(key)) throw fail(400, "একই জিনিস দুবার দিয়েছো");
    keys.add(key);
  }

  const subIds = rows.filter((r) => r.subRecipeId).map((r) => r.subRecipeId);
  await assertOwned(prisma.ingredient, rows.filter((r) => r.ingredientId).map((r) => r.ingredientId), restaurantId);
  await assertOwned(prisma.recipe, subIds, restaurantId);
  if (recipeId) {
    for (const subId of subIds)
      if (await usesRecipe(subId, recipeId)) throw fail(400, "Recipe নিজেকে ব্যবহার করতে পারবে না");
  }
  return { name: name.trim(), yieldQty: Number(yieldQty), rows };
}

const listRecipes = handle(async (req, res, restaurantId) => {
  res.json(await prisma.recipe.findMany({ where: { restaurantId }, include, orderBy: { name: "asc" } }));
});

const createRecipe = handle(async (req, res, restaurantId) => {
  const { name, yieldQty, rows } = await cleanBody(req.body, restaurantId);
  const recipe = await prisma.recipe.create({
    data: { restaurantId, name, yieldQty, items: { create: rows } },
    include,
  });
  res.status(201).json(recipe);
});

const updateRecipe = handle(async (req, res, restaurantId) => {
  const id = Number(req.params.id);
  await assertOwned(prisma.recipe, [id], restaurantId);
  const { name, yieldQty, rows } = await cleanBody(req.body, restaurantId, id);
  const recipe = await prisma.recipe.update({
    where: { id },
    data: { name, yieldQty, items: { deleteMany: {}, create: rows } },
    include,
  });
  res.json(recipe);
});

const deleteRecipe = handle(async (req, res, restaurantId) => {
  const id = Number(req.params.id);
  await assertOwned(prisma.recipe, [id], restaurantId);
  await prisma.recipe.delete({ where: { id } });
  res.json({ message: "Deleted" });
});

module.exports = { listRecipes, createRecipe, updateRecipe, deleteRecipe };