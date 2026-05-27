import axios from "axios";
import { API_BASE_PATH } from "../environment"; 

// ==========================
// 📌 API URL
// ==========================
const SOCKET_TEST_URL = `${API_BASE_PATH}/api/v1/socket/test/public`;

const SOCKET_PRIVATE_URL = `${API_BASE_PATH}/api/v1/socket/test/private`;

const CHAT_PUBLIC_URL = `${API_BASE_PATH}/api/v1/socket/chat/public`;

const CHAT_SELF_URL = `${API_BASE_PATH}/api/v1/socket/chat/self`;


// ==========================
// 📌 Response Types
// ==========================
export interface SocketTestResponse {
  sent: boolean;
  data: {
    sender: string;
    message: string;
  };
}


export interface SocketPrivateResponse {
  sent: boolean;
  data: {
    sender: string;
    receiver: string;
    message: string;
  };
}


export interface PublicChatRecord {
  id: number;
  receiver_id: number | null;
  is_public: boolean;
  updated_at: string | null;
  sender_id: number;
  message: string;
  created_at: string;
}

export interface SelfChatRecord {
  id: number;
  receiver_id: number | null;
  is_public: boolean;
  updated_at: string | null;
  sender_id: number;
  message: string;
  created_at: string;
}

// ==========================
// 📌 API FUNCTION
// ==========================
export const sendPublicSocketMessage = async (
  token: string | null,
  message: string
): Promise<SocketTestResponse | null> => {
  try {
    const response = await axios.post<SocketTestResponse>(
      `${SOCKET_TEST_URL}?message=${encodeURIComponent(message)}`,
      {}, // <-- empty body same as your curl -d ''
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error: any) {
    console.error("Error sending public socket message:", error);

    if (error.response) {
      console.log("API Error:", error.response.data);
      throw new Error(error.response.data?.message || "API Error");
    } else {
      throw new Error("Network error.");
    }
  }
};


export const sendPrivateSocketMessage = async (
  token: string | null,
  receiverEmail: string,
  message: string
): Promise<SocketPrivateResponse | null> => {
  try {
    const url = `${SOCKET_PRIVATE_URL}?receiver_email=${encodeURIComponent(
      receiverEmail
    )}&message=${encodeURIComponent(message)}`;

    const response = await axios.post<SocketPrivateResponse>(
      url,
      {}, // empty body just like `-d ''`
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error: any) {
    console.error("Error sending private socket message:", error);

    if (error.response) {
      console.log("API Error:", error.response.data);
      throw new Error(error.response.data?.message || "API Error");
    } else {
      throw new Error("Network error.");
    }
  }
};


export const getPublicChatHistory = async (
  token: string | null,
  month: number,
  year: number
): Promise<PublicChatRecord[] | null> => {
  try {
    const response = await axios.get<PublicChatRecord[]>(
      `${CHAT_PUBLIC_URL}?month=${month}&year=${year}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error: any) {
    console.error("Error fetching public chat history:", error);

    if (error.response) {
      throw new Error(error.response.data?.message || "API Error");
    } else {
      throw new Error("Network error.");
    }
  }
};


export const getSelfChatHistory = async (
  token: string | null,
  month: number,
  year: number
): Promise<SelfChatRecord[] | null> => {
  try {
    const response = await axios.get<SelfChatRecord[]>(
      `${CHAT_SELF_URL}?month=${month}&year=${year}`,
      {
        headers: {
          Accept: "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    return response.data;
  } catch (error: any) {
    console.error("Error fetching self chat history:", error);

    if (error.response) {
      throw new Error(error.response.data?.message || "API Error");
    } else {
      throw new Error("Network error.");
    }
  }
};