const prisma = require("../../config/db");
const { handle, fail, assertOwned } = require("../../utils/helpers");

const listIngredients = handle(async (req, res, restaurantId) => {
  res.json(await prisma.ingredient.findMany({ where: { restaurantId }, orderBy: { name: "asc" } }));
});

const createIngredient = handle(async (req, res, restaurantId) => {
  const { name, baseUnit, stockQty = 0, lowStockAt = null } = req.body;
  if (!name?.trim() || !["GM", "ML", "PCS"].includes(baseUnit)) throw fail(400, "নাম আর unit (GM/ML/PCS) দাও");
  if (!(Number(stockQty) >= 0)) throw fail(400, "Stock ঠিক নেই");

  const ingredient = await prisma.$transaction(async (tx) => {
    const created = await tx.ingredient.create({
      data: { restaurantId, name: name.trim(), baseUnit, stockQty, lowStockAt },
    });
    if (Number(stockQty) > 0) {
      await tx.stockMovement.create({
        data: { restaurantId, ingredientId: created.id, quantity: stockQty, note: "Opening stock" },
      });
    }
    return created;
  });
  res.status(201).json(ingredient);
});

const updateIngredient = handle(async (req, res, restaurantId) => {
  const id = Number(req.params.id);
  await assertOwned(prisma.ingredient, [id], restaurantId);
  const { name, lowStockAt } = req.body;
  res.json(await prisma.ingredient.update({ where: { id }, data: { name: name?.trim() || undefined, lowStockAt } }));
});

// কেনা: +quantity, নষ্ট/সংশোধন: -quantity
const adjustStock = handle(async (req, res, restaurantId) => {
  const id = Number(req.params.id);
  const quantity = Number(req.body.quantity);
  if (!quantity) throw fail(400, "পরিমাণ দাও");
  await assertOwned(prisma.ingredient, [id], restaurantId);

  const [ingredient] = await prisma.$transaction([
    prisma.ingredient.update({ where: { id }, data: { stockQty: { increment: quantity } } }),
    prisma.stockMovement.create({ data: { restaurantId, ingredientId: id, quantity, note: req.body.note } }),
  ]);
  res.json(ingredient);
});

const deleteIngredient = handle(async (req, res, restaurantId) => {
  const id = Number(req.params.id);
  await assertOwned(prisma.ingredient, [id], restaurantId);
  await prisma.ingredient.delete({ where: { id } });
  res.json({ message: "Deleted" });
});

module.exports = { listIngredients, createIngredient, updateIngredient, adjustStock, deleteIngredient };