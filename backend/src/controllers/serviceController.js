const prisma = require('../config/db');
const { getIO } = require('../config/socket');

// Schema-র enum RequestType অনুযায়ী অনুমোদিত টাইপ
const ALLOWED_TYPES = ['CALL_WAITER', 'WATER', 'BILL', 'OTHER'];
const ALLOWED_STATUS = ['PENDING', 'RESOLVED'];
const COOLDOWN_MS = 20 * 1000; // ২০ সেকেন্ড কুলডাউন
const MAX_MESSAGE = 120;

const parsePositiveInt = (val) => {
  const num = Number(val);
  return Number.isInteger(num) && num > 0 ? num : null;
};

const resolveRestaurantId = (req) => {
  return (
    parsePositiveInt(req.body?.restaurantId) ||
    parsePositiveInt(req.query?.restaurantId) ||
    parsePositiveInt(req.user?.restaurantId) ||
    parsePositiveInt(req.user?.restaurant?.id) ||
    null
  );
};

const normalizeRequestType = (rawType) => {
  const upper = String(rawType || '').trim().toUpperCase();
  if (upper === 'CUSTOM') return 'OTHER';
  if (upper === 'WAITER' || upper === 'CALL') return 'CALL_WAITER';
  return upper;
};

/* ------------------------------------------------------------------
 * helper: টেবিল খোঁজা (সম্ভব হলে restaurantId সহ)
 * ------------------------------------------------------------------ */
const findTable = async (rawNumber, rawId, restaurantId) => {
  const tableId = parsePositiveInt(rawId);
  const tableNumber = String(rawNumber ?? '').trim();

  if (tableId) {
    const byId = await prisma.table.findUnique({ where: { id: tableId } });
    if (byId && (!restaurantId || byId.restaurantId === restaurantId)) {
      return byId;
    }
  }

  if (tableNumber) {
    if (restaurantId) {
      const byRestaurantAndNum = await prisma.table.findFirst({
        where: {
          restaurantId,
          tableNumber
        }
      });
      if (byRestaurantAndNum) return byRestaurantAndNum;
    }

    const byUniqueNumber = await prisma.table.findUnique({
      where: { tableNumber }
    });
    if (byUniqueNumber) return byUniqueNumber;

    const asNumId = parsePositiveInt(tableNumber);
    if (asNumId) {
      const byNumId = await prisma.table.findUnique({ where: { id: asNumId } });
      if (byNumId && (!restaurantId || byNumId.restaurantId === restaurantId)) {
        return byNumId;
      }
    }
  }

  return null;
};

const tableSelect = {
  select: { id: true, tableNumber: true, restaurantId: true }
};

// ✅ io safe getter: getIO() init na thakle throw kore, tai try/catch
const safeGetIO = (req) => {
  try {
    return getIO();
  } catch {
    return req.app.get('io') || null;
  }
};

/* ------------------------------------------------------------------
 * POST /api/service-requests          (customer)
 * body: { restaurantId, tableId, tableNumber, type, message }
 * ------------------------------------------------------------------ */
