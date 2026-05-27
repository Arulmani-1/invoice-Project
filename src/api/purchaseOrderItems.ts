import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

// ================= BASE URLS =================
const PO_ITEMS_BASE_URL = `${API_BASE_PATH}/api/v1/purchaseorderitems`;
const PO_ITEMS_CREATE_URL = `${PO_ITEMS_BASE_URL}/create`;
const PO_ITEMS_GET_URL = `${PO_ITEMS_BASE_URL}/get`;
const PO_ITEMS_GET_BY_ID_URL = `${PO_ITEMS_BASE_URL}/get_by_id`;
const PO_ITEMS_UPDATE_URL = `${PO_ITEMS_BASE_URL}/item`;
const PO_ITEMS_DELETE_URL = `${PO_ITEMS_BASE_URL}/delete`;

// ================= Types =================

// 📝 POST payload (Create PO Item)
export interface PurchaseOrderItemCreate {
  vendor_item_id: number;
  quantity: number;
  unit_price: number;
  overall_discount?: number | null;
  description?: string | null;
  size?: string | null;
  gsm?: number | null;
  overall_insurance?: number | null;
  overall_freight?: number | null;
  overall_service_charge?: number | null;
  cgst_rate: number | null;
  sgst_rate: number | null;
  igst_rate?: number | null; // optional since API returns 0
}

// ✏️ PUT payload (Update PO Item)
export interface PurchaseOrderItemUpdate {
  po_id: number;
  vendor_item_id?: number;
  quantity?: number;
  unit_price?: number;
  overall_discount?: number | null;
  description?: string | null;
  size?: string | null;
  gsm?: number | null;
  overall_insurance?: number | null;
  overall_freight?: number | null;
  overall_service_charge?: number | null;
  cgst_rate?: number | null;
  sgst_rate?: number | null;
  igst_rate?: number | null;
}

// Vendor Item In Response
export interface VendorItem {
  item_name: string;
  HSN_SAC_code: number;
  unit_cost: number;
  uom: string;
  is_active: boolean;
}

// 📥 Response Structure for PO Item
export interface PurchaseOrderItemRecord {
  po_id: number;
  vendor_item_id: number;
  quantity: number;
  unit_price: number;
  total_amount: number;
  gst_amount: number;
  cgst_rate: number | null;
  sgst_rate: number | null;
  igst_rate: number | null;
  overall_discount: number | null;
  description: string | null;
  size: string | null;
  gsm: number | null;
  overall_insurance: number | null;
  overall_freight: number | null;
  overall_service_charge: number | null;
  po_items_id: number;
  created_at: string;
  vendor_item: VendorItem;
}

// ========== Error Extractor ==========
const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

// ===================== API Calls =====================

// ➕ POST - Create PO Item (URL-encoded)
export const createPurchaseOrderItem = async (
  po_id: number,
  data: PurchaseOrderItemCreate,
  token: string | null
): Promise<PurchaseOrderItemRecord[]> => {
  try {
    const formData = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, String(value));
      }
    });

    const response = await axios.post(
      `${PO_ITEMS_CREATE_URL}/${po_id}`,
      formData,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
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

// 📋 GET - All PO Items (Paginated + Filter by po_id)
export const getPurchaseOrderItems = async (
  token: string | null,
  skip?: number,
  limit?: number,
  po_id?: number
): Promise<PurchaseOrderItemRecord[]> => {
  try {
    const params = new URLSearchParams();

    if (skip !== undefined) params.append("skip", String(skip));
    if (limit !== undefined) params.append("limit", String(limit));
    if (po_id !== undefined) params.append("po_id", String(po_id));

    const response = await axios.get(
      `${PO_ITEMS_GET_URL}?${params.toString()}`,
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

// 📄 GET - Fetch Single PO Item
export const getPurchaseOrderItemById = async (
  po_items_id: number,
  token: string | null
): Promise<PurchaseOrderItemRecord> => {
  try {
    const response = await axios.get(
      `${PO_ITEMS_GET_BY_ID_URL}/${po_items_id}`,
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

// ✏️ PUT - Update PO Item (JSON Body)
export const updatePurchaseOrderItem = async (
  po_items_id: number,
  data: PurchaseOrderItemUpdate,
  token: string | null
): Promise<PurchaseOrderItemRecord> => {
  try {
    // ensure po_items_id is present in the JSON body (backend often expects it)
    const payload = { po_items_id, ...data };

    const response = await axios.put(`${PO_ITEMS_UPDATE_URL}/${po_items_id}`, payload, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// ❌ DELETE - Remove PO Item
export const deletePurchaseOrderItem = async (
  po_items_id: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${PO_ITEMS_DELETE_URL}/${po_items_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Purchase Order Item deleted");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};
