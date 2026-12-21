const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/admin/authRoutes');
const menuRoutes = require('./routes/menuRoutes');
const orderRoutes = require('./routes/orderRoutes');
const tableRoutes = require('./routes/tableRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const voiceOrderRoutes = require('./routes/voiceOrderRoutes');
const kitchenRoutes = require('./routes/kichen/kitchenRoutes');
const invoiceRoutes = require('./routes/invoiceRoutes');
const ingredientRoutes = require('./routes/stock_management/ingredientRoutes');
const recipeRoutes = require('./routes/stock_management/recipeRoutes');
const menuOptionRoutes = require('./routes/stock_management/menuOptionRoutes');

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Base Routes
app.use('/api/auth', authRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/service-requests', serviceRoutes);
app.use('/api', voiceOrderRoutes);
app.use('/api/kitchen', kitchenRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/ingredients', ingredientRoutes);
app.use('/api/recipes', recipeRoutes);
app.use('/api', menuOptionRoutes);

app.get('/', (req, res) => {
  res.send('Restaurant Management System API Running...');
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    ok: true,
    time: new Date().toISOString(),
  });
});

module.exports = app;