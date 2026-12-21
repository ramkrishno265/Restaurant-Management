const { Router } = require("express");
const { verifyAdmin } = require("../../middleware/authMiddleware");
const opt = require("../../controllers/stock_management/menuOptionController");

const router = Router();

router.put("/menu/:menuItemId/recipe", verifyAdmin, opt.setMenuRecipe);
router.post("/menu/:menuItemId/variants", verifyAdmin, opt.createVariant);
router.get("/menu/:menuItemId/options", verifyAdmin, opt.getMenuOptions);
router.post("/addons", verifyAdmin, opt.createAddOn);

module.exports = router;