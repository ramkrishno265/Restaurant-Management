const prisma = require('../../config/db');
const { getIO } = require('../../config/socket');

const VALID_STATUSES = ['PENDING', 'COOKING', 'READY', 'SERVED', 'CANCELLED'];

// Helper: Request থেকে restaurantId বের করা (Token, Query বা Body থেকে)
const getRestaurantId = (req) => {
  const id =
    req.user?.restaurantId ||
    req.query?.restaurantId ||
    req.body?.restaurantId;
  return id ? Number(id) : null;
};

// ১. আজকের শুধু নির্দিষ্ট রেস্তোরাঁর অর্ডার দেখার কন্ট্রোলার
const getTodaysOrders = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(400).json({
        success: false,
        message: 'restaurantId is required',
      });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const { status } = req.query;

    const whereCondition = {
      restaurantId,
      createdAt: {
        gte: startOfDay,
        lte: endOfDay,
      },
      ...(status && VALID_STATUSES.includes(status) ? { status } : {}),
    };

    const orders = await prisma.order.findMany({
      where: whereCondition,
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        table: {
          select: {
            id: true,
            tableNumber: true,
            currentCustomerName: true,
            currentCustomerPhone: true,
            restaurantId: true,
          },
        },
        orderItems: {
          include: {
            menuItem: {
              select: {
                id: true,
                name: true,
                price: true,
                imageUrl: true,
              },
            },
          },
        },
        processedBy: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    const formattedOrders = orders.map((order) => ({
      orderId: order.id,
      restaurantId: order.restaurantId,
      tableNumber: order.table?.tableNumber || 'N/A',
      customerName: order.customerName || order.table?.currentCustomerName || 'Guest',
      customerPhone: order.customerPhone || order.table?.currentCustomerPhone || 'N/A',
      status: order.status,
      totalAmount: order.totalAmount,
      isPaid: order.isPaid,
      isClosed: order.isClosed,
      paymentMethod: order.paymentMethod,
      specialRequest: order.specialRequest,
      estimatedMinutes: order.estimatedMinutes,
      cookingStartedAt: order.cookingStartedAt,
      createdAt: order.createdAt,
      processedBy: order.processedBy ? order.processedBy.fullName : null,
      items: order.orderItems.map((item) => ({
        itemId: item.menuItemId,
        name: item.menuItem?.name || 'Item',
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        subtotal: Number(item.unitPrice) * item.quantity,
      })),
    }));

    return res.status(200).json({
      success: true,
      date: startOfDay.toISOString().split('T')[0],
      totalOrders: formattedOrders.length,
      orders: formattedOrders,
    });
  } catch (error) {
    console.error('Error fetching today orders:', error);
    return res.status(500).json({
      success: false,
      message: 'আজকের অর্ডারগুলো লোড করতে সমস্যা হয়েছে।',
      error: error.message,
    });
  }
};

// ২. অর্ডারের স্ট্যাটাস ও রান্নার আনুমানিক সময় পরিবর্তনের কন্ট্রোলার
const updateOrderStatus = async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const { status, estimatedMinutes } = req.body;
    const restaurantId = getRestaurantId(req);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'সঠিক Order ID দিন।',
      });
    }

    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `অবৈধ স্ট্যাটাস। অনুমোদিত স্ট্যাটাসসমূহ: ${VALID_STATUSES.join(', ')}`,
      });
    }

    const existingOrder = await prisma.order.findFirst({
      where: {
        id: orderId,
        ...(restaurantId ? { restaurantId } : {}),
      },
    });

    if (!existingOrder) {
      return res.status(404).json({
        success: false,
        message: 'অর্ডারটি খুঁজে পাওয়া যায়নি।',
      });
    }

    const rawMins = Number(estimatedMinutes);
    const parsedMinutes =
      Number.isFinite(rawMins) && rawMins > 0 ? Math.min(240, Math.round(rawMins)) : null;

    const updateData = {
      status,
      ...(status === 'COOKING'
        ? {
            cookingStartedAt: existingOrder.cookingStartedAt || new Date(),
            ...(parsedMinutes ? { estimatedMinutes: parsedMinutes } : {}),
          }
        : {}),
      ...(status !== 'COOKING' && parsedMinutes ? { estimatedMinutes: parsedMinutes } : {}),
      ...(req.user?.id ? { processedById: req.user.id } : {}),
    };

    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: updateData,
      include: {
        table: {
          select: {
            id: true,
            tableNumber: true,
            currentCustomerName: true,
            currentCustomerPhone: true,
            restaurantId: true,
          },
        },
        orderItems: {
          include: {
            menuItem: {
              select: {
                id: true,
                name: true,
                price: true,
              },
            },
          },
        },
        processedBy: {
          select: {
            id: true,
            fullName: true,
            role: true,
          },
        },
      },
    });

    const io = req.app.get('io') || getIO();
    if (io) {
      const tableNumber = updatedOrder.table?.tableNumber || String(updatedOrder.tableId);
      const payload = {
        orderId: updatedOrder.id,
        id: updatedOrder.id,
        restaurantId: updatedOrder.restaurantId,
        tableId: updatedOrder.tableId,
        tableNumber,
        status: updatedOrder.status,
        estimatedMinutes: updatedOrder.estimatedMinutes,
        cookingStartedAt: updatedOrder.cookingStartedAt,
        order: updatedOrder,
      };

      io.to(`restaurant_${updatedOrder.restaurantId}`)
        .to(`table_${tableNumber}`)
        .to(`table_${updatedOrder.tableId}`)
        .emit('order_status_updated', payload);

      io.to(`restaurant_${updatedOrder.restaurantId}`).emit('orderStatusUpdated', payload);
    }

    return res.status(200).json({
      success: true,
      message: parsedMinutes
        ? `অর্ডার ${status} এ আপডেট হয়েছে (আনুমানিক ${parsedMinutes} মিনিট)।`
        : `অর্ডারের স্ট্যাটাস ${status} এ আপডেট হয়েছে।`,
      order: updatedOrder,
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({
      success: false,
      message: 'অর্ডারের স্ট্যাটাস আপডেট করতে সমস্যা হয়েছে।',
      error: error.message,
    });
  }
};

module.exports = {
  getTodaysOrders,
  updateOrderStatus,
};