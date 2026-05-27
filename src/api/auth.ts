import axios from "axios";
import { API_BASE_PATH } from "../environment";
import { toast } from "sonner";

const AUTH_BASE_URL = `${API_BASE_PATH}/api/v1/auth`;

const FORGOT_PASSWORD_URL = `${API_BASE_PATH}/api/v1/auth/forgot-password`;

// ========== Types ==========

// 🧾 Login Request Payload
export interface LoginRequest {
  username: string;
  password: string;
  remember_me: boolean;
}

// 📥 Login Response Payload
export interface LoginResponse {
  access_token: string;
  token_type: string | null;
}

export interface ForgotPasswordResponse {
  message: string;
}

// ====== Error Extractor ======
const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "Login failed. Please try again.";
};

// ========== API Call ==========

// 🔐 POST - User Login
export const loginUser = async (data: LoginRequest): Promise<LoginResponse> => {
  try {
    const params = new URLSearchParams();
    params.append("grant_type", "password");
    params.append("username", data.username);
    params.append("password", data.password);
    params.append("scope", "");
    params.append("client_id", "string");
    params.append("client_secret", "********"); // backend ignores, just placeholder

    const response = await axios.post<LoginResponse>(
      `${AUTH_BASE_URL}/login?remember_me=${data.remember_me}`,
      params,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};



export const sendForgotPassword = async (
  email: string
): Promise<ForgotPasswordResponse | null> => {
  try {
    const formData = new URLSearchParams();
    formData.append("email", email);

    const response = await axios.post<ForgotPasswordResponse>(
      FORGOT_PASSWORD_URL,
      formData, // x-www-form-urlencoded body
      {
        headers: {
          Accept: "application/json",
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );

    return response.data;
  } catch (error: any) {
    console.error("Forgot password error:", error);

    if (error.response) {
      throw new Error(error.response.data?.message || "API Error");
    } else {
      throw new Error("Network error.");
    }
  }
};