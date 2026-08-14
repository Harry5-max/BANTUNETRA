import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import TunaNetraPage from "./pages/TunaNetraPage.jsx";
import RelawanPage from "./pages/RelawanPage.jsx";
import CallPage from "./pages/CallPage.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Protected: Tunanetra */}
        <Route
          path="/tunanetra"
          element={
            <ProtectedRoute allowedRole="TUNANETRA">
              <TunaNetraPage />
            </ProtectedRoute>
          }
        />

        {/* Protected: Relawan */}
        <Route
          path="/relawan"
          element={
            <ProtectedRoute allowedRole="RELAWAN">
              <RelawanPage />
            </ProtectedRoute>
          }
        />

        {/* Protected: Video Call (shared) */}
        <Route
          path="/call"
          element={
            <ProtectedRoute allowedRole={null}>
              <CallPage />
            </ProtectedRoute>
          }
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
