import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

// ====== BASE URLS ======
const QUOTE_ITEM_BASE_URL = `${API_BASE_PATH}/api/v1/quoteitem/items`;
const QUOTE_ITEM_DELETE_URL = `${API_BASE_PATH}/api/v1/quoteitem/delete`;
const QUOTE_ITEM_SINGLE_URL = `${API_BASE_PATH}/api/v1/quoteitem/single`;
const QUOTE_ITEM_ALL_URL = `${API_BASE_PATH}/api/v1/quoteitem/all`;

// ========== Types ==========

// 📝 PUT payload (for update)
export interface QuoteItemUpdate {
  id_quote_items: number;
  product_id: string;
  quantity: number;
  unit_price: number;
  discount: number;
  description: string;
  cgst_rate: number;
  sgst_rate: number;
  igst_rate: number;
}

// 📥 Response record
export interface QuoteItemRecord {
  quote_id: number;
  product_id: string;
  quantity: number;
  unit_price: number;
  discount: number;
  description: string | null;
  cgst_rate: number;
  sgst_rate: number;
  igst_rate: number;
  gst_amount: number;
  total_amount: number;
  id_quote_items: number;
  created_at: string;
  updated_at: string | null;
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

// ✏️ PUT - Update Quote Item
export const updateQuoteItem = async (
  data: QuoteItemUpdate,
  token: string | null
): Promise<QuoteItemRecord> => {
  try {
    const { id_quote_items, ...payload } = data;

    // Convert payload to URL encoded (matches your curl)
    const formData = new URLSearchParams();
    Object.entries(payload).forEach(([key, value]) => {
      formData.append(key, String(value));
    });

    const response = await axios.put(
      `${QUOTE_ITEM_BASE_URL}/${id_quote_items}`,
      formData,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Quote item updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// ❌ DELETE - Remove Quote Item
export const deleteQuoteItem = async (
  id_quote_items: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${QUOTE_ITEM_DELETE_URL}/${id_quote_items}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Quote item deleted successfully");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 📄 GET - Fetch Single Quote Item by ID
export const getSingleQuoteItem = async (
  id_quote_items: number,
  token: string | null
): Promise<QuoteItemRecord> => {
  try {
    const response = await axios.get(
      `${QUOTE_ITEM_SINGLE_URL}/${id_quote_items}`,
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

// 📋 GET - Fetch All Quote Items (Paginated)
export const getAllQuoteItems = async (
  token: string | null,
  skip?: number,
  limit?: number
): Promise<QuoteItemRecord[]> => {
  try {
    const params = new URLSearchParams();
    if (skip !== undefined) params.append("skip", skip.toString());
    if (limit !== undefined) params.append("limit", limit.toString());

    const response = await axios.get(
      `${QUOTE_ITEM_ALL_URL}?${params.toString()}`,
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
