# Share Photo - Cross-Platform Media Sharing System

A scalable media sharing system built with NestJS and TypeScript, featuring dual-protocol architecture for optimal cross-platform compatibility between Android and iOS devices.

## 🏗️ Architecture Overview

- **Backend**: NestJS TypeScript framework with enterprise-grade patterns
- **Database**: SQLite with TypeORM for type-safe operations
- **Protocols**: HTTP REST API + gRPC streaming for mobile clients
- **Storage**: File system-based with quality preservation
- **Cross-Platform**: Android ↔ iOS seamless media sharing

## 🚀 Features

### Dual Protocol Support

- **HTTP REST API**: Standard web uploads with Multer integration
- **gRPC Streaming**: High-performance binary transfers for mobile apps
- **Quality Preservation**: No compression, maintains original file quality
- **Device Sync**: Cross-platform device identification and sync

### Enterprise-Grade Architecture

- **Modular Design**: Separation of concerns with NestJS modules
- **Dependency Injection**: IoC container for service management
- **Global Validation**: Input sanitization with class-validator
- **Exception Handling**: Structured error responses
- **API Documentation**: Swagger/OpenAPI integration

## 🛠️ Installation & Setup

### Prerequisites

- Node.js (v16+)
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd share_photo

# Install dependencies
npm install

# Create uploads directory
mkdir uploads

# Set up environment variables
cp .env.example .env
# Edit .env with your configuration
```

### Environment Configuration

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database Configuration
DATABASE_PATH=./media.db

# File Upload Configuration
UPLOADS_DIR=./uploads
MAX_FILE_SIZE=104857600  # 100MB

# gRPC Configuration
GRPC_PORT=50051

# JWT Configuration
JWT_SECRET=your-secret-key
```

## 🏃‍♂️ Running the Application

### Development Mode

```bash
npm run start:dev
```

### Production Mode

```bash
npm run build
npm run start:prod
```

### Services Available

- **HTTP API**: http://localhost:3000
- **gRPC Server**: localhost:50051
- **API Documentation**: http://localhost:3000/api/docs
- **Health Check**: http://localhost:3000/health

## 📚 API Documentation

### HTTP REST Endpoints

#### Upload Media

```http
POST /api/media/upload
Content-Type: multipart/form-data

Form Data:
- file: (binary file)
- deviceId: string (optional)
- deviceType: 'android' | 'ios' (optional)
```

#### Get Media List

```http
GET /api/media?offset=0&limit=20&deviceId=abc123&deviceType=android
```

#### Download Media

```http
GET /api/media/{id}
```

### gRPC Services

#### MediaUploadService

- `UploadMedia`: Streaming upload for large files
- `GetMediaList`: Paginated media listing
- `GetMediaFile`: Streaming download

## 🏗️ Project Structure

```
src/
├── main.ts                 # Application entry point
├── app.module.ts           # Root module
├── common/                 # Shared utilities
│   ├── filters/           # Exception filters
│   └── interceptors/      # Response interceptors
├── database/              # Database configuration
│   └── entities/          # TypeORM entities
├── modules/               # Feature modules
│   ├── auth/             # Authentication module
│   ├── health/           # Health check module
│   └── media/            # Media handling module
│       ├── dto/          # Data transfer objects
│       ├── media.controller.ts      # HTTP controller
│       ├── media-grpc.controller.ts # gRPC controller
│       ├── media.service.ts         # Business logic
│       └── media.module.ts          # Module definition
└── proto/                 # Protocol buffer definitions
```

## 🔧 Development Guidelines

### Adding New Features

1. Create feature module in `src/modules/`
2. Define DTOs with validation decorators
3. Implement service with business logic
4. Add controllers for HTTP/gRPC endpoints
5. Update module imports in `app.module.ts`

### Database Changes

1. Modify entities in `src/database/entities/`
2. Generate migration: `npm run migration:generate`
3. Run migration: `npm run migration:run`

### Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## 📱 Mobile Client Integration

### Android Client

Use gRPC streaming for optimal performance:

```kotlin
// Example streaming upload
val stub = MediaUploadServiceGrpc.newStub(channel)
val responseObserver = // ... response handler
val requestObserver = stub.uploadMedia(responseObserver)

// Send metadata
requestObserver.onNext(
  MediaChunk.newBuilder()
    .setInfo(MediaInfo.newBuilder()
      .setFilename("photo.jpg")
      .setMimetype("image/jpeg")
      .setSize(fileSize)
      .build())
    .build()
)

// Stream file chunks
// ... chunk streaming logic
```

### iOS Client

Similar gRPC implementation with Swift:

```swift
// Example with grpc-swift
let call = client.uploadMedia()
call.sendMessage(mediaChunk)
```

## 🔒 Security Considerations

- File type validation via MIME type checking
- File size limits enforced at multiple layers
- Input sanitization with class-validator
- CORS configuration for web clients
- Rate limiting with @nestjs/throttler

## 📊 Monitoring & Logging

- Winston logger with structured JSON output
- Error logs: `logs/error.log`
- Combined logs: `logs/combined.log`
- Health endpoint for monitoring systems

## 🚀 Production Deployment

1. Set `NODE_ENV=production`
2. Configure proper JWT secrets
3. Set up reverse proxy (nginx)
4. Configure SSL certificates
5. Set up log rotation
6. Configure backup strategy for uploads/database

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 📄 License

This project is licensed under the ISC License.
