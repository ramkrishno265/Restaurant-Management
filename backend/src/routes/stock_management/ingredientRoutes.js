const { Router } = require("express");
const { verifyAdmin } = require("../../middleware/authMiddleware");
const ing = require("../../controllers/stock_management/ingredientController");
const purchase = require("../../controllers/stock_management/purchaseController");

const router = Router();

router.get("/suppliers", verifyAdmin, purchase.listSuppliers);
router.get("/purchases", verifyAdmin, purchase.listPurchases);
router.post("/purchases/bulk", verifyAdmin, purchase.createBulkPurchase);
router.post("/:id/purchase", verifyAdmin, purchase.createPurchase);
router.get("/", verifyAdmin, ing.listIngredients);
router.post("/", verifyAdmin, ing.createIngredient);
router.put("/:id", verifyAdmin, ing.updateIngredient);
router.post("/:id/stock", verifyAdmin, ing.adjustStock);
router.delete("/:id", verifyAdmin, ing.deleteIngredient);

module.exports = router;