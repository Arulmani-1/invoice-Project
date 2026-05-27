import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const USER_BASE_URL = `${API_BASE_PATH}/api/v1/users`;

const USER_IMAGE_URL = `${API_BASE_PATH}/api/v1/usersgetbyid/image`;

const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

export interface UserResponse {
  username: string;
  email: string;
  role_id: number;
  phone_no: string;
  is_active: boolean;
  user_id: number;
  profile: string;
  role: {
    role_name: string;
  };
}

export interface RegisterSelfParams {
  username: string;
  email: string;
  phone_no: string;
  profile?: string;
  new_password1: string;
  new_password2: string;
  current_password: string;
}

export async function registerSelf(
  params: RegisterSelfParams,
  token: string | null
): Promise<UserResponse> {
  try {
    const formData = new FormData();
    formData.append("username", params.username);
    formData.append("email", params.email);
    formData.append("phone_no", params.phone_no);
    formData.append("new_password1", params.new_password1);
    formData.append("new_password2", params.new_password2);
    formData.append("current_password", params.current_password);

    if (params.profile) {
      formData.append("profile", params.profile);
    }

    const response = await axios.put<UserResponse>(
      `${USER_BASE_URL}/register/self`,
      formData,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "multipart/form-data",
          accept: "application/json",
        },
      }
    );

    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
}

export async function getCurrentUser(token: string): Promise<UserResponse> {
  try {
    const response = await axios.get<UserResponse>(`${USER_BASE_URL}/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
      },
    });

    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
}

export const getUserProfileImage = async (
  userId: number,
  token: string
): Promise<Blob> => {
  try {
    const response = await axios.get(`${USER_IMAGE_URL}/${userId}`, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      responseType: "blob", // important for image data
    });

    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/**
 * Utility function to convert the image Blob to a usable object URL.
 * @param blob Image Blob
 * @returns A string URL that can be used as an image src
 */
export const blobToImageUrl = (blob: Blob): string => {
  return URL.createObjectURL(blob);
};
