const prisma = require('../config/db');
const { getIO } = require('../config/socket');
const crypto = require('crypto');

// Helper: Request থেকে restaurantId বের করা (Admin টোকেন, Query বা Body থেকে)
const getRestaurantId = (req) => {
  const id = req.user?.restaurantId || req.query?.restaurantId || req.body?.restaurantId;
  return id ? Number(id) : null;
};

// 1. Get all tables
exports.getTables = async (req, res) => {
  try {
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(400).json({ success: false, message: 'restaurantId is required' });
    }

    const tables = await prisma.table.findMany({
      where: { restaurantId },
      orderBy: { id: 'asc' },
    });

    res.json(tables);
  } catch (error) {
    console.error('Error fetching tables:', error);
    res.status(500).json({ error: 'Failed to fetch tables' });
  }
};

// 2. Create new table
exports.createTable = async (req, res) => {
  try {
    const { tableNumber, capacity } = req.body;
    const restaurantId = getRestaurantId(req);

    if (!restaurantId) {
      return res.status(400).json({ message: 'restaurantId is required' });
    }

    if (!tableNumber) {
      return res.status(400).json({ message: 'Table number is required' });
    }

    const cleanTableNumber = String(tableNumber).trim();

    // নির্দিষ্ট রেস্তোরাঁর ভেতরে এই টেবিল নম্বর আগে থেকেই আছে কি না তা যাচাই
    const existingTable = await prisma.table.findUnique({
      where: {
        restaurantId_tableNumber: {
          restaurantId,
          tableNumber: cleanTableNumber,
        },
      },
    });

    if (existingTable) {
      return res.status(409).json({
        message: 'This table is already created.',
      });
    }

    // Create new table
    const newTable = await prisma.table.create({
      data: {
        tableNumber: cleanTableNumber,
        capacity: Number(capacity) || 4,
        restaurantId,
      },
    });

    res.status(201).json(newTable);
  } catch (error) {
    console.error('Create Table Error:', error);
    res.status(500).json({
      message: 'Failed to create table.',
    });
  }
};

// 3. Delete table
exports.deleteTable = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurantId = getRestaurantId(req);

    const existingTable = await prisma.table.findFirst({
      where: {
        id: Number(id),
        ...(restaurantId ? { restaurantId } : {}),
      },
    });

    if (!existingTable) {
      return res.status(404).json({ success: false, message: 'Table not found' });
    }

    await prisma.table.delete({
      where: { id: Number(id) },
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Delete Table Error:', error);
    res.status(500).json({ error: 'Failed to delete table' });
  }
};

// 4. Occupy Table (Customer)
exports.occupyTable = async (req, res) => {
  try {
    const { tableNumber } = req.params;
    const { name, phone } = req.body;
    const clientToken = req.headers['x-table-token'];
    const restaurantId = getRestaurantId(req);

    const cleanTableNumber = String(tableNumber).trim();

    // restaurantId থাকলে কম্পাউন্ড ইউনিক দিয়ে খুঁজবে, নাহলে findFirst দিয়ে খুঁজবে
    const table = restaurantId
      ? await prisma.table.findUnique({
          where: {
            restaurantId_tableNumber: {
              restaurantId,
              tableNumber: cleanTableNumber,
            },
          },
        })
      : await prisma.table.findFirst({
          where: { tableNumber: cleanTableNumber },
        });

    if (!table) {
      return res.status(404).json({ success: false, message: 'Table not found' });
    }

    // যদি টেবিল ইতিমধ্যেই বুকড থাকে
    if (table.isOccupied) {
      if (clientToken && table.sessionToken === clientToken) {
        return res.status(200).json({
          success: true,
          table,
          token: clientToken,
          message: 'Session restored',
        });
      }

      return res.status(403).json({
        success: false,
        message: 'এই টেবিলটি বর্তমানে অন্য কাস্টমার ব্যবহার করছেন!',
      });
    }

    const newToken = crypto.randomUUID();

    const updatedTable = await prisma.table.update({
      where: { id: table.id },
      data: {
        isOccupied: true,
        currentCustomerName: name,
        currentCustomerPhone: phone,
        sessionToken: newToken,
      },
    });

    const io = getIO();
    if (io) {
      io.to('admin').emit('table_updated', updatedTable);
      io.to(`table_${updatedTable.tableNumber}`).emit('table_occupied', updatedTable);
      io.to(`table_${updatedTable.id}`).emit('table_occupied', updatedTable);
    }

    return res.status(200).json({
      success: true,
      table: updatedTable,
      token: newToken,
    });
  } catch (error) {
    console.error('Occupy Table Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to occupy table' });
  }
};

// 5. Clear Table & Logout Customer (Admin)
exports.clearTable = async (req, res) => {
  try {
    const { id } = req.params;
    const restaurantId = getRestaurantId(req);

    const existingTable = await prisma.table.findFirst({
      where: {
        id: Number(id),
        ...(restaurantId ? { restaurantId } : {}),
      },
    });

    if (!existingTable) {
      return res.status(404).json({ success: false, message: 'Table not found' });
    }

    // এই টেবিলের বর্তমান সেশনের (এবং আগের খোলা থাকা) অর্ডারগুলো ক্লোজ করা
    await prisma.order.updateMany({
      where: {
        tableId: existingTable.id,
        isClosed: false,
      },
      data: { isClosed: true },
    });

    // এই টেবিলের পেন্ডিং সার্ভিস রিকোয়েস্টগুলো রিসলভ করা
    await prisma.serviceRequest.updateMany({
      where: {
        tableId: existingTable.id,
        status: 'PENDING',
      },
      data: {
        status: 'RESOLVED',
        resolvedAt: new Date(),
      },
    });

    const updatedTable = await prisma.table.update({
      where: { id: existingTable.id },
      data: {
        isOccupied: false,
        currentCustomerName: null,
        currentCustomerPhone: null,
        sessionToken: null,
      },
    });

    const io = getIO();
    if (io) {
      io.to('admin').emit('table_updated', updatedTable);
      io.to(`table_${updatedTable.tableNumber}`).emit('table_cleared');
      io.to(`table_${updatedTable.id}`).emit('table_cleared');
      io.to(`table_${id}`).emit('table_cleared');
    }

    return res.status(200).json({ success: true, table: updatedTable });
  } catch (error) {
    console.error('Clear Table Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to clear table' });
  }
};

// 6. Verify Customer Session
exports.verifySession = async (req, res) => {
  try {
    const { tableId } = req.params;
    const clientToken = req.headers['x-table-token'];
    const restaurantId = getRestaurantId(req);

    // টেবিল তথ্য খোঁজা (tableNumber বা id এবং restaurantId দিয়ে)
    const table = await prisma.table.findFirst({
      where: {
        ...(restaurantId ? { restaurantId } : {}),
        OR: [
          { id: isNaN(tableId) ? undefined : Number(tableId) },
          { tableNumber: String(tableId) },
        ],
      },
    });

    // টেবিল না থাকলে, বুকড না থাকলে বা টোকেন না মিললে invalid
    if (!table || !table.isOccupied || table.sessionToken !== clientToken) {
      return res.status(401).json({ success: false, isValid: false, message: 'Invalid Session' });
    }

    return res.status(200).json({ success: true, isValid: true, table });
  } catch (error) {
    console.error('Verify Session Error:', error);
    return res.status(500).json({ success: false, isValid: false });
  }
};