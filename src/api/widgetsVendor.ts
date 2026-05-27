// src/api/widgets-vendor-get.ts
import axios from "axios";
import { API_BASE_PATH } from "../environment";

const API_VERSION = "/api/v1";
const API_BASE_URL = `${API_BASE_PATH}${API_VERSION}`;

const getAuthHeader = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

/**
 * Response shape from:
 * GET /api/v1/widget/widgets/vendor?month=11&year=2025
 */
export interface VendorWidgetResponse {
  total: number;      // Total vendors
  active: number;     // Currently active vendors
  inactive: number;   // Inactive vendors
  new_join: number;   // Vendors who joined in the selected month/year
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { accept: "application/json" },
});

/**
 * Fetch vendor statistics for a specific month and year
 */
export const getVendorWidgets = async (
  month: number | null,
  year: number | null,
  token: string
): Promise<VendorWidgetResponse> => {
  const response = await api.get<VendorWidgetResponse>("/widget/widgets/vendor", {
    params: { month, year },
   
    headers: getAuthHeader(token),
  });

  return response.data;
};

