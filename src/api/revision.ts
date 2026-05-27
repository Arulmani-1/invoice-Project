import axios from "axios";
import { toast } from "sonner";
import { API_BASE_PATH } from "../environment";

const REVISION_BASE_URL = `${API_BASE_PATH}/api/v1/itemrevis`;

/* ---------- Interfaces ---------- */

export interface RevisionItemRequest {
  id_quote_items: number;
  product_id: string;
  quantity: number;
  unit_price: number;
  discount?: number | null;
  description?: string | null;
  cgst_rate?: number | null;
  sgst_rate?: number | null;
  igst_rate?: number | null;
}

export interface RevisionItemUpdate {
  revision_id: number; // path param
  quantity?: number | null;
  unit_price?: number | null;
  discount?: number | null;
  description?: string | null;
  cgst_rate?: number | null;
  sgst_rate?: number | null;
  igst_rate?: number | null;
}

export interface RevisionItemRecord {
  id_quote_items: number;
  quote_id: number;
  product_id: string;
  quantity: number;
  unit_price: number;
  discount: number;
  description: string | null;
  cgst_rate: number | null;
  sgst_rate: number | null;
  igst_rate: number | null;
  gst_amount: number;
  total_amount: number;
  revision_id: number;
  created_at: string;
  updated_at?: string;
  // ✅ Add this to handle backend's nested response
  rev_product?: {
    product_service_name: string;
    hsn_sac_code: string | number;
  };
}

export interface RevisionListResponse {
  revisions: RevisionItemRecord[];
  total?: number;
}

/* ---------- Error Helper ---------- */

const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

/* ---------- API Methods ---------- */

/* POST – Create a new revision item */
export const postRevisionItem = async (
  data: RevisionItemRequest,
  token: string | null
): Promise<RevisionItemRecord> => {
  try {
    // Convert to form-urlencoded (backend expects this format)
    const formData = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        formData.append(key, String(value));
      }
    });

    const response = await axios.post(`${REVISION_BASE_URL}/`, formData, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Revision item created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* PUT – Update an existing revision item by revision_id */
export const updateRevisionItem = async (
  data: RevisionItemUpdate,
  token: string | null
): Promise<RevisionItemRecord> => {
  try {
    const { revision_id, ...payload } = data;

    const formData = new URLSearchParams();

    Object.entries(payload).forEach(([key, value]) => {
      // ✅ DO NOT send empty string for null
      // ✅ Allow 0 to pass (important)
      if (value !== null && value !== undefined) {
        formData.append(key, String(value));
      }
    });

    const response = await axios.put(
      `${REVISION_BASE_URL}/${revision_id}`,
      formData,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Revision item updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* GET – Get revision item by revision_id */
export const getRevisionItemById = async (
  revision_id: number,
  token: string | null
): Promise<RevisionItemRecord> => {
  try {
    const response = await axios.get(`${REVISION_BASE_URL}/${revision_id}`, {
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

/* GET – List all revision items with pagination */
export const getAllRevisionItems = async (
  token: string | null,
  skip?: number,
  limit?: number
): Promise<RevisionItemRecord[]> => {
  try {
    const params = new URLSearchParams();
    if (skip !== undefined) params.append("skip", skip.toString());
    if (limit !== undefined) params.append("limit", limit.toString());

    const response = await axios.get(
      `${REVISION_BASE_URL}/all?${params.toString()}`,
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

/* DELETE – Delete revision item by revision_id */
export const deleteRevisionItem = async (
  revision_id: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${REVISION_BASE_URL}/${revision_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Revision item deleted successfully");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};
