import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const PURCHASE_ORDER_BASE_URL = `${API_BASE_PATH}/api/v1/purchaseorder`;

// ========== Types ==========

// Vendor (nested)
export interface Vendor {
  company_name: string;
  contact_person: string;
  email_address: string;
  phone_number: number;
  GSTIN: string;
  status: boolean;
  company_website: string | null;
  company_address: string | null;
}

// Vendor Item (nested inside PO items)
export interface VendorItem {
  item_name: string;
  HSN_SAC_code: number;
  unit_cost: number;
  uom: string;
  is_active: boolean;
}

// Purchase Order Item
export interface PurchaseOrderItem {
  po_id: number;
  vendor_item_id: number;
  quantity: number;
  unit_price: number;
  line_amount: number;
  description: string | null;
  size: string;
  gsm: number;
  po_items_id: number;
  created_at: string;
  vendor_item: VendorItem;
}

// Main Purchase Order Record (GET response)
export interface PurchaseOrderRecord {
  po_number: string;
  vendor_id: number;
  po_date: string; // YYYY-MM-DD
  expected_delivery_date: string;
  note: string;
  status: string; // e.g., "Approved"
  payment_terms: string;
  schedule_automatic_sending: boolean;
  interval_days: number;
  po_id: number;
  created_by_name: string;
  creator_by_id: number;
  created_date: string;
  modified_by_name: string | null;
  modified_by_id: number | null;
  modified_date: string | null;
  overall_discount: number;
  overall_insurance: number;
  overall_freight: number;
  overall_service_charge: number;
  cgst_rate: number;
  sgst_rate: number;
  igst_rate: number;
  total_item_amount: number;
  total_tax_amount: number;
  grand_total_amount: number;
  vendor: Vendor;
  purchase_order_items: PurchaseOrderItem[];
}

// ====== Error Extractor ======
const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

// ========== API Calls ==========

// GET - Get purchase order by ID
export const getPurchaseOrderById = async (
  po_id: number | string,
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
    const msg = extractErrorMessage(error);
    toast.error(msg);
    throw error;
  }
};