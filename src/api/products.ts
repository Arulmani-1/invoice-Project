import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const PRODUCTS_BASE_URL = `${API_BASE_PATH}/api/v1/products`;

// ========== Types ==========

// 📝 POST payload
export interface ProductRequest {
  product_service_name: string;
  hsn_sac_code?: number | null;
  unit_measurement: string;
  unit_price: number;
  cgst_rate?: number | null;
  sgst_rate?: number | null;
  igst_rate?: number | null;
  Status: "Active" | "Inactive";
}

// 🔁 PUT payload (for update)
export interface ProductUpdate {
  product_id: string;
  product_service_name?: string;
  hsn_sac_code?: number | null;
  unit_measurement?: string;
  unit_price?: number;
  cgst_rate?: number | null;
  sgst_rate?: number | null;
  igst_rate?: number | null;
  Status?: "Active" | "Inactive";
}

// 📥 Response record (for GET/PUT)
export interface ProductRecord {
  product_id: string;
  product_service_name: string;
  hsn_sac_code: number | null;
  unit_measurement: string;
  unit_price: number;
  cgst_rate: number | null;
  sgst_rate: number | null;
  igst_rate: number | null;
  Status: "Active" | "Inactive";
  created_at: string;
}

// 📊 List response
export interface ProductListResponse {
  products: ProductRecord[];
  total?: number;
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

// 🌟 POST - Create a new product
export const postProduct = async (
  data: ProductRequest,
  token: string | null
): Promise<ProductRecord> => {
  try {
    const response = await axios.post(`${PRODUCTS_BASE_URL}/`, data, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Product created successfully");

    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🧾 GET - List all products
export const getProducts = async (
  token: string | null,
  skip?: number,
  limit?: number
): Promise<ProductListResponse> => {
  try {
    const params = new URLSearchParams();
    if (skip !== undefined) params.append("skip", skip.toString());
    if (limit !== undefined) params.append("limit", limit.toString());
    
    const response = await axios.get(
      `${PRODUCTS_BASE_URL}/?${params.toString()}`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return {
      products: response.data,
      total: response.data?.length ?? 0,
    };
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🔍 GET - Get product by ID
export const getProductById = async (
  product_id: string,
  token: string | null
): Promise<ProductRecord> => {
  try {
    const response = await axios.get(`${PRODUCTS_BASE_URL}/${product_id}`, {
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

// ✏️ PUT - Update existing product
export const updateProduct = async (
  data: ProductUpdate,
  token: string | null
): Promise<ProductRecord> => {
  try {
    const { product_id, ...payload } = data;

    // Only send fields that are actually provided
    const filteredPayload = Object.fromEntries(
      Object.entries(payload).filter(([_, v]) => v !== undefined)
    );

    const response = await axios.put(
      `${PRODUCTS_BASE_URL}/${product_id}`,
      filteredPayload,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Product updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🗑️ DELETE - Delete product by ID
export const deleteProduct = async (
  product_id: string,
  token: string | null,
  showToast: boolean = true
): Promise<void> => {
  try {
    await axios.delete(`${PRODUCTS_BASE_URL}/${product_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (showToast) toast.success("Product deleted successfully");
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};
