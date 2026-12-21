const prisma = require("../config/prisma");

async function collect(tx, recipeId, times, removed, totals) {
  const recipe = await tx.recipe.findUnique({ where: { id: recipeId }, include: { items: true } });
  for (const item of recipe.items) {
    if (item.isRemovable && removed.includes(item.ingredientId)) continue;
    const qty = (Number(item.quantity) / Number(recipe.yieldQty)) * times;
    if (item.subRecipeId) await collect(tx, item.subRecipeId, qty, removed, totals);
    else totals[item.ingredientId] = (totals[item.ingredientId] || 0) + qty;
  }
}

// order COOKING হলে call করবে
const deductStock = (orderId, restaurantId) =>
  prisma.$transaction(async (tx) => {
    // দুবার কমা আটকায়
    const claim = await tx.order.updateMany({
      where: { id: orderId, restaurantId, stockDeducted: false },
      data: { stockDeducted: true },
    });
    if (!claim.count) return;

    const lines = await tx.orderItem.findMany({
      where: { orderId },
      include: { menuItem: true, variant: true, addOns: { include: { addOn: true } } },
    });
    const totals = {};
    for (const line of lines) {
      const recipeId = line.variant ? line.variant.recipeId : line.menuItem.recipeId;
      if (recipeId) await collect(tx, recipeId, line.quantity, line.removedIngredientIds, totals);
      for (const { addOn } of line.addOns)
        if (addOn.recipeId) await collect(tx, addOn.recipeId, line.quantity, [], totals);
    }

    for (const [id, qty] of Object.entries(totals)) {
      const ingredientId = Number(id);
      await tx.ingredient.update({ where: { id: ingredientId }, data: { stockQty: { decrement: qty } } });
      await tx.stockMovement.create({ data: { restaurantId, ingredientId, orderId, quantity: -qty, note: "Order" } });
    }
  });

module.exports = { deductStock };