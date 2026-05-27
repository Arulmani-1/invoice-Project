import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const PERMISSIONS_BASE_URL = `${API_BASE_PATH}/api/v1/permission`;

// ========== Types ==========

// 📝 POST payload - Create Permission
export interface PermissionRequest {
  module_id?: number | null;
  user_id?: number | null;
  role_id?: number | null;
  export?: boolean;
  allow_all?: boolean;
  create?: boolean;
  write?: boolean;
  read?: boolean;
  delete?: boolean;
}

// 🔁 PUT payload - Update Permission
export interface PermissionUpdate {
  permission_id: number;
  module_id?: number | null;
  user_id?: number | null;
  role_id?: number | null;
  export?: boolean;
  allow_all?: boolean;
  create?: boolean;
  write?: boolean;
  read?: boolean;
  delete?: boolean;
}

// 📥 Response record (GET/PUT)
export interface PermissionRecord {
  permission_id: number;
  module_id: number | null;
  user_id: number | null;
  role_id: number | null;
  export: boolean;
  allow_all: boolean;
  create: boolean;
  write: boolean;
  read: boolean;
  delete: boolean;
  module?: {
    module_name: string;
  } | null;
  user?: any | null;
  role?: {
    role_name: string;
  } | null;
}

// 📊 List response
export interface PermissionListResponse {
  permissions: PermissionRecord[];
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

// 🌟 POST - Create Permission
export const createPermission = async (
  data: PermissionRequest,
  token: string | null,
  showToast: boolean = true
): Promise<PermissionRecord> => {
  try {
    const response = await axios.post(`${PERMISSIONS_BASE_URL}/create`, data, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${token}`,
      },
    });

    if (showToast) toast.success("Permission created successfully");
    return response.data;
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🧾 GET - Get All Permissions
export const getPermissions = async (
  token: string | null
): Promise<PermissionListResponse> => {
  try {
    const response = await axios.get(`${PERMISSIONS_BASE_URL}/get_all`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    return {
      permissions: response.data,
      total: response.data?.length ?? 0,
    };
  } catch (error: any) {
    // toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🔍 GET - Get Permission by ID
export const getPermissionById = async (
  permission_id: number,
  token: string | null
): Promise<PermissionRecord> => {
  try {
    const response = await axios.get(
      `${PERMISSIONS_BASE_URL}/get/${permission_id}`,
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

// ✏️ PUT - Update Permission
export const updatePermission = async (
  data: PermissionUpdate,
  token: string | null,
  showToast: boolean = true
): Promise<PermissionRecord> => {
  try {
    const { permission_id, ...payload } = data;

    const filteredPayload = Object.fromEntries(
      Object.entries(payload).filter(([_, v]) => v !== undefined)
    );

    const response = await axios.put(
      `${PERMISSIONS_BASE_URL}/update/${permission_id}`,
      filteredPayload,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (showToast) toast.success("Permission updated successfully");
    return response.data;
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🗑️ DELETE - Delete Permission by ID
export const deletePermission = async (
  permission_id: number,
  token: string | null,
  showToast: boolean = true
): Promise<void> => {
  try {
    await axios.delete(`${PERMISSIONS_BASE_URL}/delete/${permission_id}`, {
      headers: {
        accept: "*/*",
        Authorization: `Bearer ${token}`,
      },
    });

    if (showToast) toast.success("Permission deleted successfully");
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};
