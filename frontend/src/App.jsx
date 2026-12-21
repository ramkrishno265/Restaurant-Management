import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { SocketProvider } from './context/SocketContext';

import ProtectedRoute from './components/ProtectedRoute';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminDashboard from './pages/AdminDashboard';
import AdminOrders from './pages/admin/AdminOrders';
import AdminMenu from './pages/admin/AdminMenu';
import AdminRequests from './pages/admin/AdminRequests';
import AdminTables from './pages/admin/AdminTables';
import SignUpPage from './pages/SuperAdmin/signupPage';
import CustomerDashboard from './pages/Customer/CustomerDashboard';
import KitchenOrders from './pages/kitchen/KitchenOrders';
import AdminStock from './pages/admin/AdminStock';

function App() {
  return (
    <SocketProvider>
      <Router>
        <Routes>
          {/* ১. হোমপেজে ঢুকলে লগইনে রিডাইরেক্ট হবে */}
          <Route path="/" element={<Navigate to="/admin/login" replace />} />

          {/* ২. Auth রাউটস */}
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/superadmin/signup" element={<SignUpPage />} />

          {/* ৩. কাস্টমার QR ও ড্যাশবোর্ড রাউটস (পাবলিক) */}
          <Route path="/table/:tableId" element={<CustomerDashboard />} />
          <Route path="/customer/dashboard" element={<CustomerDashboard />} />

          {/* ৪. প্রোটেক্টেড অ্যাডমিন নেস্টেড রাউটস (শুধু ADMIN ঢুকতে পারবে) */}
          <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
            <Route path="/admin" element={<AdminDashboard />}>
              <Route index element={<Navigate to="orders" replace />} />
              <Route path="orders" element={<AdminOrders />} />
              <Route path="menu" element={<AdminMenu />} />
              <Route path="requests" element={<AdminRequests />} />
              <Route path="tables" element={<AdminTables />} />
              <Route path="stock" element={<AdminStock />} />
            </Route>
          </Route>

          {/* ৫. প্রোটেক্টেড কিচেন রাউট (KITCHEN এবং প্রয়োজনে ADMIN ঢুকতে পারবে) */}
          <Route element={<ProtectedRoute allowedRoles={['KITCHEN', 'ADMIN']} />}>
            <Route path="/kitchen/orders" element={<KitchenOrders />} />
          </Route>

          {/* ৬. অন্য কোনো পাথে গেলে লগইনে পাঠাবে */}
          <Route path="*" element={<Navigate to="/admin/login" replace />} />
        </Routes>
      </Router>
    </SocketProvider>
  );
}

export default App;  