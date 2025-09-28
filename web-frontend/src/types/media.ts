export interface MediaItem {
  id: string;
  filename: string;
  originalFilename?: string;
  mimetype: string;
  size: number;
  url: string;
  createdAt: string;
  deviceId?: string;
  deviceType?: "android" | "ios";
  checksum?: string;
}

export interface MediaListResponse {
  items: MediaItem[];
  total: number;
  page?: number;
  limit?: number;
}

export interface MediaUploadResponse {
  id: string;
  filename: string;
  originalFilename: string;
  url: string;
  success: boolean;
  message: string;
}

// Updated to match our standardized API response format
export interface ApiResponse<T> {
  success: boolean;
  result: T;
  message: string;
  error?: Record<string, any>;
}

export interface MediaFilters {
  deviceId?: string;
  deviceType?: "android" | "ios";
  startDate?: Date;
  endDate?: Date;
}

export interface PaginationParams {
  page?: number;
  limit?: number;
  offset?: number;
}
