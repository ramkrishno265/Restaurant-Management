const { Server } = require('socket.io');

let io;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.on('connection', (socket) => {
    console.log('⚡ Client Connected:', socket.id);

    // Admin রুম (Tenant-isolated restaurant room + legacy admin room)
    socket.on('join_admin', (payload) => {
      const restaurantId =
        typeof payload === 'object' ? payload?.restaurantId : null;

      if (restaurantId) {
        socket.join(`restaurant_${restaurantId}`);
        console.log(`📌 Admin joined room: restaurant_${restaurantId}`);
      } else {
        socket.join('admin');
        console.log(`📌 Admin joined room: admin`);
      }
    });

    // Dashboard রুম (Kitchen / Admin with restaurantId)
    socket.on('join_dashboard', (payload) => {
      if (typeof payload === 'string') {
        socket.join(payload);
        console.log(`📌 Client joined dashboard room: ${payload}`);
        return;
      }

      const role = payload?.role;
      const restaurantId = payload?.restaurantId;

      if (role === 'kitchen') {
        socket.join('kitchen');
        if (restaurantId) {
          socket.join(`kitchen_${restaurantId}`);
          socket.join(`restaurant_${restaurantId}`);
          console.log(`👨‍🍳 Kitchen joined rooms: kitchen_${restaurantId}, restaurant_${restaurantId}`);
        } else {
          console.log(`👨‍🍳 Kitchen joined room: kitchen`);
        }
      } else if (role === 'admin' && restaurantId) {
        socket.join(`restaurant_${restaurantId}`);
        console.log(`📌 Admin joined room: restaurant_${restaurantId}`);
      }
    });

    // নির্দিষ্ট রেস্তোরাঁর রুমে জয়েন করা
    socket.on('join_restaurant', (roomOrId) => {
      if (!roomOrId) return;
      const raw = String(roomOrId).trim();
      const roomName = raw.startsWith('restaurant_') ? raw : `restaurant_${raw}`;
      socket.join(roomName);
      console.log(`🏪 Client joined restaurant room: ${roomName}`);
    });

    // Table রুম
    socket.on('join_table', (room) => {
      if (!room) return;
      socket.join(String(room));
      console.log(`📌 Client joined room: ${room}`);
    });

    // Generic রুম
    socket.on('join_room', (room) => {
      if (!room) return;
      socket.join(String(room));
      console.log(`📌 Client joined room: ${room}`);
    });

    socket.on('disconnect', () => {
      console.log('❌ Client Disconnected:', socket.id);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
};

module.exports = { initSocket, getIO };