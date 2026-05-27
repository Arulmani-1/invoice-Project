import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const MODULE_BASE_URL = `${API_BASE_PATH}/api/v1/Module`;

// ========== Types ==========

// 📝 POST payload - Create Module
export interface ModuleRequest {
  module_name: string;
}

// 🔁 PUT payload - Update Module
export interface ModuleUpdate {
  module_id: number;
  module_name: string;
}

// Permission structure inside module response
export interface ModulePermissionRecord {
  permission_id: number;
  user_id: number | null;
  export: boolean;
  allow_all: boolean;
  create: boolean;
  write: boolean;
  read: boolean;
  delete: boolean;
  user: any | null;
  role: {
    role_name: string;
  } | null;
}

// 📥 Response record
export interface ModuleRecord {
  module_id: number;
  module_name: string;
  created_at: string;
  permissions: ModulePermissionRecord[];
}

// 📊 List response
export interface ModuleListResponse {
  modules: ModuleRecord[];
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

// 🌟 POST - Create Module
export const createModule = async (
  data: ModuleRequest,
  token: string | null
): Promise<ModuleRecord> => {
  try {
    const response = await axios.post(`${MODULE_BASE_URL}/create`, data, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Module created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🧾 GET - List all modules
export const getModules = async (
  token: string | null
): Promise<ModuleListResponse> => {
  try {
    const response = await axios.get(`${MODULE_BASE_URL}/get_all`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    return {
      modules: response.data,
      total: response.data?.length ?? 0,
    };
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🔍 GET - Get module by ID
export const getModuleById = async (
  module_id: number,
  token: string | null
): Promise<ModuleRecord> => {
  try {
    const response = await axios.get(`${MODULE_BASE_URL}/get/${module_id}`, {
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

// 🔍 GET - Get module by name
export const getModuleByName = async (
  module_name: string,
  token: string | null
): Promise<ModuleRecord> => {
  try {
    const response = await axios.get(
      `${MODULE_BASE_URL}/get_by_name/${module_name}`,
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

// ✏️ PUT - Update module
export const updateModule = async (
  data: ModuleUpdate,
  token: string | null
): Promise<ModuleRecord> => {
  try {
    const { module_id, module_name } = data;

    const response = await axios.put(
      `${MODULE_BASE_URL}/update/${module_id}`,
      { module_name },
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Module updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🗑️ DELETE - Delete module
export const deleteModule = async (
  module_id: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${MODULE_BASE_URL}/delete/${module_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("Module deleted successfully");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};
