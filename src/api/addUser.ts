import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const USERS_BASE_URL = `${API_BASE_PATH}/api/v1/users`;
const AUTH_BASE_URL = `${API_BASE_PATH}/api/v1/auth`;
const USERS_IMAGE_URL = `${API_BASE_PATH}/api/v1/usersgetbyid/image`; 

// ========== Types ==========

// 📝 POST payload (Register user)
export interface AddUserRequest {
  username: string;
  password: string;
  email?: string | null;
  phone_no?: string | null;
  role_id?: number | null;
  profile?: File | string | null; // <-- added profile for file upload
}

// 📥 Response record (for GET/POST/PUT)
export interface UserRecord {
  user_id: number;
  username: string;
  email: string | null;
  phone_no: string | null;
  role_id: number | null;
  is_active: boolean;
  profile?: string | null;
  role?: {
    role_name: string;
  };
}

// 🔁 PUT payload (for update)
export interface UserUpdate {
  user_id: number;
  username?: string;
  email?: string | null;
  phone_no?: string | null;
  role_id?: number | null;
  password?: string;
}

// 📊 List response
export interface UserListResponse {
  users: UserRecord[];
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

// 🌟 POST - Register new user (supports file upload)
export const addUser = async (
  data: AddUserRequest,
  token: string | null
): Promise<UserRecord> => {
  try {
    const formData = new FormData();
    formData.append("username", data.username);
    formData.append("password", data.password);

    if (data.email) formData.append("email", data.email);
    if (data.phone_no) formData.append("phone_no", data.phone_no);
    if (data.role_id !== null && data.role_id !== undefined)
      formData.append("role_id", String(data.role_id));

    // ✅ Handle both File or string for profile
    if (data.profile instanceof File) {
      formData.append("profile", data.profile);
    } else if (typeof data.profile === "string") {
      formData.append("profile", data.profile);
    }

    const response = await axios.post(`${AUTH_BASE_URL}/register`, formData, {
      headers: {
        accept: "application/json",
        "Content-Type": "multipart/form-data",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("User registered successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🧾 GET - List all users
export const getUsers = async (
  token: string | null,
  skip?: number,
  limit?: number
): Promise<UserListResponse> => {
  try {
    const params = new URLSearchParams();
    if (skip !== undefined) params.append("skip", skip.toString());
    if (limit !== undefined) params.append("limit", limit.toString());

    const response = await axios.get(
      `${USERS_BASE_URL}/all?${params.toString()}`,
      {
        headers: {
          accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return {
      users: response.data,
      total: response.data?.length ?? 0,
    };
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🔍 GET - Get user by ID
export const getUserById = async (
  user_id: number,
  token: string | null
): Promise<UserRecord> => {
  try {
    const response = await axios.get(`${USERS_BASE_URL}/${user_id}`, {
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

// 🙋‍♂️ GET - Get logged-in user (me)
export const getCurrentUser = async (
  token: string | null
): Promise<UserRecord> => {
  try {
    const response = await axios.get(`${USERS_BASE_URL}/me`, {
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

// ✏️ PUT - Update existing user
export const updateUser = async (
  data: UserUpdate,
  token: string | null
): Promise<UserRecord> => {
  try {
    const { user_id, ...payload } = data;

    const filteredPayload = Object.fromEntries(
      Object.entries(payload).filter(([_, v]) => v !== undefined)
    );

    const response = await axios.put(
      `${USERS_BASE_URL}/${user_id}`,
      filteredPayload,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("User updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🗑️ DELETE - Delete user by ID
export const deleteUser = async (
  user_id: number,
  token: string | null
): Promise<void> => {
  try {
    await axios.delete(`${USERS_BASE_URL}/${user_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    toast.success("User deleted successfully");
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

// 🖼️ GET - Fetch user profile image by user_id
export const getUserProfileImage = async (
  user_id: number,
  token: string | null
): Promise<string> => {
  try {
    const response = await axios.get(`${USERS_IMAGE_URL}/${user_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      responseType: "blob", // ✅ fetch as binary image data
    });

    // Convert blob → previewable image URL
    const imageUrl = URL.createObjectURL(response.data);
    return imageUrl;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};
