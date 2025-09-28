# Share Photo - AI Coding Agent Instructions

## Project Overview

A cross-platform media sharing system built with **NestJS TypeScript framework** for enterprise-grade scalability. Features dual-protocol architecture: HTTP REST API for web clients and gRPC streaming for high-performance mobile binary transfers (Android ↔ iOS).

## Key Architecture Patterns

### NestJS Enterprise Structure

- **Modular Architecture**: Separate modules for `media`, `auth`, `health` with dependency injection
- **Hybrid Application**: HTTP server (port 3000) + gRPC microservice (port 50051) in single process
- **TypeORM Integration**: Entity-based SQLite with decorators, migrations, and repository pattern
- **Global Pipes/Filters**: Input validation, error handling, and response transformation

### Dual-Protocol Media Handling

- **HTTP REST** (`/api/media`): Standard upload/download with Multer, Swagger documentation
- **gRPC Streaming**: Bidirectional streaming via `@GrpcStreamMethod` for mobile clients
- **MediaChunk Protocol**: First chunk = metadata (`MediaInfo`), subsequent chunks = binary data
- **Quality Preservation**: Raw binary transfer, no compression/transcoding

### Database Schema (TypeORM Entities)

```typescript
@Entity("media")
class MediaEntity {
  @PrimaryGeneratedColumn("uuid") id: string;
  filename: string; // server-side UUID filename
  originalFilename: string; // client display name
  filePath: string; // ./uploads/{uuid}{ext}
  checksum: string; // MD5 hash
  deviceId?: string; // cross-platform sync
  deviceType?: "android" | "ios";
}
```

## Critical Implementation Details

### File Upload Flow (gRPC)

1. Client streams `MediaChunk` with `info` field containing `MediaInfo`
2. Server accumulates binary chunks in memory array
3. `Buffer.concat(chunks)` on stream completion
4. Generate UUID, calculate MD5, write to `/uploads`
5. TypeORM entity creation with repository pattern

### NestJS Service Layer

- **MediaService**: Business logic with `@Injectable()` decorator
- **Repository Injection**: `@InjectRepository(MediaEntity)`
- **Configuration**: `ConfigService` for environment variables
- **Error Handling**: Custom exception filters with structured responses

### Development Workflow

- **Start**: `npm run start:dev` (hot reload enabled)
- **Build**: `npm run build` → `dist/` output
- **Database**: Auto-sync in development, migrations in production
- **Proto Changes**: Requires restart (no hot reload for gRPC definitions)
- **Logs**: Winston integration with structured JSON logging

## Module Dependencies & Integration

- **@nestjs/microservices**: gRPC transport with proto-loader
- **@nestjs/typeorm**: Database ORM with entity decorators
- **@nestjs/platform-express**: Multer file upload integration
- **class-validator**: DTO validation with decorators
- **uuid v4**: File naming strategy to prevent conflicts

## gRPC Service Implementation

```typescript
@GrpcStreamMethod('MediaUploadService', 'UploadMedia')
uploadMedia(data: Observable<MediaChunk>): Observable<MediaResponse>
```

- Reactive streams with RxJS `Observable` and `Subject`
- Error propagation via `subject.error()`
- Chunk accumulation pattern for memory efficiency

## File System Conventions

- **Storage**: `./uploads/{uuid}{original_extension}`
- **Configuration**: `.env` file with `UPLOADS_DIR`, `MAX_FILE_SIZE`
- **Validation**: File type checking via MIME type validation
- **Cleanup**: Soft delete pattern (`isActive: false`)

## Testing Considerations

- **Unit Tests**: Jest with NestJS testing utilities (`@nestjs/testing`)
- **E2E Tests**: Supertest for HTTP, specialized gRPC clients for streaming
- **Mocking**: Custom providers for service injection testing
- **Database**: In-memory SQLite for test isolation

## Environment Configuration

Key variables in `.env`:

- `PORT=3000` (HTTP), `GRPC_PORT=50051`
- `DATABASE_PATH=./media.db`
- `UPLOADS_DIR=./uploads`
- `MAX_FILE_SIZE=104857600` (100MB)
