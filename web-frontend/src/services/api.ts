import axios, { AxiosProgressEvent } from "axios";
import {
  MediaListResponse,
  MediaUploadResponse,
  ApiResponse,
  PaginationParams,
} from "../types/media";

// Use ngrok URL or localhost based on environment
const API_BASE_URL =
  (import.meta as any).env?.VITE_API_URL ||
  "https://b7d241eb1980.ngrok-free.app";

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds for large file uploads
  headers: {
    "ngrok-skip-browser-warning": "true", // Skip ngrok browser warning
  },
});

export interface UploadOptions {
  deviceId?: string;
  deviceType?: "android" | "ios";
  onProgress?: (progressEvent: AxiosProgressEvent) => void;
}

export class MediaService {
  static async uploadMedia(
    file: File,
    options: UploadOptions = {}
  ): Promise<MediaUploadResponse> {
    const formData = new FormData();
    formData.append("file", file);

    if (options.deviceId) {
      formData.append("deviceId", options.deviceId);
    }

    if (options.deviceType) {
      formData.append("deviceType", options.deviceType);
    }

    const response = await api.post<ApiResponse<MediaUploadResponse>>(
      "/api/media/upload",
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: options.onProgress,
      }
    );

    return response.data.result;
  }

  static async getMediaList(
    params: PaginationParams & {
      deviceId?: string;
      deviceType?: string;
    } = { offset: 0, limit: 20 }
  ): Promise<MediaListResponse> {
    const response = await api.get<ApiResponse<MediaListResponse>>(
      "/api/media",
      {
        params,
      }
    );

    return response.data.result;
  }

  static async deleteMedia(id: string): Promise<void> {
    await api.delete(`/api/media/${id}`);
  }

  static getDownloadUrl(id: string): string {
    return `${API_BASE_URL}/api/media/${id}`;
  }

  static async downloadMedia(id: string): Promise<Blob> {
    const response = await api.get(`/api/media/${id}`, {
      responseType: "blob",
    });

    return response.data;
  }

  static async healthCheck(): Promise<any> {
    const response = await api.get("/health");
    return response.data;
  }
}

export default MediaService;
