import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Query,
  Body,
  Res,
  UseInterceptors,
  UploadedFile,
  Logger,
  StreamableFile,
  BadRequestException,
  UseFilters,
  Sse,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiConsumes,
  ApiBody,
  ApiExcludeEndpoint,
} from "@nestjs/swagger";
import { Response } from "express";
import { createReadStream } from "fs";
import { Observable, interval, map } from "rxjs";

import { MediaService } from "./media.service";
import { RealtimeMediaService } from "./realtime-media.service";
import {
  MediaUploadDto,
  MediaUploadFormDto,
  MediaListDto,
  MediaResponseDto,
} from "./dto/media.dto";

@ApiTags("Media")
@Controller("api/media")
export class MediaController {
  private readonly logger = new Logger(MediaController.name);

  constructor(
    private readonly mediaService: MediaService,
    private readonly realtimeMediaService: RealtimeMediaService
  ) {}

  @Post("upload")
  @ApiOperation({ summary: "Upload media file" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({ type: MediaUploadFormDto })
  @ApiResponse({
    status: 201,
    description: "Media uploaded successfully",
    type: MediaResponseDto,
  })
  @UseInterceptors(FileInterceptor("file"))
  async uploadMedia(
    @UploadedFile() file: Express.Multer.File,
    @Body() formData: MediaUploadFormDto
  ): Promise<MediaResponseDto> {
    if (!file) {
      throw new BadRequestException("No file uploaded");
    }

    this.logger.log(
      `Uploading file: ${file.originalname}, size: ${file.size}, type: ${file.mimetype}`
    );

    // Create complete DTO with file metadata + form data
    const mediaDto: MediaUploadDto = {
      filename: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      deviceId: formData.deviceId,
      deviceType: formData.deviceType,
      metadata: formData.metadata,
    };

    const result = await this.mediaService.uploadMedia(mediaDto, file.buffer);

    this.logger.log(
      `📤 File uploaded successfully: ${result.id}, broadcasting real-time event...`
    );

    // Broadcast real-time update
    const mediaAddedItem = {
      id: result.id,
      filename: result.filename,
      originalFilename: result.filename,
      mimetype: result.mimetype || file.mimetype,
      size: result.size || file.size,
      url: result.url,
      createdAt: new Date().toISOString(), // Use ISO string format
      deviceId: formData.deviceId,
      deviceType: formData.deviceType,
    };

    this.logger.log(`📢 Broadcasting MEDIA_ADDED for item:`, mediaAddedItem);
    this.realtimeMediaService.broadcastMediaAdded(mediaAddedItem);

    this.logger.log(`✅ Real-time event broadcast completed for: ${result.id}`);

    return result;
  }

  @Get()
  @ApiOperation({ summary: "Get media list with pagination" })
  @ApiResponse({
    status: 200,
    description: "Media list retrieved successfully",
  })
  async getMediaList(@Query() listDto: MediaListDto) {
    return this.mediaService.getMediaList(listDto);
  }

  @Get("events")
  @ApiExcludeEndpoint()
  @Sse()
  mediaEvents(
    @Query("deviceId") deviceId?: string,
    @Query("deviceType") deviceType?: string,
    @Query("clientDeviceId") clientDeviceId?: string,
    @Query("clientDeviceType") clientDeviceType?: string
  ): Observable<any> {
    // Use client device info if provided, fallback to legacy deviceId/deviceType
    const subscriberDeviceId = clientDeviceId || deviceId;
    const subscriberDeviceType = clientDeviceType || deviceType;

    this.logger.log(
      `Setting up SSE for client device: ${subscriberDeviceId}/${subscriberDeviceType} (cross-device sync enabled)`
    );

    return new Observable((observer) => {
      // Subscribe to realtime media service without device filtering for cross-device sync
      const subscription = this.realtimeMediaService.subscribe(
        undefined, // No device filtering for cross-device sync
        undefined
      );

      subscription.subscribe({
        next: (event) => {
          this.logger.log(
            `📡 Sending SSE event: ${event.type} for item: ${event.item?.id} to client ${subscriberDeviceId}`
          );

          // Send as Server-Sent Event format
          observer.next({
            data: JSON.stringify({
              type: event.type,
              item: event.item,
              timestamp: event.timestamp,
              deviceId: event.deviceId,
              deviceType: event.deviceType,
            }),
          });
        },
        error: (error) => {
          this.logger.error("SSE subscription error:", error);
          observer.error(error);
        },
        complete: () => {
          observer.complete();
        },
      });

      // Cleanup function
      return () => {
        this.logger.log("SSE connection closed");
      };
    });
  }

  @Get(":id")
  @ApiOperation({ summary: "Serve media file" })
  @ApiResponse({ status: 200, description: "Media file served successfully" })
  @ApiExcludeEndpoint() // Exclude from transform interceptor
  async downloadMedia(
    @Param("id") id: string,
    @Res({ passthrough: true }) res: Response,
    @Query("download") download?: string
  ): Promise<StreamableFile> {
    const { filePath, mimetype, size } =
      await this.mediaService.getMediaFile(id);

    // Get media info for original filename
    const media = await this.mediaService.getMediaById(id);

    // Set appropriate headers for inline viewing vs download
    const headers: Record<string, string> = {
      "Content-Type": mimetype,
      "Content-Length": size.toString(),
      "Cache-Control": "public, max-age=31536000", // Cache for 1 year
    };

    // Only set attachment disposition if explicitly requested via ?download=true
    if (download === "true") {
      headers["Content-Disposition"] = `attachment; filename="${media.originalFilename}"`;
    } else {
      // For inline viewing (default behavior)
      headers["Content-Disposition"] = `inline; filename="${media.originalFilename}"`;
    }

    res.set(headers);

    const file = createReadStream(filePath);
    return new StreamableFile(file);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete media file" })
  @ApiResponse({ status: 200, description: "Media deleted successfully" })
  async deleteMedia(@Param("id") id: string) {
    // Get media info before deletion for real-time broadcast
    const mediaItem = await this.mediaService.getMediaById(id);

    this.logger.log(`🗑️ Deleting media item:`, mediaItem);

    await this.mediaService.deleteMedia(id);

    // Broadcast real-time update
    const mediaDeletedItem = {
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
    };

    this.logger.log(
      `📢 Broadcasting MEDIA_DELETED for item:`,
      mediaDeletedItem
    );
    this.realtimeMediaService.broadcastMediaDeleted(mediaDeletedItem);

    return { message: "Media deleted successfully" };
  }

  @Post("test-broadcast")
  @ApiExcludeEndpoint()
  async testBroadcast(
    @Body() body: { message?: string }
  ): Promise<{ success: boolean }> {
    this.logger.log("🧪 Test broadcast requested");

    // Broadcast a test event
    this.realtimeMediaService.broadcastEvent({
      type: "MEDIA_LIST_REFRESHED",
      deviceId: "test",
      deviceType: "web",
    });

    return { success: true };
  }
}
