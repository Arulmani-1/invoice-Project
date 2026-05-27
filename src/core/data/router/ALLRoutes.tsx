// src/router/ALLRoutes.tsx
import React, { useEffect } from "react";
import { Routes, Route } from "react-router-dom";
import { publicRoutes, authRoutes } from "./router.link";
import Layout from "../../../components/layout/Layout";
import ProtectedRoute from "./ProtectedRoute";
import { useAppDispatch } from "../redux/hooks";
import { loadUserFromStorage, logout } from "../redux/authSlice";
import NotFound from "../../../pages/NotFound";


const ALLRoutes: React.FC = () => {
  const dispatch = useAppDispatch();

  useEffect(() => {
    // ✅ Load user when the app starts
    dispatch(loadUserFromStorage());

    // ✅ Token expiry auto-logout
    const expiry = localStorage.getItem("token_expiry");
    if (expiry) {
      const expiresInMs = parseInt(expiry) * 1000 - Date.now();
      if (expiresInMs > 0) {
        const timer = setTimeout(() => {
          dispatch(logout());
          localStorage.removeItem("authToken");
          localStorage.removeItem("token_expiry");
          window.location.href = "/login";
        }, expiresInMs);
        return () => clearTimeout(timer);
      } else {
        dispatch(logout());
        localStorage.removeItem("authToken");
        localStorage.removeItem("token_expiry");
      }
    }
  }, [dispatch]);

  return (
    <Routes>
      {/* ✅ Public routes (login, register, etc.) */}
      {publicRoutes.map((route, idx) => (
        <Route key={idx} path={route.path} element={route.element} />
      ))}

      {/* ✅ Protected routes inside Layout */}
      {authRoutes.map((route, idx) => (
        <Route
          key={idx}
          path={route.path}
          element={
            <ProtectedRoute>
              <Layout>{route.element}</Layout>
            </ProtectedRoute>
          }
        />
      ))}

      {/* ✅ Fallback route for undefined paths */}
      <Route
        path="*"
        element={
          <ProtectedRoute>
            <Layout>
              <NotFound />
            </Layout>
          </ProtectedRoute>
        }
      />
    </Routes>
  );
};

export default ALLRoutes;
