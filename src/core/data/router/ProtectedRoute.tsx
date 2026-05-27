// src/router/ProtectedRoute.tsx
import React, { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAppSelector, useAppDispatch } from "../redux/hooks";
import { loadUserFromStorage, logout } from "../redux/authSlice";
import { useAutoLogout } from "../../../components/hooks/useAutoLogout";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((state) => state.auth);  //const { isAuthenticated } = useAppSelector((state: any) => state.auth);
  const [isAuthChecked, setIsAuthChecked] = useState(false);
  const location = useLocation();

  useEffect(() => {
    // Always reload auth state when the route mounts or reloads
    dispatch(loadUserFromStorage());
    setIsAuthChecked(true);
  }, [dispatch]);

  // Extra check: if token not found in localStorage, logout
  useEffect(() => {
    const tokenInStorage = localStorage.getItem("authToken");
    if (!tokenInStorage && isAuthenticated) {
      dispatch(logout());
    }
  }, [dispatch, isAuthenticated]);

  // 🔥 Activate Auto Logout Timer for all authenticated pages
  useAutoLogout();

  // Wait until auth check finishes
  if (!isAuthChecked) {
    return (
      <div className="flex items-center justify-center h-screen text-gray-500"></div>
    );
  }

  // If user manually removed or expired token
  const tokenInStorage = localStorage.getItem("authToken");
  if (!isAuthenticated || !tokenInStorage || tokenInStorage === "null") {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // ✅ User authenticated
  return <>{children}</>;
};

export default ProtectedRoute;
