const prisma = require('../config/db');

// ✅ Socket e "menu_updated" pathanor helper (restaurantId সহ)
const emitMenuUpdate = (req, payload) => {
  try {
    const io = req.app.get('io');
    if (io) io.emit('menu_updated', payload);
  } catch (err) {
    console.error('Menu socket emit error:', err);
  }
};

// Helper: Request থেকে restaurantId বের করা (Admin টোকেন অথবা Query/Body থেকে)
const getRestaurantId = (req) => {
  const id = req.user?.restaurantId || req.query?.restaurantId || req.body?.restaurantId;
  return id ? Number(id) : null;
};

// 1. Get Menu Items (Customer & Admin both)
exports.getMenu = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);
    

    if (!restaurantId) {
      return res.status(400).json({ success: false, message: 'restaurantId is required' });
    }

    const categories = await prisma.category.findMany({
      where: { restaurantId },
      include: {
        menuItems: {
          where: { restaurantId },
          orderBy: { id: 'desc' },
          include: {
            category: true,
          },
        },
      },
    });

    res.json(categories);
  } catch (error) {
    console.error('Fetch Menu Error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch menu' });
  }
};

// 2. Create New Menu Item
exports.createMenuItem = async (req, res) => {
  try {
    const { name, description, price, categoryName, imageUrl, isAvailable } = req.body;
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(400).json({ success: false, message: 'restaurantId is required' });
    }

    if (!name || price === undefined || price === '') {
      return res.status(400).json({ success: false, message: 'Name and Price are required' });
    }

    const catName = categoryName?.trim() || 'Main';

    // নির্দিষ্ট রেস্তোরাঁর ভেতরে ক্যাটাগরি চেক বা তৈরি করা
    let category = await prisma.category.findUnique({
      where: {
        restaurantId_name: {
          restaurantId,
          name: catName,
        },
      },
    });

    if (!category) {
      category = await prisma.category.create({
        data: {
          name: catName,
          restaurantId,
        },
      });
    }

    // Create Menu Item
    const newItem = await prisma.menuItem.create({
      data: {
        name,
        description: description || '',
        price: parseFloat(price),
        imageUrl: imageUrl || '',
        isAvailable: isAvailable ?? true,
        categoryId: category.id,
        restaurantId,
      },
      include: { category: true },
    });

    // ⚡ Live update
    emitMenuUpdate(req, {
      action: 'created',
      id: newItem.id,
      restaurantId,
      isAvailable: newItem.isAvailable,
    });

    res.status(201).json(newItem);
  } catch (error) {
    console.error('Create Menu Item Error:', error);
    res.status(500).json({ success: false, message: 'Failed to create menu item' });
  }
};

// 3. Update Menu Item
exports.updateMenuItem = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, categoryName, imageUrl, isAvailable } = req.body;
    const restaurantId = getRestaurantId(req);

    const existingItem = await prisma.menuItem.findFirst({
      where: {
        id: Number(id),
        ...(restaurantId ? { restaurantId } : {}),
      },
    });

    if (!existingItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    const targetRestaurantId = restaurantId || existingItem.restaurantId;

    let categoryId = undefined;
    if (categoryName) {
      const catName = categoryName.trim();
      let category = await prisma.category.findUnique({
        where: {
          restaurantId_name: {
            restaurantId: targetRestaurantId,
            name: catName,
          },
        },
      });

      if (!category) {
        category = await prisma.category.create({
          data: {
            name: catName,
            restaurantId: targetRestaurantId,
          },
        });
      }
      categoryId = category.id;
    }

    const updatedItem = await prisma.menuItem.update({
      where: { id: Number(id) },
      data: {
        name,
        description,
        price: price !== undefined ? parseFloat(price) : undefined,
        imageUrl,
        isAvailable,
        ...(categoryId && { categoryId }),
      },
      include: { category: true },
    });

    // ⚡ Live update
    emitMenuUpdate(req, {
      action: 'updated',
      id: updatedItem.id,
      restaurantId: targetRestaurantId,
      isAvailable: updatedItem.isAvailable,
    });

    res.json(updatedItem);
  } catch (error) {
    console.error('Update Menu Item Error:', error);
    res.status(500).json({ success: false, message: 'Failed to update menu item' });
  }
};

// 4. Toggle Stock Availability
exports.toggleAvailability = async (req, res) => {
  try {
    const { id } = req.params;
    const { isAvailable } = req.body;
    const restaurantId = getRestaurantId(req);

    const existingItem = await prisma.menuItem.findFirst({
      where: {
        id: Number(id),
        ...(restaurantId ? { restaurantId } : {}),
      },
    });

    if (!existingItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    const updatedItem = await prisma.menuItem.update({
      where: { id: Number(id) },
      data: { isAvailable: Boolean(isAvailable) },
    });

    // ⚡ Live update
    emitMenuUpdate(req, {
      action: 'toggled',
      id: updatedItem.id,
      restaurantId: updatedItem.restaurantId,
      isAvailable: updatedItem.isAvailable,
    });

    res.json(updatedItem);
  } catch (error) {
    console.error('Toggle Availability Error:', error);
    res.status(500).json({ success: false, message: 'Failed to toggle availability' });
  }
};

// 5. Delete Menu Item
exports.deleteMenuItem = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurantId = getRestaurantId(req);

    const existingItem = await prisma.menuItem.findFirst({
      where: {
        id: Number(id),
        ...(restaurantId ? { restaurantId } : {}),
      },
    });

    if (!existingItem) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    await prisma.menuItem.delete({
      where: { id: Number(id) },
    });

    // ⚡ Live update
    emitMenuUpdate(req, {
      action: 'deleted',
      id: Number(id),
      restaurantId: existingItem.restaurantId,
      isAvailable: false,
    });

    res.json({ success: true, message: 'Menu item deleted successfully' });
  } catch (error) {
    console.error('Delete Menu Item Error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete menu item' });
  }
};