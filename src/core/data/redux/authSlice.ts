// src/core/data/redux/authSlice.ts
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { jwtDecode } from "jwt-decode";

interface DecodedToken {
  user_id: string;
  email: string;
  username: string;
  exp: number;
}

interface AuthState {
  token: string | null;
  user: DecodedToken | null;
  isAuthenticated: boolean;
}

const initialState: AuthState = {
  token: null,
  user: null,
  isAuthenticated: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    login: (state, action: PayloadAction<string>) => {
      const token = action.payload;
      localStorage.setItem("authToken", token);
      const decoded: DecodedToken = jwtDecode(token);
      state.token = token;
      state.user = decoded;
      state.isAuthenticated = true;
    },
    logout: (state) => {
      localStorage.removeItem("authToken");
      state.token = null;
      state.user = null;
      state.isAuthenticated = false;
    },
    loadUserFromStorage: (state) => {
      const token = localStorage.getItem("authToken");
      if (token) {
        try {
          const decoded: DecodedToken = jwtDecode(token);
          if (decoded.exp * 1000 > Date.now()) {
            state.token = token;
            state.user = decoded;
            state.isAuthenticated = true;
          } else {
            localStorage.removeItem("authToken");
            state.token = null;
            state.user = null;
            state.isAuthenticated = false;
          }
        } catch {
          localStorage.removeItem("authToken");
          state.token = null;
          state.user = null;
          state.isAuthenticated = false;
        }
      } else {
        state.token = null;
        state.user = null;
        state.isAuthenticated = false;
      }
    },
  },
});

export const { login, logout, loadUserFromStorage } = authSlice.actions;
export default authSlice.reducer;
