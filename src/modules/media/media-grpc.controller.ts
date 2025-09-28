import { Controller, Logger } from "@nestjs/common";
import { GrpcMethod, GrpcStreamMethod } from "@nestjs/microservices";
import { Observable, Subject } from "rxjs";

import { MediaService } from "./media.service";
import {
  RealtimeMediaService,
  MediaUpdateEvent,
} from "./realtime-media.service";

export interface MediaChunk {
  info?: {
    filename: string;
    mimetype: string;
    size: number;
    deviceId?: string;
    deviceType?: string;
    metadata?: string;
  };
  chunk?: Buffer;
}

export interface MediaResponse {
  id: string;
  filename: string;
  url: string;
  success: boolean;
  message: string;
}

export interface MediaListRequest {
  offset?: number;
  limit?: number;
  deviceId?: string;
  deviceType?: string;
}

export interface MediaListResponse {
  items: Array<{
    id: string;
    filename: string;
    mimetype: string;
    size: number;
    url: string;
    createdAt: number;
    deviceId?: string;
    deviceType?: string;
  }>;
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
  deviceId?: string;
  deviceType?: string;
}

@Controller()
export class MediaGrpcController {
  private readonly logger = new Logger(MediaGrpcController.name);

  constructor(
    private readonly mediaService: MediaService,
    private readonly realtimeMediaService: RealtimeMediaService
  ) {}

  @GrpcStreamMethod("MediaUploadService", "UploadMedia")
  uploadMedia(data: Observable<MediaChunk>): Observable<MediaResponse> {
    const subject = new Subject<MediaResponse>();
    let mediaInfo: MediaChunk["info"] = null;
    const chunks: Buffer[] = [];

    data.subscribe({
      next: (chunk: MediaChunk) => {
        if (chunk.info) {
          mediaInfo = chunk.info;
          this.logger.debug(`Received media info: ${mediaInfo.filename}`);
        } else if (chunk.chunk) {
          chunks.push(chunk.chunk);
          this.logger.debug(`Received chunk: ${chunk.chunk.length} bytes`);
        }
      },
      complete: async () => {
        try {
          if (!mediaInfo) {
            throw new Error("No media info received");
          }

          const fileBuffer = Buffer.concat(chunks);
          const uploadDto = {
            filename: mediaInfo.filename,
            mimetype: mediaInfo.mimetype,
            size: mediaInfo.size,
            deviceId: mediaInfo.deviceId,
            deviceType: mediaInfo.deviceType,
            metadata: mediaInfo.metadata,
          };

          const result = await this.mediaService.uploadMedia(
            uploadDto,
            fileBuffer
          );

          // Broadcast real-time update
          this.realtimeMediaService.broadcastMediaAdded({
            id: result.id,
            filename: result.filename,
            originalFilename: result.filename,
            mimetype: result.mimetype || mediaInfo.mimetype,
            size: result.size || mediaInfo.size,
            url: result.url,
            createdAt: new Date().toISOString(),
            deviceId: mediaInfo.deviceId,
            deviceType: mediaInfo.deviceType,
          });

          subject.next({
            id: result.id,
            filename: result.filename,
            url: result.url,
            success: true,
            message: "Upload successful",
          });

          subject.complete();
        } catch (error) {
          this.logger.error(`Upload failed: ${error.message}`, error.stack);
          subject.error(error);
        }
      },
      error: (error) => {
        this.logger.error(`Upload stream error: ${error.message}`, error.stack);
        subject.error(error);
      },
    });

    return subject.asObservable();
  }

