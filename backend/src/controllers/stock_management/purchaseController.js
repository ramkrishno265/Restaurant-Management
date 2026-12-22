const prisma = require("../../config/db");
const { handle, fail, assertOwned } = require("../../utils/helpers");

const listPurchases = handle(async (req, res, restaurantId) => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [purchases, month] = await Promise.all([
    prisma.purchase.findMany({
      where: { restaurantId },
      include: { ingredient: true },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
    prisma.purchase.aggregate({
      where: { restaurantId, createdAt: { gte: monthStart } },
      _sum: { totalCost: true },
    }),
  ]);
  res.json({ purchases, monthTotal: Number(month._sum.totalCost || 0) });
});

const listSuppliers = handle(async (req, res, restaurantId) => {
  res.json(await prisma.supplier.findMany({ where: { restaurantId }, orderBy: { name: "asc" } }));
});

// quantity আসবে base unit-এ (GM/ML/PCS)
const createPurchase = handle(async (req, res, restaurantId) => {
  const ingredientId = Number(req.params.id);
  const quantity = Number(req.body.quantity);
  const totalCost = Number(req.body.totalCost);
  if (!(quantity > 0) || !(totalCost >= 0)) throw fail(400, "পরিমাণ আর দাম ঠিকভাবে দিন");
  await assertOwned(prisma.ingredient, [ingredientId], restaurantId);

  const phone = String(req.body.supplierPhone || "").replace(/\D/g, "");
  const name = req.body.supplierName?.trim();
  if ((phone || name) && !(phone.length >= 6 && phone.length <= 15)) throw fail(400, "Supplier-এর সঠিক number দিন");

  const result = await prisma.$transaction(async (tx) => {
    let supplier = null;
    if (phone) {
      const key = { restaurantId_phone: { restaurantId, phone } };
      supplier = await tx.supplier.findUnique({ where: key });
      if (!supplier) {
        if (!name) throw fail(400, "নতুন supplier-এর নাম দিন");
        supplier = await tx.supplier.create({ data: { restaurantId, phone, name } });
      }
    }
    const purchase = await tx.purchase.create({
      data: { restaurantId, ingredientId, quantity, totalCost, supplierId: supplier?.id, supplier: supplier?.name },
      include: { ingredient: true },
    });
    const ingredient = await tx.ingredient.update({ where: { id: ingredientId }, data: { stockQty: { increment: quantity } } });
    await tx.stockMovement.create({ data: { restaurantId, ingredientId, quantity, note: "Purchase" } });
    return { purchase, ingredient, supplier };
  });
  res.status(201).json(result);
});

// একবারে পুরো বাজার: সব সেভ হবে, না হলে কিছুই না
const createBulkPurchase = handle(async (req, res, restaurantId) => {
  const items = req.body.items;
  if (!Array.isArray(items) || !items.length || items.length > 50) throw fail(400, "১ থেকে ৫০টা item দিন");
  const phone = String(req.body.supplierPhone || "").replace(/\D/g, "");
  const supplierName = req.body.supplierName?.trim();
  if ((phone || supplierName) && !(phone.length >= 6 && phone.length <= 15)) throw fail(400, "Supplier-এর সঠিক number দিন");

  const result = await prisma.$transaction(async (tx) => {
    let supplier = null;
    if (phone) {
      supplier = await tx.supplier.findUnique({ where: { restaurantId_phone: { restaurantId, phone } } });
      if (!supplier) {
        if (!supplierName) throw fail(400, "নতুন supplier-এর নাম দিন");
        supplier = await tx.supplier.create({ data: { restaurantId, phone, name: supplierName } });
      }
    }

    const purchases = [];
    const ingredients = [];
    for (const item of items) {
      const quantity = Number(item.quantity);
      const totalCost = Number(item.totalCost);
      const name = item.name?.trim();
      if (!name || !(quantity > 0) || !(totalCost >= 0) || !["GM", "ML", "PCS"].includes(item.baseUnit))
        throw fail(400, "প্রতিটা item-এর নাম, পরিমাণ আর দাম দিন");

      let found = item.ingredientId
        ? await tx.ingredient.findFirst({ where: { id: Number(item.ingredientId), restaurantId } })
        : await tx.ingredient.findFirst({ where: { restaurantId, name: { equals: name, mode: "insensitive" } } });
      if (!found) found = await tx.ingredient.create({ data: { restaurantId, name, baseUnit: item.baseUnit } });
      if (found.baseUnit !== item.baseUnit) throw fail(400, `"${found.name}"-এর unit মিলছে না`);

      const ingredient = await tx.ingredient.update({ where: { id: found.id }, data: { stockQty: { increment: quantity } } });
      const purchase = await tx.purchase.create({
        data: { restaurantId, ingredientId: found.id, quantity, totalCost, supplierId: supplier?.id, supplier: supplier?.name },
        include: { ingredient: true },
      });
      await tx.stockMovement.create({ data: { restaurantId, ingredientId: found.id, quantity, note: "Purchase" } });
      purchases.push(purchase);
      ingredients.push(ingredient);
    }
    return { purchases, ingredients, supplier };
  }, { maxWait: 10000, timeout: 60000 });

  res.status(201).json(result);
});

module.exports = { listPurchases, listSuppliers, createPurchase, createBulkPurchase };