const { Router } = require("express");
const { verifyAdmin } = require("../../middleware/authMiddleware");
const rec = require("../../controllers/stock_management/recipeController");

const router = Router();

router.get("/", verifyAdmin, rec.listRecipes);
router.post("/", verifyAdmin, rec.createRecipe);
router.put("/:id", verifyAdmin, rec.updateRecipe);
router.delete("/:id", verifyAdmin, rec.deleteRecipe);

module.exports = router;