import axios from "axios";
import { toast } from "sonner";
import { API_BASE_PATH } from "../environment";

const ALLOWED_DOMAINS_BASE_URL = `${API_BASE_PATH}/api/v1/alloweddomains`;

// Types
export interface AllowedDomainRequest {
  domain_name: string;
}

export interface AllowedDomainUpdateRequest {
  domain_name: string;
  is_active: boolean;
}

export interface AllowedDomainRecord {
  domain_id: number;
  domain_name: string;
  is_active: boolean;
  created_at: string;
}

export const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

// POST - Create Allowed Domain
export const createAllowedDomain = async (
  data: AllowedDomainRequest,
  token: string | null
): Promise<AllowedDomainRecord> => {
  try {
    const response = await axios.post(
      `${ALLOWED_DOMAINS_BASE_URL}/create`,
      data,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    toast.success("Allowed domain created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// GET - List All Allowed Domains
export const getAllAllowedDomains = async (
  token: string | null
): Promise<AllowedDomainRecord[]> => {
  try {
    const response = await axios.get(`${ALLOWED_DOMAINS_BASE_URL}/get_all`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data;
  } catch (error: any) {
    // Optional: toast.error(extractErrorMessage(error));
    throw error;
  }
};

// GET - Get Active Allowed Domains
export const getActiveAllowedDomains = async (
  token: string | null
): Promise<AllowedDomainRecord[]> => {
  try {
    const response = await axios.get(`${ALLOWED_DOMAINS_BASE_URL}/get_active`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    return response.data;
  } catch (error: any) {
    throw error;
  }
};

// GET - Get Allowed Domain by ID
export const getAllowedDomainById = async (
  domain_id: number,
  token: string | null
): Promise<AllowedDomainRecord> => {
  try {
    const response = await axios.get(
      `${ALLOWED_DOMAINS_BASE_URL}/get/${domain_id}`,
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

// PUT - Update Allowed Domain
export const updateAllowedDomain = async (
  domain_id: number,
  data: AllowedDomainUpdateRequest,
  token: string | null
): Promise<AllowedDomainRecord> => {
  console.log(`[API] Updating domain ${domain_id}`, data);
  try {
    const url = `${ALLOWED_DOMAINS_BASE_URL}/update/${domain_id}`;
    console.log(`[API] Request URL: ${url}`);
    
    const response = await axios.put(
      url,
      data,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );
    console.log("[API] Response:", response.data);
    toast.success("Allowed domain updated successfully");
    return response.data;
  } catch (error: any) {
    console.error("[API] Update Error:", error);
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// DELETE - Delete Allowed Domain
// Note: Endpoint path is assumed based on project patterns.
export const deleteAllowedDomain = async (
  domain_id: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${ALLOWED_DOMAINS_BASE_URL}/delete/${domain_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    toast.success("Allowed domain deleted successfully");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};
