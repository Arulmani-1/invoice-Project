// src/api/vendoritems.ts
import axios from "axios";
import { toast } from "sonner";
import { API_BASE_PATH } from "../environment";

const VENDOR_ITEMS_BASE_URL = `${API_BASE_PATH}/api/v1/vendoritems`;

/* ====================== Interfaces ====================== */

export interface VendorItemRequest {
  item_name: string;
  HSN_SAC_code: number;
  unit_cost: number;
  uom: string;
  /** GST rate is now optional – defaults to 0 */
  gst_rate?: number; // ← changed to optional
  is_active: boolean;
}

export interface VendorItemUpdate {
  vendor_item_id: number;
  item_name?: string;
  HSN_SAC_code?: number;
  unit_cost?: number;
  uom?: string;
  gst_rate?: number; // still optional for updates
  is_active?: boolean;
}

export interface VendorItemRecord {
  vendor_item_id: number;
  item_name: string;
  HSN_SAC_code: number;
  unit_cost: number;
  uom: string;
  gst_rate?: number; // backend will always return a number (0 if none)
  is_active: boolean;
  created_at: string;
  updated_at: string | null;
}

export interface VendorItemListResponse {
  vendor_items: VendorItemRecord[];
  total?: number;
}

/* ====================== Error Handler ====================== */
const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

/* ====================== POST – Create ====================== */
export const postVendorItem = async (
  data: VendorItemRequest,
  token: string | null
): Promise<VendorItemRecord> => {
  try {
    // Force gst_rate to 0 if not provided (you said UI won't ask for it)
    const payload = {
      ...data,
      gst_rate: data.gst_rate ?? 0,
    };

    const response = await axios.post(
      `${VENDOR_ITEMS_BASE_URL}/create`,
      payload,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    toast.success("Vendor item created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* ====================== GET – List All ====================== */
export const getVendorItems = async (
  token: string | null,
  skip?: number,
  limit?: number
): Promise<VendorItemRecord[]> => {
  try {
    const params = new URLSearchParams();
    if (skip !== undefined) params.append("skip", skip.toString());
    if (limit !== undefined) params.append("limit", limit.toString());

    const response = await axios.get(
      `${VENDOR_ITEMS_BASE_URL}/get?${params.toString()}`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return Array.isArray(response.data)
      ? response.data
      : response.data.vendor_items || [];
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* ====================== GET – By ID ====================== */
export const getVendorItemById = async (
  vendor_item_id: number,
  token: string | null
): Promise<VendorItemRecord> => {
  try {
    const response = await axios.get(
      `${VENDOR_ITEMS_BASE_URL}/get_by_id/${vendor_item_id}`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* ====================== PUT – Update ====================== */
export const updateVendorItem = async (
  data: VendorItemUpdate,
  token: string | null
): Promise<VendorItemRecord> => {
  try {
    const { vendor_item_id, ...payload } = data;

    // If gst_rate is explicitly passed as undefined, we don't send it
    // If you want to allow resetting to 0, send 0 explicitly
    const filteredPayload = Object.fromEntries(
      Object.entries(payload).filter(([_, v]) => v !== undefined)
    );

    const response = await axios.put(
      `${VENDOR_ITEMS_BASE_URL}/update/${vendor_item_id}`,
      filteredPayload,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Vendor item updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* ====================== DELETE – By ID ====================== */
export const deleteVendorItem = async (
  vendor_item_id: number,
  token: string | null,
  showToast: boolean = true
): Promise<void> => {
  try {
    await axios.delete(`${VENDOR_ITEMS_BASE_URL}/delete/${vendor_item_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    if (showToast) toast.success("Vendor item deleted successfully");
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};
