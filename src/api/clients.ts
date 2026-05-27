// src/api/client.ts
import axios from "axios";
import { toast } from "sonner";
import { API_BASE_PATH } from "../environment";

const CLIENTS_BASE_URL = `${API_BASE_PATH}/api/v1/client`;

export interface ClientRequest {
  client_name: string | null;
  gst_number: string | null;
  contact_person: string | null;
  email: string;
  phone_number: number;
  address_line_1: string;
  address_line_2: string;
  city: string | null;
  state: string | null;
  pin_code: string | null;
  is_active: boolean;
}

export interface ClientUpdate {
  client_id: number;
  client_name: string | null;
  gst_number: string | null;
  contact_person: string | null;
  email: string;
  phone_number: number;
  address_line_1: string;
  address_line_2: string;
  city: string | null;
  state: string | null;
  pin_code: string | null;
  is_active: boolean;
}

export interface ClientRecord {
  client_id: number;
  client_name: string | null;
  gst_number: string;
  contact_person: string | null;
  email: string;
  phone_number: number;
  address_line_1: string;
  address_line_2: string;
  city: string | null;
  state: string | null;
  pin_code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at?: string;
}

export interface ClientListResponse {
  clients: ClientRecord[];
  total?: number;
}

const extractErrorMessage = (error: any) => {
  const detail = error?.response?.data?.detail;
  let details = error?.response?.data?.details;
  const message = error?.response?.data?.message;

  if (typeof details === "string") {
    details = details.replace(/^\d+\s*:\s*/, "");
  }

  return detail || details || message || "An unknown error occurred.";
};

/* POST – create */
export const postClient = async (
  data: ClientRequest,
  token: string | null
): Promise<ClientRecord> => {
  try {
    const response = await axios.post(`${CLIENTS_BASE_URL}/`, data, {
      headers: {
        accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
    });
    toast.success("Client created successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* GET – list all */
export const getClients = async (
  token: string | null,
  skip?: number,
  limit?: number
): Promise<ClientRecord[]> => {
  try {
    const params = new URLSearchParams();
    if (skip !== undefined) params.append("skip", skip.toString());
    if (limit !== undefined) params.append("limit", limit.toString());

    const response = await axios.get(
      `${CLIENTS_BASE_URL}/?${params.toString()}`,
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

/* GET – by id (client_id is number) */
export const getClientById = async (
  client_id: number,
  token: string | null
): Promise<ClientRecord> => {
  try {
    const response = await axios.get(`${CLIENTS_BASE_URL}/${client_id}`, {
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

/* PUT – update */
export const updateClient = async (
  data: ClientUpdate,
  token: string | null
): Promise<ClientRecord> => {
  try {
    const { client_id, ...payload } = data;

    const filteredPayload = Object.fromEntries(
      Object.entries(payload).filter(([_, v]) => v !== undefined)
    );

    const response = await axios.put(
      `${CLIENTS_BASE_URL}/${client_id}`,
      filteredPayload,
      {
        headers: {
          accept: "application/json",
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      }
    );

    toast.success("Client updated successfully");
    return response.data;
  } catch (error: any) {
    toast.error(extractErrorMessage(error));
    throw error;
  }
};

/* DELETE – by id */
export const deleteClient = async (
  client_id: number,
  token: string | null,
  showToast: boolean = true
): Promise<void> => {
  try {
    await axios.delete(`${CLIENTS_BASE_URL}/${client_id}`, {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    });

    if (showToast) toast.success("Client deleted successfully");
  } catch (error: any) {
    if (showToast) toast.error(extractErrorMessage(error));
    throw error;
  }
};
