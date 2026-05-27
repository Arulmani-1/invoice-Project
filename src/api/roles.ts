import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const ROLE_BASE_URL = `${API_BASE_PATH}/api/v1/role`;

// =================== Types ===================

// 📝 POST payload
export interface RoleRequest {
  role_name: string;
  Status: "Active" | "Inactive" | "string";
}

// 🔁 PUT payload
export interface RoleUpdate {
  role_id: number;
  role_name?: string;
  Status?: "Active" | "Inactive" | "string";
}

// 📥 Response record
export interface RoleRecord {
  role_id: number;
  role_name: string;
  Status: "Active" | "Inactive" | "string";
  created_at: string;
}

// 📊 List response
export interface RoleListResponse {
  roles: RoleRecord[];
  total?: number;
}

// =================== Error Extractor ===================
const extractErrorMessage = (error: any): string => {
  const detail = error?.response?.data?.detail;
  const details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    return details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

// =================== API Calls ===================

// 🌟 POST - Create a new role
export const createRole = async (
  data: RoleRequest,
  token: string | null
): Promise<RoleRecord> => {
  try {
    const response = await axios.post(`${ROLE_BASE_URL}/create`, data, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Role created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 📋 GET - Fetch all roles
export const getAllRoles = async (token: string | null): Promise<RoleListResponse> => {
  try {
    const response = await axios.get(`${ROLE_BASE_URL}/all`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    return {
      roles: response.data,
      total: response.data?.length ?? 0,
    };
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🔍 GET - Get role by ID
export const getRoleById = async (
  role_id: number,
  token: string | null
): Promise<RoleRecord> => {
  try {
    const response = await axios.get(`${ROLE_BASE_URL}/${role_id}`, {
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

// 🔍 GET - Get role by name
export const getRoleByName = async (
  role_name: string,
  token: string | null
): Promise<RoleRecord> => {
  try {
    const response = await axios.get(`${ROLE_BASE_URL}/by-name/${role_name}`, {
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

// ✏️ PUT - Update role by ID
export const updateRole = async (
  data: RoleUpdate,
  token: string | null
): Promise<RoleRecord> => {
  try {
    const { role_id, ...payload } = data;

    const filteredPayload = Object.fromEntries(
      Object.entries(payload).filter(([_, v]) => v !== undefined)
    );

    const response = await axios.put(
      `${ROLE_BASE_URL}/update/${role_id}`,
      filteredPayload,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Role updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🗑️ DELETE - Delete role by ID
export const deleteRole = async (
  role_id: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${ROLE_BASE_URL}/${role_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Role deleted successfully");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};
