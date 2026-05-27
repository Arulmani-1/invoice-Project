// src/api/authApi.ts
import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const AUTH_BASE_URL = `${API_BASE_PATH}/api/v1/auth`;


const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

export interface ResetPasswordResponse {
  message: string;
}

export async function resetPassword(token: string, newPassword: string): Promise<ResetPasswordResponse> {
  const formData = new URLSearchParams();
  formData.append("token", token);
  formData.append("new_password", newPassword);

  try {
    const response = await axios.post<ResetPasswordResponse>(
      `${AUTH_BASE_URL}/reset-password`,
      formData,
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
        },
      }
    );
    toast.success("Password created successfully");
    return response.data;
  }  catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
}
