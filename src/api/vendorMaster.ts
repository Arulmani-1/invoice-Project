// src/api/vendor.ts
import axios from "axios";
import { toast } from "sonner";
import { API_BASE_PATH } from "../environment";

const VENDORS_BASE_URL = `${API_BASE_PATH}/api/v1/vendors`;

// --------------------------------------------------
// Interfaces
// --------------------------------------------------
export interface VendorRequest {
  company_name: string;
  contact_person: string;
  email_address: string;
  phone_number: number;
  GSTIN: string;
  status: boolean;
  company_website: string;
  company_address: string;
}

export interface VendorRecord {
  vendor_id: number;
  company_name: string;
  contact_person: string;
  email_address: string;
  phone_number: number;
  GSTIN: string;
  status: boolean;
  company_website: string;
  company_address: string;
  created_at: string;
  updated_at?: string;
}

export interface VendorListResponse {
  vendors: VendorRecord[];
  total?: number;
}

// --------------------------------------------------
// Error Extractor (same as reference)
// --------------------------------------------------
const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

// --------------------------------------------------
// POST – Create Vendor
// --------------------------------------------------
export const createVendor = async (
  data: VendorRequest,
  token: string | null
): Promise<VendorRecord> => {
  try {
    const response = await axios.post(`${VENDORS_BASE_URL}/`, data, {
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Vendor created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// ==============================
// ✅ Get All Vendors Function
// ==============================
export const getVendors = async (
  token: string | null,
  skip: number = 0,
  limit: number = 10
): Promise<VendorRecord[] | null> => {
  try {
    const response = await axios.get<VendorRecord[]>(
      `${VENDORS_BASE_URL}/?skip=${skip}&limit=${limit}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error: any) {
    console.error("Error fetching vendors:", error);

    if (error.response) {
      toast.error(error.response.data?.message || "Failed to fetch vendors.");
    } else {
      toast.error("Network error. Please try again.");
    }

    return null;
  }
};

// ==============================
// ✅ Get Vendor by ID Function
// ==============================
export const getVendorById = async (
  vendor_id: number,
  token: string | null
): Promise<VendorRecord | null> => {
  try {
    const response = await axios.get<VendorRecord>(
      `${VENDORS_BASE_URL}/${vendor_id}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error: any) {
    console.error("Error fetching vendor by ID:", error);

    if (error.response) {
      toast.error(error.response.data?.message || "Failed to fetch vendor.");
    } else {
      toast.error("Network error. Please try again.");
    }

    return null;
  }
};

// ==============================
// ✅ Update Vendor Function
// ==============================
export const updateVendor = async (
  vendor_id: number,
  data: VendorRequest,
  token: string | null
): Promise<VendorRecord | null> => {
  try {
    const response = await axios.put<VendorRecord>(
      `${VENDORS_BASE_URL}/${vendor_id}`,
      data,
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    return response.data;
  } catch (error: any) {
    console.error("Error updating vendor:", error);

    if (error.response) {
      toast.error(error.response.data?.message || "Failed to update vendor.");
    } else {
      toast.error("Network error. Please try again.");
    }

    return null;
  }
};

// ==============================
// ✅ Delete Vendor Function
// ==============================
export const deleteVendor = async (
  vendor_id: number,
  token: string | null,
  showToast: boolean = true
): Promise<void> => {
  try {
    await axios.delete<{ message: string }>(
      `${VENDORS_BASE_URL}/${vendor_id}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (showToast) toast.success("Vendor deleted successfully!");
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};
