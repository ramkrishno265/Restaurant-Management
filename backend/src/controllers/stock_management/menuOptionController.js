const prisma = require("../../config/db");
const { handle, fail, assertOwned } = require("../../utils/helpers");

const toId = (v) => (v ? Number(v) : null);

// size না থাকলে menu item-এ সরাসরি recipe
const setMenuRecipe = handle(async (req, res, restaurantId) => {
  const id = Number(req.params.menuItemId);
  const recipeId = toId(req.body.recipeId);
  await assertOwned(prisma.menuItem, [id], restaurantId);
  if (recipeId) await assertOwned(prisma.recipe, [recipeId], restaurantId);
  res.json(await prisma.menuItem.update({ where: { id }, data: { recipeId } }));
});

const createVariant = handle(async (req, res, restaurantId) => {
  const menuItemId = Number(req.params.menuItemId);
  const { name, price } = req.body;
  const recipeId = toId(req.body.recipeId);
  if (!name?.trim() || !(Number(price) > 0)) throw fail(400, "নাম আর দাম দাও");
  await assertOwned(prisma.menuItem, [menuItemId], restaurantId);
  if (recipeId) await assertOwned(prisma.recipe, [recipeId], restaurantId);
  res.status(201).json(await prisma.menuVariant.create({ data: { menuItemId, name: name.trim(), price, recipeId } }));
});

const createAddOn = handle(async (req, res, restaurantId) => {
  const { name, price, menuItemIds = [] } = req.body;
  const recipeId = toId(req.body.recipeId);
  if (!name?.trim() || !(Number(price) >= 0)) throw fail(400, "নাম আর দাম দাও");
  const ids = menuItemIds.map(Number);
  await assertOwned(prisma.menuItem, ids, restaurantId);
  if (recipeId) await assertOwned(prisma.recipe, [recipeId], restaurantId);

  const addOn = await prisma.addOn.create({
    data: { restaurantId, name: name.trim(), price, recipeId, menuItems: { connect: ids.map((id) => ({ id })) } },
  });
  res.status(201).json(addOn);
});

// customer-এর popup-এর জন্য: size, add-on, বাদ দেওয়ার option
const getMenuOptions = handle(async (req, res, restaurantId) => {
  const removable = { include: { items: { where: { isRemovable: true }, include: { ingredient: { select: { id: true, name: true } } } } } };
  const item = await prisma.menuItem.findFirst({
    where: { id: Number(req.params.menuItemId), restaurantId },
    include: { recipe: removable, variants: { include: { recipe: removable } }, addOns: true },
  });
  if (!item) throw fail(404, "Item পাওয়া যায়নি");

  const pick = (recipe) => recipe?.items.map((i) => i.ingredient) ?? [];
  res.json({
    removable: pick(item.recipe),
    variants: item.variants.map((v) => ({ id: v.id, name: v.name, price: v.price, removable: pick(v.recipe) })),
    addOns: item.addOns.map(({ id, name, price }) => ({ id, name, price })),
  });
});

module.exports = { setMenuRecipe, createVariant, createAddOn, getMenuOptions };