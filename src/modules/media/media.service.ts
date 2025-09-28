import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ConfigService } from "@nestjs/config";
import * as fs from "fs";
import * as path from "path";
import { v4 as uuidv4 } from "uuid";
import { createHash } from "crypto";

import { MediaEntity } from "../../database/entities/media.entity";
import {
  MediaUploadDto,
  MediaListDto,
  MediaResponseDto,
} from "./dto/media.dto";

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly uploadsDir: string;

  constructor(
    @InjectRepository(MediaEntity)
    private readonly mediaRepository: Repository<MediaEntity>,
    private readonly configService: ConfigService
  ) {
    this.uploadsDir = this.configService.get("UPLOADS_DIR") || "./uploads";
    this.ensureUploadsDirectory();
  }

  private ensureUploadsDirectory(): void {
    if (!fs.existsSync(this.uploadsDir)) {
      fs.mkdirSync(this.uploadsDir, { recursive: true });
      this.logger.log(`Created uploads directory: ${this.uploadsDir}`);
    }
  }

  async uploadMedia(
    uploadDto: MediaUploadDto,
    fileBuffer: Buffer
  ): Promise<MediaResponseDto> {
    try {
      this.logger.log(`Starting upload for file: ${uploadDto.filename}`);

      const mediaId = uuidv4();
      const fileExtension = path.extname(uploadDto.filename);
      const filename = `${mediaId}${fileExtension}`;
      const filePath = path.join(this.uploadsDir, filename);

      this.logger.log(`Generated file path: ${filePath}`);

      // Calculate checksum
      const checksum = createHash("md5").update(fileBuffer).digest("hex");
      this.logger.log(`Calculated checksum: ${checksum}`);

      // Save file to disk
      fs.writeFileSync(filePath, fileBuffer);
      this.logger.log(`File saved to disk: ${filePath}`);

      // Save metadata to database
      const mediaEntity = this.mediaRepository.create({
        id: mediaId,
        filename,
        originalFilename: uploadDto.filename,
        mimetype: uploadDto.mimetype,
        size: uploadDto.size,
        filePath,
        checksum,
        metadata: uploadDto.metadata,
        deviceId: uploadDto.deviceId,
        deviceType: uploadDto.deviceType,
      });

      this.logger.log(`Created media entity: ${JSON.stringify(mediaEntity)}`);

      const savedMedia = await this.mediaRepository.save(mediaEntity);
      this.logger.log(`Saved media to database: ${savedMedia.id}`);

      this.logger.log(`Media uploaded successfully: ${mediaId}`);

      return {
        id: savedMedia.id,
        filename: savedMedia.originalFilename,
        mimetype: savedMedia.mimetype,
        size: savedMedia.size,
        url: `/api/media/${savedMedia.id}`,
        createdAt: savedMedia.createdAt,
        deviceId: savedMedia.deviceId,
        deviceType: savedMedia.deviceType,
      };
    } catch (error) {
      this.logger.error(
        `Failed to upload media: ${error.message}`,
        error.stack
      );
      throw new InternalServerErrorException(
        `Failed to upload media: ${error.message}`
      );
    }
  }

  async getMediaList(
    listDto: MediaListDto
  ): Promise<{ items: MediaResponseDto[]; total: number }> {
    try {
      // Ensure we have default values
      const offset = listDto.offset || 0;
      const limit = listDto.limit || 20;

      this.logger.log(
        `Getting media list with offset: ${offset}, limit: ${limit}`
      );

      const queryBuilder = this.mediaRepository
        .createQueryBuilder("media")
        .where("media.isActive = :isActive", { isActive: true });

      if (listDto.deviceId) {
        queryBuilder.andWhere("media.deviceId = :deviceId", {
          deviceId: listDto.deviceId,
        });
      }

      if (listDto.deviceType) {
        queryBuilder.andWhere("media.deviceType = :deviceType", {
          deviceType: listDto.deviceType,
        });
      }

      const [items, total] = await queryBuilder
        .orderBy("media.createdAt", "DESC")
        .skip(offset)
        .take(limit)
        .getManyAndCount();

      this.logger.log(`Found ${items.length} items out of ${total} total`);

      return {
        items: items.map((item) => ({
          id: item.id,
          filename: item.originalFilename,
          mimetype: item.mimetype,
          size: item.size,
          url: `/api/media/${item.id}`,
          createdAt: item.createdAt,
          deviceId: item.deviceId,
          deviceType: item.deviceType,
        })),
        total,
      };
    } catch (error) {
      this.logger.error(
        `Failed to get media list: ${error.message}`,
        error.stack
      );

      // Return empty result instead of throwing error for debugging
      return {
        items: [],
        total: 0,
      };
    }
  }

  async getMediaById(id: string): Promise<MediaEntity> {
    const media = await this.mediaRepository.findOne({
      where: { id, isActive: true },
    });

    if (!media) {
      throw new NotFoundException("Media not found");
    }

    return media;
  }

  async getMediaFile(
    id: string
  ): Promise<{ filePath: string; mimetype: string; size: number }> {
    const media = await this.getMediaById(id);

    if (!fs.existsSync(media.filePath)) {
      this.logger.error(`File not found on disk: ${media.filePath}`);
      throw new NotFoundException("File not found");
    }

    return {
      filePath: media.filePath,
      mimetype: media.mimetype,
      size: media.size,
    };
  }

  async deleteMedia(id: string): Promise<void> {
    const media = await this.getMediaById(id);

    // Soft delete - mark as inactive
    await this.mediaRepository.update(id, { isActive: false });

    // Optionally delete physical file
    if (fs.existsSync(media.filePath)) {
      fs.unlinkSync(media.filePath);
    }

    this.logger.log(`Media deleted: ${id}`);
  }
}
