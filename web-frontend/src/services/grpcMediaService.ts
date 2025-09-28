import {
  MediaResponse,
  MediaListRequest,
  MediaListResponse,
  MediaDeleteRequest,
  MediaDeleteResponse,
  MediaSubscriptionRequest,
  MediaUpdateEvent,
  EventType,
} from "../proto/mediaService";

// gRPC-Web client for MediaUploadService
// Note: This requires a gRPC-Web proxy (like envoy) to bridge HTTP/2 gRPC to HTTP/1.1
export class MediaGrpcClient {
  private baseUrl: string;

  constructor(baseUrl: string = "http://localhost:8080") {
    this.baseUrl = baseUrl;
  }

  // Streaming file upload using chunks
  async uploadMediaStream(
    file: File,
    options: {
      deviceId?: string;
      deviceType?: "android" | "ios";
      onProgress?: (progress: number) => void;
    } = {}
  ): Promise<MediaResponse> {
    // Since browsers don't support bidirectional streaming well,
    // we'll implement this as a fallback to HTTP upload
    // In a full implementation, this would use gRPC-Web streaming

    // For now, fallback to HTTP upload with chunking simulation
    // In a full implementation, this would use gRPC-Web streaming
    const formData = new FormData();
    formData.append("file", file);
    if (options.deviceId) formData.append("deviceId", options.deviceId);
    if (options.deviceType) formData.append("deviceType", options.deviceType);

    try {
      const response = await fetch(`${this.baseUrl}/api/media/upload`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      const result = await response.json();

      // Simulate progress callback
      if (options.onProgress) {
        options.onProgress(100);
      }

      return {
        id: result.result.id,
        filename: result.result.filename,
        url: result.result.url,
        success: result.success,
        message: result.message,
      };
    } catch (error) {
      console.error("gRPC upload failed:", error);
      throw error;
    }
  }

  // Get media list
  async getMediaList(request: MediaListRequest): Promise<MediaListResponse> {
    try {
      const url = new URL(`${this.baseUrl}/api/media`);
      url.searchParams.set("offset", request.offset.toString());
      url.searchParams.set("limit", request.limit.toString());

      const response = await fetch(url.toString());

      if (!response.ok) {
        throw new Error(`Get media list failed: ${response.statusText}`);
      }

      const result = await response.json();

      return {
        items: result.result.items.map((item: any) => ({
          id: item.id,
          filename: item.filename,
          mimetype: item.mimetype || "application/octet-stream",
          size: item.size || 0,
          url: item.url,
          created_at: item.createdAt
            ? new Date(item.createdAt).getTime()
            : Date.now(),
          originalFilename: item.originalFilename,
          deviceId: item.deviceId,
          deviceType: item.deviceType,
          checksum: item.checksum,
          createdAt: item.createdAt,
        })),
        total: result.result.total,
      };
    } catch (error) {
      console.error("gRPC get media list failed:", error);
      throw error;
    }
  }

  // Delete media
  async deleteMedia(request: MediaDeleteRequest): Promise<MediaDeleteResponse> {
    try {
      const response = await fetch(`${this.baseUrl}/api/media/${request.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(`Delete media failed: ${response.statusText}`);
      }

      const result = await response.json();

      return {
        success: true,
        message: result.message || "Media deleted successfully",
      };
    } catch (error) {
      console.error("gRPC delete media failed:", error);
      throw error;
    }
  }

  // Subscribe to real-time updates
  subscribeToUpdates(
    request: MediaSubscriptionRequest,
    onEvent: (event: MediaUpdateEvent) => void,
    onError: (error: Error) => void = console.error,
    onComplete: () => void = () => {}
  ): () => void {
    // For gRPC-Web streaming, we would use Server-Sent Events or WebSockets
    // For now, using the existing SSE endpoint
    const url = new URL(`${this.baseUrl}/api/media/events`);
    url.searchParams.set("deviceId", request.deviceId);
    url.searchParams.set("deviceType", request.deviceType);

    const eventSource = new EventSource(url.toString());

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Convert HTTP SSE format to gRPC format
        const grpcEvent: MediaUpdateEvent = {
          type: this.mapEventType(data.type),
          item: data.item
            ? {
                id: data.item.id,
                filename: data.item.filename,
                mimetype: data.item.mimetype || "application/octet-stream",
                size: data.item.size || 0,
                url: data.item.url,
                created_at: data.item.createdAt
                  ? new Date(data.item.createdAt).getTime()
                  : Date.now(),
                originalFilename: data.item.originalFilename,
                deviceId: data.item.deviceId,
                deviceType: data.item.deviceType,
                checksum: data.item.checksum,
                createdAt: data.item.createdAt,
              }
            : undefined,
          timestamp: data.timestamp || Date.now(),
          deviceId: data.deviceId,
          deviceType: data.deviceType,
        };

        onEvent(grpcEvent);
      } catch (error) {
        onError(new Error(`Failed to parse SSE event: ${error}`));
      }
    };

    eventSource.onerror = () => {
      onError(new Error("SSE connection error"));
    };

    eventSource.onopen = () => {
      console.log("📡 gRPC-Web subscription established via SSE");
    };

    // Return unsubscribe function
    return () => {
      eventSource.close();
      onComplete();
    };
  }

  // Download media file as stream
  async downloadMediaStream(
    fileId: string,
    onChunk: (chunk: Uint8Array) => void,
    onComplete: () => void = () => {},
    onError: (error: Error) => void = console.error
  ): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl}/api/media/${fileId}`);

      if (!response.ok) {
        throw new Error(`Download failed: ${response.statusText}`);
      }

      if (!response.body) {
        throw new Error("No response body for download");
      }

      const reader = response.body.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();

          if (done) {
            onComplete();
            break;
          }

          onChunk(value);
        }
      } finally {
        reader.releaseLock();
      }
    } catch (error) {
      onError(error instanceof Error ? error : new Error("Download failed"));
    }
  }

  private mapEventType(httpEventType: string): EventType {
    switch (httpEventType) {
      case "MEDIA_ADDED":
        return EventType.MEDIA_ADDED;
      case "MEDIA_DELETED":
        return EventType.MEDIA_DELETED;
      case "MEDIA_UPDATED":
        return EventType.MEDIA_UPDATED;
      case "MEDIA_LIST_REFRESHED":
        return EventType.MEDIA_LIST_REFRESHED;
      default:
        return EventType.MEDIA_ADDED;
    }
  }
}

// Singleton instance for the application
export const mediaGrpcClient = new MediaGrpcClient(
  "https://b7d241eb1980.ngrok-free.app"
);
