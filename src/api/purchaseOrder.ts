import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

// ================= BASE URLS =================
const PURCHASE_ORDER_BASE_URL = `${API_BASE_PATH}/api/v1/purchaseorder`;
const PURCHASE_ORDER_CREATE_URL = `${PURCHASE_ORDER_BASE_URL}/create`;
const PURCHASE_ORDER_UPDATE_URL = `${PURCHASE_ORDER_BASE_URL}/update`;
const PURCHASE_ORDER_ALL_URL = `${PURCHASE_ORDER_BASE_URL}/all`;

// ================= Types =================

// 📝 POST payload (Create PO)
export interface PurchaseOrderCreate {
  vendor_id: number;
  po_date: string; // yyyy-mm-dd
  expected_delivery_date: string;
  note?: string | null;
  payment_terms: string;
  schedule_automatic_sending?: boolean;
  interval_days?: number | null;
}

// ✏️ PUT payload (Update PO)
export interface PurchaseOrderUpdate {
  po_id: number;
  vendor_id: number | null;

  po_date?: string | null;
  expected_delivery_date?: string | null;
  note?: string | null;
  payment_terms?: string | null;
  interval_days?: number | null;

  status?: string | null;

  // totals
  overall_discount?: number | null;
  overall_insurance?: number | null;
  overall_freight?: number | null;
  overall_service_charge?: number | null;

  cgst_rate?: number | null;
  sgst_rate?: number | null;
  igst_rate?: number | null;

  // vendor fields (optional)
  company_name?: string;
  contact_person?: string;
  email_address?: string;
  phone_number?: number;
  GSTIN?: string;
}

// Vendor inside PO response
export interface VendorDetails {
  company_name: string;
  contact_person: string;
  email_address: string;
  phone_number: number;
  GSTIN: string;
  status: boolean;
  company_website: string | null;
  company_address: string | null;
}

// PO Items inside PO response
export interface PurchaseOrderItem {
  po_id: number;
  vendor_item_id: number;
  quantity: number;
  unit_price: number;
  line_amount: number;
  description: string | null;
  size: string | null;
  gsm: number | null;
  po_items_id: number;
  created_at: string;
  vendor_item?: {
    item_name: string;
    HSN_SAC_code: number;
    unit_cost: number;
    uom: string;
    is_active: boolean;
  };
}

// 📥 PO Response record
export interface PurchaseOrderRecord {
  po_number: string;
  vendor_id: number;
  po_date: string;
  expected_delivery_date: string;
  note: string | null;
  status: string;
  payment_terms: string;
  schedule_automatic_sending: boolean;
  interval_days: number | null;
  po_id: number;
  created_by_name: string;
  creator_by_id: number;
  created_date: string;
  modified_by_name: string | null;
  modified_by_id: number | null;
  modified_date: string | null;
  overall_discount: number | null;
  overall_insurance: number | null;
  overall_freight: number | null;
  overall_service_charge: number | null;
  cgst_rate: number | null;
  sgst_rate: number | null;
  igst_rate: number | null;
  total_item_amount: number;
  total_tax_amount: number;
  grand_total_amount: number;
  vendor: VendorDetails;
  purchase_order_items: PurchaseOrderItem[];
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

// ➕ POST - Create Purchase Order
export const createPurchaseOrder = async (
  data: PurchaseOrderCreate,
  token: string | null
): Promise<PurchaseOrderRecord> => {
  try {
    const formData = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, String(value));
      }
    });

    const response = await axios.post(PURCHASE_ORDER_CREATE_URL, formData, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Purchase Order created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// ✏️ PUT - Update Purchase Order
export const updatePurchaseOrder = async (
  data: PurchaseOrderUpdate,
  token: string | null
) => {
  try {
    const { po_id, ...payload } = data;

    // Backend REQUIRES x-www-form-urlencoded for status, freight, insurance, etc.
    const formData = new URLSearchParams();
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, String(value));
      }
    });

    const response = await axios.put(
      `${PURCHASE_ORDER_UPDATE_URL}/${po_id}`,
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

// 📄 GET - Fetch Single Purchase Order
export const getSinglePurchaseOrder = async (
  po_id: number,
  token: string | null
): Promise<PurchaseOrderRecord> => {
  try {
    const response = await axios.get(`${PURCHASE_ORDER_BASE_URL}/${po_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 📋 GET - All Purchase Orders (Paginated + Filters)
export const getAllPurchaseOrders = async (
  token: string | null,
  skip?: number,
  limit?: number,
  search?: string,
  month?: number,
  year?: number,
  day?: number
): Promise<PurchaseOrderRecord[]> => {
  try {
    const params = new URLSearchParams();

    if (skip !== undefined) params.append("skip", String(skip));
    if (limit !== undefined) params.append("limit", String(limit));
    if (search) params.append("search", search);
    if (month) params.append("month", String(month));
    if (year) params.append("year", String(year));
    if (day) params.append("day", String(day));

    const response = await axios.get(
      `${PURCHASE_ORDER_ALL_URL}?${params.toString()}`,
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

// ❌ DELETE - Remove Purchase Order
export const deletePurchaseOrder = async (
  po_id: number,
  token: string | null,
  showToast: boolean = true
): Promise<void> => {
  try {
    await axios.delete(`${PURCHASE_ORDER_BASE_URL}/${po_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (showToast) toast.success("Purchase Order deleted successfully");
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};

// ================== GLOBAL SEQUENCING — NEVER RESETS ==================

/**
 * Get the last used PO number (e.g. "PO-2025-0123")
 */
const getLastPurchaseOrderNumber = async (
  token: string | null
): Promise<string | null> => {
  try {
    const response = await axios.get(
      `${PURCHASE_ORDER_ALL_URL}?limit=1&sort_by=po_id&order=desc`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const pos: PurchaseOrderRecord[] = response.data;
    return pos.length > 0 ? pos[0].po_number : null;
  } catch (error) {
    console.warn("No previous POs found → starting from 0001");
    return null;
  }
};

/**
 * Generate next PO number with GLOBAL sequential numbering
 * Format: PREFIXYYYY-XXXX (e.g. PO-2025-1001, PR-2026-1002)
 * Sequence NEVER resets — even when prefix or year changes
 */
export const generateNextPurchaseOrderNumber = async (
  prefix: string,
  year: string,
  token: string | null
): Promise<string> => {
  const lastPoNumber = await getLastPurchaseOrderNumber(token);

  let nextSeq = 1;

  if (lastPoNumber) {
    const match = lastPoNumber.match(/-(\d{4})$/);
    if (match) {
      nextSeq = parseInt(match[1], 10) + 1;
    }
  }

  const paddedSeq = nextSeq.toString().padStart(4, "0");
  return `${prefix.trim()}${year}-${paddedSeq}`;
};
