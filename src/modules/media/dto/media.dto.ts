import { IsString, IsOptional, IsNumber, Min, Max } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";

// For internal use - full media data
export class MediaUploadDto {
  @ApiProperty({ description: "Original filename" })
  @IsString()
  filename: string;

  @ApiProperty({ description: "MIME type of the file" })
  @IsString()
  mimetype: string;

  @ApiProperty({ description: "File size in bytes" })
  @IsNumber()
  size: number;

  @ApiPropertyOptional({ description: "Device identifier" })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional({ description: "Device type (android/ios)" })
  @IsOptional()
  @IsString()
  deviceType?: string;

  @ApiPropertyOptional({ description: "File metadata as JSON string" })
  @IsOptional()
  @IsString()
  metadata?: string;
}

// For form data - only optional fields
export class MediaUploadFormDto {
  @ApiPropertyOptional({ description: "Device identifier" })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional({ description: "Device type (android/ios)" })
  @IsOptional()
  @IsString()
  deviceType?: string;

  @ApiPropertyOptional({ description: "File metadata as JSON string" })
  @IsOptional()
  @IsString()
  metadata?: string;

  @ApiProperty({
    type: "string",
    format: "binary",
    description: "Media file to upload",
  })
  file: any;
}

export class MediaListDto {
  @ApiPropertyOptional({ description: "Pagination offset", default: 0 })
  @IsOptional()
  @Transform(({ value }) => parseInt(value) || 0)
  @IsNumber()
  @Min(0)
  offset?: number = 0;

  @ApiPropertyOptional({ description: "Pagination limit", default: 20 })
  @IsOptional()
  @Transform(({ value }) => parseInt(value) || 20)
  @IsNumber()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: "Filter by device ID" })
  @IsOptional()
  @IsString()
  deviceId?: string;

  @ApiPropertyOptional({ description: "Filter by device type" })
  @IsOptional()
  @IsString()
  deviceType?: string;
}

export class MediaResponseDto {
  @ApiProperty({ description: "Media ID" })
  id: string;

  @ApiProperty({ description: "Original filename" })
  filename: string;

  @ApiProperty({ description: "MIME type" })
  mimetype: string;

  @ApiProperty({ description: "File size" })
  size: number;

  @ApiProperty({ description: "Direct download URL" })
  url: string;

  @ApiProperty({ description: "Upload timestamp" })
  createdAt: Date;

  @ApiPropertyOptional({ description: "Device identifier" })
  deviceId?: string;

  @ApiPropertyOptional({ description: "Device type" })
  deviceType?: string;
}
