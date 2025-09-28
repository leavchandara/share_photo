import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MulterModule } from "@nestjs/platform-express";
import { ConfigService } from "@nestjs/config";

import { MediaEntity } from "../../database/entities/media.entity";
import { MediaService } from "./media.service";
import { MediaController } from "./media.controller";
import { MediaGrpcController } from "./media-grpc.controller";
import { RealtimeMediaService } from "./realtime-media.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([MediaEntity]),
    MulterModule.registerAsync({
      useFactory: (configService: ConfigService) => ({
        limits: {
          fileSize: configService.get("MAX_FILE_SIZE") || 100 * 1024 * 1024, // 100MB default
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [MediaController, MediaGrpcController],
  providers: [MediaService, RealtimeMediaService],
  exports: [MediaService, RealtimeMediaService],
})
export class MediaModule {}
