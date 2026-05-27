// src/api/widgets-get.ts
import axios from "axios";
import { API_BASE_PATH } from "../environment";

const API_VERSION = "/api/v1";
const API_BASE_URL = `${API_BASE_PATH}${API_VERSION}`;

const getAuthHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

export interface WidgetTotals {
  quotes: number;
  clients: number;
  products: number;
}

export interface WidgetData {
  month: number;
  year: number;
  day: number | null;
  totals: WidgetTotals;
}

export interface WidgetResponse {
  data: WidgetData;
}

// StatCard interface for DashboardPage.tsx
export interface StatCard {
  title: string;
  value: number;
  icon: React.ElementType;
  link: string;
  bgColor: string;
  color: string;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { accept: "application/json" },
});

export const getWidgets = async (
  month: number | null,
  year: number | null,
  token: string
): Promise<WidgetResponse> => {
  const p = api.get<WidgetResponse>("/widget/widgets", {
    params: { month, year },
    headers: getAuthHeader(token),
  });
  const { data } = await p;
  return data;
};
