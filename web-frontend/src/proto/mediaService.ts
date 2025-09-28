// Generated TypeScript interfaces for MediaService proto
// This replaces the need for protoc generation in web environments

export enum EventType {
  MEDIA_ADDED = 0,
  MEDIA_DELETED = 1,
  MEDIA_UPDATED = 2,
  MEDIA_LIST_REFRESHED = 3,
}

export interface MediaInfo {
  filename: string;
  mimetype: string;
  size: number;
}

export interface MediaChunk {
  info?: MediaInfo;
  chunk?: Uint8Array;
}

export interface MediaResponse {
  id: string;
  filename: string;
  url: string;
  success: boolean;
  message: string;
}

export interface MediaListRequest {
  offset: number;
  limit: number;
}

export interface MediaItem {
  id: string;
  filename: string;
  mimetype: string;
  size: number;
  url: string;
  created_at: number;
  originalFilename?: string;
  deviceId?: string;
  deviceType?: string;
  checksum?: string;
  createdAt?: string; // For compatibility with existing code
}

export interface MediaListResponse {
  items: MediaItem[];
  total: number;
}

export interface MediaFileRequest {
  id: string;
}

export interface MediaDeleteRequest {
  id: string;
}

export interface MediaDeleteResponse {
  success: boolean;
  message: string;
}

export interface MediaSubscriptionRequest {
  deviceId: string;
  deviceType: string;
}

export interface MediaUpdateEvent {
  type: EventType;
  item?: MediaItem;
  timestamp: number;
  deviceId?: string;
  deviceType?: string;
}
