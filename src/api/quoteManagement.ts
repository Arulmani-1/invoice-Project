import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const QUOTES_BASE_URL = `${API_BASE_PATH}/api/v1/quote`;

// ================== Types ==================

// ✅ Represents nested product data returned in each quote item
export interface ProductQuoteData {
  product_service_name: string;
  hsn_sac_code: number | string | null;
}

export interface QuoteItem {
  id_quote_items: number;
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
  created_at: string;
  updated_at: string | null;
  product_quote_data?: ProductQuoteData;
}

// 🌟 New type for quote_for_revision (backend returns this object)
export interface QuoteRevisionItem {
  id_quote_items: number;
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
  revision_id: number;
  created_at: string;
  updated_at: string | null;
  product_quote_data?: ProductQuoteData;
}

export interface QuoteRequest {
  quote_number: string;
  client_id: number;
  quote_date: string; // yyyy-mm-dd
  valid_until: string; // yyyy-mm-dd
  reference_number?: string | null;
  terms_conditions: string;
  descriptions?: string | null;
  status: boolean;
  parent_quote_number?: string | null;
  product_id: string;
  quantity: number;
  unit_price: number;
  discount?: number | null;
  description?: string | null;
  cgst_rate?: number | null;
  sgst_rate?: number | null;
  igst_rate?: number | null;
}

export interface QuoteUpdate {
  quote_id: number;
  client_id: number;
  reference_number?: string | null;
  quote_date?: string | null;
  valid_until?: string | null;
  descriptions?: string |number |null ;
  terms_conditions?: string | null;
}

export interface QuoteRecord {
  quote_id: number;
  quote_number: string;
  client_id: number;
  quote_date: string;
  valid_until: string;
  reference_number: string | null;
  terms_conditions: string;
  descriptions: string | null;
  revision_id: number | null;
  discount:number;
  status: boolean;
  parent_quote_number: string | null;
  created_by_name: string;
  creator_by_id: number;
  created_date: string;
  modified_by_name: string | null;
  modified_by_id: number | null;
  modified_date: string | null;
  created_at: string;
  updated_at: string | null;
  // ✅ Updated type: may contain nested revision data
  quote_for_revision: QuoteRevisionItem | null;
  // ✅ Keep full list of quote items
  quote_item_data: QuoteItem[];
}

export interface QuoteListResponse {
  quotes: QuoteRecord[];
  total?: number;
}

// ================== Error Helper ==================
const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  const details = error?.response?.data?.details;
  const message = error?.response?.data?.message;
  return detail || details || message || "An unknown error occurred.";
};

// ================== API Calls ==================

// 🌟 POST - Create a new quote
export const postQuote = async (
  data: QuoteRequest,
  token: string | null
): Promise<QuoteRecord> => {
  try {
    const response = await axios.post(`${QUOTES_BASE_URL}/create`, data, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Quote created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🧾 GET - List all quotes
export const getQuotes = async (
  token: string | null,
  skip?: number,
  limit?: number
): Promise<QuoteListResponse> => {
  try {
    const params = new URLSearchParams();
    if (skip !== undefined) params.append("skip", skip.toString());
    if (limit !== undefined) params.append("limit", limit.toString());

    const response = await axios.get(
      `${QUOTES_BASE_URL}/all?${params.toString()}`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return {
      quotes: response.data,
      total: response.data?.length ?? 0,
    };
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🔍 GET - Get quote by ID
export const getQuoteById = async (
  quote_id: number,
  token: string | null
): Promise<QuoteRecord> => {
  try {
    const response = await axios.get(`${QUOTES_BASE_URL}/${quote_id}`, {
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

// ✏️ PUT - Update quote
export const updateQuote = async (
  data: QuoteUpdate,
  token: string | null
): Promise<QuoteRecord> => {
  try {
    const { quote_id, ...payload } = data;
    const filteredPayload = Object.fromEntries(
      Object.entries(payload).filter(([_, v]) => v !== undefined)
    );

    const formData = new URLSearchParams();
    Object.entries(filteredPayload).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        formData.append(key, String(value));
      }
    });

    const response = await axios.put(
      `${QUOTES_BASE_URL}/update/${quote_id}`,
      formData,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Quote updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🗑️ DELETE - Delete quote by ID
export const deleteQuote = async (
  quote_id: number,
  token: string | null,
  showToast: boolean = true
): Promise<void> => {
  try {
    await axios.delete(`${QUOTES_BASE_URL}/${quote_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (showToast) toast.success("Quote deleted successfully");
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};


// ================== GLOBAL SEQUENCING (Never Resets) ==================

/**
 * Get the highest sequence number ever used from all quotes
 */
const getHighestSequenceNumber = async (
  token: string | null
): Promise<number> => {
  try {
    const response = await axios.get(
      `${QUOTES_BASE_URL}/all?limit=1&sort_by=quote_id&order=desc`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const quotes: QuoteRecord[] = response.data;
    if (quotes.length === 0) return 0;

    const lastQuote = quotes[0].quote_number;
    const match = lastQuote.match(/-(\d{4})$/);
    if (match) {
      return parseInt(match[1], 10);
    }
    return 0;
  } catch (error) {
    console.warn("Failed to fetch last sequence, starting from 0");
    return 0;
  }
};

/**
 * Generate next quote number with GLOBAL sequential numbering
 * Format: PREFIXYYYY-XXXX (e.g. QT-2025-1001, QN-2026-1002)
 * Sequence NEVER resets — even when prefix or year changes
 */
export const generateNextQuoteNumber = async (
  prefix: string,
  year: string,
  token: string | null
): Promise<string> => {
  const highestSeq = await getHighestSequenceNumber(token);
  const nextSeq = highestSeq + 1;
  const paddedSeq = nextSeq.toString().padStart(4, "0");

  return `${prefix.trim()}${year}-${paddedSeq}`;
};
