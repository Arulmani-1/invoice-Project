// src/api/widgets-po-get.ts
import axios from "axios";
import { API_BASE_PATH } from "../environment";

const API_VERSION = "/api/v1";
const API_BASE_URL = `${API_BASE_PATH}${API_VERSION}`;

const getAuthHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

/**
 * Response from:
 * GET /api/v1/widget/widgets/po?month=11&year=2025
 */
export interface PoWidgetResponse {
  total: number; // Total POs in the selected month/year
  pending: number; // POs awaiting approval
  approved: number; // Approved POs
  reject: number; // Rejected POs
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { accept: "application/json" },
});

/**
 * Fetch Purchase Order statistics for a specific month and year
 */
export const getPoWidgets = async (
  month: number | null,
  year: number  | null,
  token: string
): Promise<PoWidgetResponse> => {
  const response = await api.get<PoWidgetResponse>("/widget/widgets/po", {
    params: { month, year },
    headers: getAuthHeader(token),
  });

  return response.data;
};
