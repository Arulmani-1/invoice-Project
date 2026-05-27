import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

// ======================= BASE URL =======================
const SETTINGS_BASE_URL = `${API_BASE_PATH}/api/v1/setting`;

// ======================= Types ==========================

// 🧾 POST payload - Create new company setting
export interface CreateSettingRequest {
  company_logo?: File | null;
  company_name: string;
  address?: string | null;
  pincode: number;
  phone_number: number;
  gstin?: string | null;
  email: string;
  industry?: string | null;
  website?: string | null;
  currency?: string | null;
  time_zone?: string | null;
  quote_number?: string | null;
  revision_number?: string | null;
  po_number?: string | null;
  contact_person?: string | null;
}

// 📥 Response record (for GET/POST/PUT)
export interface SettingRecord {
  idsetting: number;
  company_logo: string | null;
  company_name: string;
  address: string | null;
  pincode: number;
  phone_number: number;
  gstin: string | null;
  email: string;
  industry: string | null;
  website: string | null;
  currency: string | null;
  time_zone: string | null;
  quote_number: string | null;
  revision_number: string | null;
  po_number: string | null;
  contact_person: string | null;
}

// 🔁 PUT payload - Update existing setting
export interface UpdateSettingRequest {
  setting_id: number;
  company_logo?: File | null;
  company_name?: string;
  address?: string | null;
  pincode?: number;
  phone_number?: number;
  gstin?: string | null;
  email?: string;
  industry?: string | null;
  website?: string | null;
  currency?: string | null;
  time_zone?: string | null;
  quote_number?: string | null;
  revision_number?: string | null;
  po_number?: string | null;
  contact_person?: string | null;
}

// 📊 GET - List response
export interface SettingListResponse {
  settings: SettingRecord[];
  total?: number;
}

// ======================= Error Extractor =======================
const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

// ======================= API Calls =======================

// 🌟 POST - Create Setting
export const createSetting = async (
  data: CreateSettingRequest,
  token: string | null
): Promise<SettingRecord> => {
  try {
    const formData = new FormData();

    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, value as any);
      }
    });

    const response = await axios.post(
      `${SETTINGS_BASE_URL}/create_setting`,
      formData,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Company setting created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🧾 GET - Get All Settings
export const getAllSettings = async (
  token: string | null
): Promise<SettingListResponse> => {
  try {
    const response = await axios.get(`${SETTINGS_BASE_URL}/get_all`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    const data = Array.isArray(response.data)
      ? response.data
      : [response.data];

    return {
      settings: data,
      total: data.length,
    };
  } catch (error: any) {
    // toast.error(extractErrorMessage(error));
    throw error;
  }
};

// ✏️ PUT - Update Setting
export const updateSetting = async (
  data: UpdateSettingRequest,
  token: string | null
): Promise<SettingRecord> => {
  try {
    const { setting_id, ...payload } = data;
    const formData = new FormData();

    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        formData.append(key, value as any);
      }
    });

    const response = await axios.put(
      `${SETTINGS_BASE_URL}/update_setting/put/${setting_id}`,
      formData,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "multipart/form-data",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Company setting updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🗑️ DELETE - Delete Setting
export const deleteSetting = async (
  setting_id: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${SETTINGS_BASE_URL}/delete/data/${setting_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Company setting deleted successfully");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🖼️ GET - Fetch Company Logo
export const getCompanyLogo = async (
  setting_id: number,
  token: string | null
): Promise<string> => {
  try {
    const response = await axios.get(
      `${SETTINGS_BASE_URL}/get_logo/logo/${setting_id}`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
        responseType: "blob", // fetch as image blob
      }
    );

    // Convert blob → local preview URL
    const imageUrl = URL.createObjectURL(response.data);
    return imageUrl;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};