exports.createServiceRequest = async (req, res) => {
  try {
    const { tableId, tableNumber, message: rawMessage } = req.body;
    const requestedRestaurantId = resolveRestaurantId(req);
    const type = normalizeRequestType(req.body.type);
    const message = String(rawMessage || '').trim().slice(0, MAX_MESSAGE);

    if (!ALLOWED_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid request type: ${req.body.type}`
      });
    }

    if (type === 'OTHER' && !message) {
      return res.status(400).json({
        success: false,
        message: 'Note khali rakha jabe na.'
      });
    }

    const table = await findTable(tableNumber, tableId, requestedRestaurantId);
    if (!table) {
      return res.status(404).json({
        success: false,
        message: 'Table pawa jayni.'
      });
    }

    const tenantId = table.restaurantId || requestedRestaurantId;

    // একই টেবিল থেকে একই type এর PENDING রিকোয়েস্ট ২০ সেকেন্ডের মধ্যে এলে ডুপ্লিকেট হ্যান্ডেল করা
    if (type !== 'OTHER') {
      const duplicate = await prisma.serviceRequest.findFirst({
        where: {
          tableId: table.id,
          type,
          status: 'PENDING',
          createdAt: { gte: new Date(Date.now() - COOLDOWN_MS) }
        }
      });

      if (duplicate) {
        return res.status(200).json({
          success: true,
          duplicate: true,
          message: 'Ei request already pathano hoyeche.',
          data: duplicate
        });
      }
    }

    const request = await prisma.serviceRequest.create({
      data: {
        tableId: table.id,
        type,
        message: message || null,
        ...(tenantId ? { restaurantId: tenantId } : {})
      },
      include: { table: tableSelect }
    });

    // ⚡ Live: admin dashboard-e sathe sathe pathano
    const io = safeGetIO(req);
    if (io) {
      const eventPayload = {
        id: request.id,
        type: request.type,
        message: request.message,
        status: request.status,
        createdAt: request.createdAt,
        restaurantId: tenantId,
        tableId: request.table.id,
        tableNumber: request.table.tableNumber,
        table: request.table // ✅ AdminRequests table number dekhate eta use kore
      };

      // Ekoi socket duita room-e thakle duplicate na hoy, tai chain kore ekbar emit
      let target = io.to('admin');
      if (tenantId) target = target.to(`restaurant_${tenantId}`);
      target.emit('new_service_request', eventPayload);

      io.to(`table_${request.table.tableNumber}`).emit('new_service_request', eventPayload);
    }

    return res.status(201).json({ success: true, data: request });
  } catch (error) {
    console.error('createServiceRequest error:', error);
    return res.status(500).json({
      success: false,
      message: 'Request pathano shombhob hoyni.'
    });
  }
};

/* ------------------------------------------------------------------
 * GET /api/service-requests?status=PENDING|RESOLVED|ALL&restaurantId=...
 * ------------------------------------------------------------------ */
exports.getServiceRequests = async (req, res) => {
  try {
    const status = String(req.query.status || 'PENDING').toUpperCase();
    const restaurantId = resolveRestaurantId(req);

    const where = {};

    if (status !== 'ALL') {
      if (!ALLOWED_STATUS.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status.' });
      }
      where.status = status;
    }

    if (restaurantId) {
      where.table = { restaurantId };
    }

    const requests = await prisma.serviceRequest.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { table: tableSelect }
    });

    return res.json({ success: true, data: requests });
  } catch (error) {
    console.error('getServiceRequests error:', error);
    return res.status(500).json({
      success: false,
      message: 'Request list ane shomossha hoyeche.'
    });
  }
};

/* ------------------------------------------------------------------
 * PATCH /api/service-requests/:id/resolve   (admin / waiter)
 * ------------------------------------------------------------------ */
exports.resolveServiceRequest = async (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'Invalid id.' });
    }

    const existing = await prisma.serviceRequest.findUnique({
      where: { id },
      include: { table: tableSelect }
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Request pawa jayni.' });
    }

    const tenantId = existing.table?.restaurantId || existing.restaurantId || null;

    if (existing.status === 'RESOLVED') {
      return res.json({ success: true, data: existing });
    }

    const updated = await prisma.serviceRequest.update({
      where: { id },
      data: { status: 'RESOLVED', resolvedAt: new Date() },
      include: { table: tableSelect }
    });

    const io = safeGetIO(req);
    if (io) {
      const payload = {
        id: updated.id,
        type: updated.type,
        status: updated.status,
        restaurantId: tenantId,
        tableId: updated.table.id,
        tableNumber: updated.table.tableNumber,
        table: updated.table
      };

      let target = io.to('admin');
      if (tenantId) target = target.to(`restaurant_${tenantId}`);
      target.emit('service_request_updated', payload);

      io.to(`table_${updated.table.tableNumber}`).emit('service_request_updated', payload);
    }

    return res.json({ success: true, data: updated });
  } catch (error) {
    console.error('resolveServiceRequest error:', error);
    return res.status(500).json({
      success: false,
      message: 'Request update korte shomossha hoyeche.'
    });
  }
};