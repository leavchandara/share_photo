import { MediaService as HttpMediaService } from "./api";
import { mediaGrpcClient } from "./grpcMediaService";
import { MediaItem } from "../types/media";

export type MediaProtocol = "http" | "grpc";

export interface MediaServiceConfig {
  protocol: MediaProtocol;
  preferStreaming?: boolean; // Use streaming for uploads/downloads when available
}

// Unified Media Service that can switch between HTTP and gRPC protocols
export class HybridMediaService {
  private config: MediaServiceConfig;

  constructor(config: MediaServiceConfig = { protocol: "http" }) {
    this.config = config;
  }

  setProtocol(protocol: MediaProtocol) {
    this.config.protocol = protocol;
    console.log(`📡 Switched to ${protocol.toUpperCase()} protocol`);
  }

  enableStreaming(enabled: boolean = true) {
    this.config.preferStreaming = enabled;
  }

  async uploadMedia(
    file: File,
    options: {
      deviceId?: string;
      deviceType?: "android" | "ios";
      onProgress?: (progressEvent: any) => void;
    } = {}
  ): Promise<any> {
    if (this.config.protocol === "grpc" && this.config.preferStreaming) {
      console.log("🚀 Using gRPC streaming upload");
      return await mediaGrpcClient.uploadMediaStream(file, options);
    } else {
      console.log("📤 Using HTTP upload");
      return await HttpMediaService.uploadMedia(file, options);
    }
  }

  async getMediaList(
    params: {
      offset?: number;
      limit?: number;
      page?: number;
    } = {}
  ): Promise<{ items: MediaItem[]; total: number }> {
    if (this.config.protocol === "grpc") {
      console.log("📋 Using gRPC getMediaList");
      const offset =
        params.offset ??
        (params.page ? (params.page - 1) * (params.limit || 20) : 0);
      const limit = params.limit || 20;

      const result = await mediaGrpcClient.getMediaList({ offset, limit });

      // Convert gRPC response to match HTTP format
      return {
        items: result.items.map((item) => ({
          id: item.id,
          filename: item.filename,
          originalFilename: item.originalFilename || item.filename,
          mimetype: item.mimetype,
          size: item.size,
          url: item.url,
          createdAt: item.createdAt || new Date(item.created_at).toISOString(),
          deviceId: item.deviceId,
          deviceType: item.deviceType as "android" | "ios" | undefined,
          checksum: item.checksum || "",
        })),
        total: result.total,
      };
    } else {
      console.log("📋 Using HTTP getMediaList");
      return await HttpMediaService.getMediaList(params);
    }
  }

  async deleteMedia(id: string): Promise<void> {
    if (this.config.protocol === "grpc") {
      console.log("🗑️ Using gRPC deleteMedia");
      await mediaGrpcClient.deleteMedia({ id });
    } else {
      console.log("🗑️ Using HTTP deleteMedia");
      await HttpMediaService.deleteMedia(id);
    }
  }

  // Subscribe to real-time updates (works with both protocols)
  subscribeToUpdates(
    deviceId: string,
    deviceType: "android" | "ios",
    onEvent: (event: any) => void,
    onError: (error: Error) => void = console.error
  ): () => void {
    if (this.config.protocol === "grpc") {
      console.log("📡 Using gRPC subscription");
      return mediaGrpcClient.subscribeToUpdates(
        { deviceId, deviceType },
        onEvent,
        onError
      );
    } else {
      console.log("📡 Using HTTP SSE subscription");
      // Fall back to existing HTTP SSE implementation
      // This would integrate with your existing realtimeMedia service
      return () => {}; // Placeholder
    }
  }

  // Download with streaming support
  async downloadMedia(
    id: string,
    options: {
      useStreaming?: boolean;
      onProgress?: (progress: number) => void;
    } = {}
  ): Promise<Blob | void> {
    if (this.config.protocol === "grpc" && options.useStreaming) {
      console.log("⬇️ Using gRPC streaming download");

      const chunks: Uint8Array[] = [];
      let totalSize = 0;

      return new Promise((resolve, reject) => {
        mediaGrpcClient.downloadMediaStream(
          id,
          (chunk) => {
            chunks.push(chunk);
            totalSize += chunk.length;

            if (options.onProgress) {
              // We can't calculate exact progress without knowing total file size
              // This is a limitation of streaming downloads
              options.onProgress(Math.min(totalSize / (1024 * 1024), 100)); // Rough estimate
            }
          },
          () => {
            // Combine all chunks into a blob
            const blob = new Blob(chunks as BlobPart[]);
            resolve(blob);
          },
          reject
        );
      });
    } else {
      console.log("⬇️ Using HTTP download");
      // Use regular HTTP download
      const response = await fetch(
        `https://b7d241eb1980.ngrok-free.app/api/media/${id}`
      );
      if (!response.ok) throw new Error("Download failed");
      return await response.blob();
    }
  }

  // Get current protocol info
  getProtocolInfo(): { protocol: MediaProtocol; features: string[] } {
    const features: string[] = [];

    if (this.config.protocol === "grpc") {
      features.push(
        "Streaming uploads",
        "Streaming downloads",
        "Efficient binary transfer"
      );
    } else {
      features.push("HTTP REST API", "Browser compatible", "Simple requests");
    }

    return {
      protocol: this.config.protocol,
      features,
    };
  }
}

// Create singleton instances
export const hybridMediaService = new HybridMediaService({ protocol: "http" });

// Export convenience functions for both protocols
export const MediaServiceHTTP = {
  uploadMedia: (file: File, options: any) => {
    hybridMediaService.setProtocol("http");
    return hybridMediaService.uploadMedia(file, options);
  },
  getMediaList: (params: any) => {
    hybridMediaService.setProtocol("http");
    return hybridMediaService.getMediaList(params);
  },
  deleteMedia: (id: string) => {
    hybridMediaService.setProtocol("http");
    return hybridMediaService.deleteMedia(id);
  },
};

export const MediaServiceGRPC = {
  uploadMedia: (file: File, options: any) => {
    hybridMediaService.setProtocol("grpc");
    hybridMediaService.enableStreaming(true);
    return hybridMediaService.uploadMedia(file, options);
  },
  getMediaList: (params: any) => {
    hybridMediaService.setProtocol("grpc");
    return hybridMediaService.getMediaList(params);
  },
  deleteMedia: (id: string) => {
    hybridMediaService.setProtocol("grpc");
    return hybridMediaService.deleteMedia(id);
  },
};
