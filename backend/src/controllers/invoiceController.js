const crypto = require('crypto');
const { Prisma } = require('@prisma/client');
const prisma = require('../config/db'); // apnar prisma client-er path din

const getRestaurantId = (req) =>
    Number(req.user?.restaurantId || req.body?.restaurantId || req.query?.restaurantId) || null;

const withDetails = {
    table: { select: { tableNumber: true } },
    orders: { include: { orderItems: { include: { menuItem: { select: { name: true } } } } } },
};

// PATCH /tables/:id/pay  -> payment + invoice save
exports.payTable = async (req, res) => {
    const tableId = Number(req.params.id);
    const restaurantId = getRestaurantId(req);
    const method = req.body.method || 'CASH';

    if (!tableId || !restaurantId) {
        return res.status(400).json({ success: false, message: 'Table ba restaurant ID nei' });
    }

    try {
        const invoice = await prisma.$transaction(
            async (tx) => {
                const table = await tx.table.findFirst({
                    where: { id: tableId, restaurantId },
                    include: { restaurant: { select: { branchCode: true } } },
                });
                if (!table) return null;

                const orders = await tx.order.findMany({
                    where: {
                        tableId,
                        restaurantId,
                        isPaid: false,
                        isClosed: false,
                        invoiceId: null,
                        status: { not: 'CANCELLED' },
                        ...(table.sessionToken ? { sessionToken: table.sessionToken } : {}),
                    },
                });
                if (!orders.length) return null;

                const total = orders.reduce((sum, o) => sum.plus(o.totalAmount), new Prisma.Decimal(0));
                const now = new Date();

                const created = await tx.invoice.create({
                    data: {
                        invoiceNumber: crypto.randomUUID(), // niche asol number boshbe
                        restaurantId,
                        tableId,
                        sessionToken: table.sessionToken,
                        subtotal: total,
                        grandTotal: total,
                        status: 'PAID',
                        paymentMethod: method,
                        paidAt: now,
                        issuedById: req.user?.id || null,
                    },
                });

                await tx.order.updateMany({
                    where: { id: { in: orders.map((o) => o.id) } },
                    data: { invoiceId: created.id, isPaid: true, paymentMethod: method, paidAt: now },
                });

                const day = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }).replace(/-/g, '');
                return tx.invoice.update({
                    where: { id: created.id },
                    data: {
                        invoiceNumber: `INV-${table.restaurant.branchCode}-${day}-${String(created.id).padStart(4, '0')}`,
                    },
                    include: withDetails,
                });
            },
            {
                isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
                maxWait: 10000,  // transaction শুরু হওয়ার জন্য অপেক্ষা
                timeout: 20000,  // পুরো কাজ শেষ করার সময়
            }
        );

        if (!invoice) {
            return res.status(400).json({ success: false, message: 'Pay korar moto kono order nei' });
        }
        res.json({ success: true, data: invoice });
    } catch (err) {
        if (err.code === 'P2034') {
            return res.status(409).json({ success: false, message: 'Abar chesta korun' });
        }
        console.error('payTable error:', err);
        res.status(500).json({ success: false, message: 'Payment save hoyni' });
    }
};

// GET /invoices
exports.getInvoices = async (req, res) => {
    const restaurantId = getRestaurantId(req);
    if (!restaurantId) return res.status(400).json({ success: false, message: 'Restaurant ID nei' });
    try {
        const data = await prisma.invoice.findMany({
            where: { restaurantId },
            include: { table: { select: { tableNumber: true } } },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });
        res.json({ success: true, data });
    } catch (err) {
        console.error('getInvoices error:', err);
        res.status(500).json({ success: false, message: 'Invoice load hoyni' });
    }
};

// GET /invoices/:id
exports.getInvoiceById = async (req, res) => {
    const restaurantId = getRestaurantId(req);
    const id = Number(req.params.id);
    if (!restaurantId || !id) return res.status(400).json({ success: false, message: 'ID thik nei' });
    try {
        const data = await prisma.invoice.findFirst({ where: { id, restaurantId }, include: withDetails });
        if (!data) return res.status(404).json({ success: false, message: 'Invoice paoa jayni' });
        res.json({ success: true, data });
    } catch (err) {
        console.error('getInvoiceById error:', err);
        res.status(500).json({ success: false, message: 'Invoice load hoyni' });
    }
};