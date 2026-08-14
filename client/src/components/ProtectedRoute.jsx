import React from "react";
import { Navigate } from "react-router-dom";

/**
 * Reads user info from localStorage.
 * Redirects to /login if not logged in.
 * Redirects to correct dashboard if wrong role.
 */
export default function ProtectedRoute({ children, allowedRole }) {
  const raw = localStorage.getItem("bantunetra_user");
  const token = localStorage.getItem("bantunetra_token");

  if (!raw || !token) {
    return <Navigate to="/login" replace />;
  }

  let user;
  try {
    user = JSON.parse(raw);
  } catch {
    localStorage.clear();
    return <Navigate to="/login" replace />;
  }

  // If a specific role is required and user doesn't have it, redirect to their dashboard
  if (allowedRole && user.role !== allowedRole) {
    if (user.role === "TUNANETRA") return <Navigate to="/tunanetra" replace />;
    if (user.role === "RELAWAN") return <Navigate to="/relawan" replace />;
    return <Navigate to="/login" replace />;
  }

  return children;
}