  @GrpcMethod("MediaUploadService", "GetMediaList")
  async getMediaList(request: MediaListRequest): Promise<MediaListResponse> {
    try {
      const listDto = {
        offset: request.offset || 0,
        limit: request.limit || 20,
        deviceId: request.deviceId,
        deviceType: request.deviceType,
      };

      const result = await this.mediaService.getMediaList(listDto);

      return {
        items: result.items.map((item) => ({
          id: item.id,
          filename: item.filename,
          mimetype: item.mimetype,
          size: item.size,
          url: item.url,
          createdAt: item.createdAt.getTime(),
          deviceId: item.deviceId,
          deviceType: item.deviceType,
        })),
        total: result.total,
      };
    } catch (error) {
      this.logger.error(`Get media list failed: ${error.message}`, error.stack);
      throw error;
    }
  }

  @GrpcStreamMethod("MediaUploadService", "GetMediaFile")
  getMediaFile(data: Observable<MediaFileRequest>): Observable<MediaChunk> {
    const subject = new Subject<MediaChunk>();

    data.subscribe({
      next: async (request: MediaFileRequest) => {
        try {
          const { filePath } = await this.mediaService.getMediaFile(request.id);
          const fs = require("fs");
          const chunkSize = 64 * 1024; // 64KB chunks

          const readStream = fs.createReadStream(filePath, {
            highWaterMark: chunkSize,
          });

          readStream.on("data", (chunk: Buffer) => {
            subject.next({ chunk });
          });

          readStream.on("end", () => {
            subject.complete();
          });

          readStream.on("error", (error) => {
            this.logger.error(`File read error: ${error.message}`, error.stack);
            subject.error(error);
          });
        } catch (error) {
          this.logger.error(
            `Get media file failed: ${error.message}`,
            error.stack
          );
          subject.error(error);
        }
      },
      error: (error) => {
        this.logger.error(
          `Get media file stream error: ${error.message}`,
          error.stack
        );
        subject.error(error);
      },
    });

    return subject.asObservable();
  }

  @GrpcMethod("MediaUploadService", "DeleteMedia")
  async deleteMedia(request: MediaDeleteRequest): Promise<MediaDeleteResponse> {
    try {
      const mediaItem = await this.mediaService.getMediaById(request.id);
      await this.mediaService.deleteMedia(request.id);

      // Broadcast real-time update
      this.realtimeMediaService.broadcastMediaDeleted({
        id: mediaItem.id,
        filename: mediaItem.filename,
        originalFilename: mediaItem.originalFilename,
        mimetype: mediaItem.mimetype,
        size: mediaItem.size,
        url: `/api/media/${mediaItem.id}`,
        createdAt: mediaItem.createdAt.toISOString(),
        deviceId: mediaItem.deviceId,
        deviceType: mediaItem.deviceType,
        checksum: mediaItem.checksum,
      });

      return {
        success: true,
        message: "Media deleted successfully",
      };
    } catch (error) {
      this.logger.error(`Delete media failed: ${error.message}`, error.stack);
      return {
        success: false,
        message: error.message || "Failed to delete media",
      };
    }
  }

  @GrpcStreamMethod("MediaUploadService", "SubscribeToUpdates")
  subscribeToUpdates(
    data: Observable<MediaSubscriptionRequest>
  ): Observable<MediaUpdateEvent> {
    const subject = new Subject<MediaUpdateEvent>();

    data.subscribe({
      next: (request: MediaSubscriptionRequest) => {
        this.logger.debug(
          `New subscription request from device: ${request.deviceId}, type: ${request.deviceType}`
        );

        // Subscribe to real-time updates
        const subscription = this.realtimeMediaService.subscribe(
          request.deviceId,
          request.deviceType
        );

        subscription.subscribe({
          next: (event: MediaUpdateEvent) => {
            subject.next(event);
          },
          error: (error) => {
            this.logger.error(
              `Subscription error: ${error.message}`,
              error.stack
            );
            subject.error(error);
          },
          complete: () => {
            this.logger.debug("Subscription completed");
            subject.complete();
          },
        });
      },
      error: (error) => {
        this.logger.error(
          `Subscription stream error: ${error.message}`,
          error.stack
        );
        subject.error(error);
      },
      complete: () => {
        this.logger.debug("Subscription stream completed");
      },
    });

    return subject.asObservable();
  }
}
