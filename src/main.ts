import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import { ConfigService } from "@nestjs/config";
import { MicroserviceOptions, Transport } from "@nestjs/microservices";
import { join } from "path";

import { AppModule } from "./app.module";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter";
import { TransformInterceptor } from "./common/interceptors/transform.interceptor";

async function bootstrap() {
  const logger = new Logger("Bootstrap");

  // Create HTTP application
  const app = await NestFactory.create(AppModule, {
    logger: ["log", "error", "warn", "debug", "verbose"],
  });

  const configService = app.get(ConfigService);

  // Global pipes
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    })
  );

  // Global filters
  app.useGlobalFilters(new AllExceptionsFilter());

  // Global interceptors
  app.useGlobalInterceptors(new TransformInterceptor());

  // Enable CORS
  app.enableCors({
    origin: configService.get("CORS_ORIGINS")?.split(",") || [
      "http://localhost:3000",
      "http://localhost:5173", // Vite dev server
      "http://192.168.1.156:5173", // Your local IP
      "https://b7d241eb1980.ngrok-free.app", // ngrok URL
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Cache-Control",
      "ngrok-skip-browser-warning",
    ],
  });

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle("Share Photo API")
    .setDescription("Cross-platform media sharing system API")
    .setVersion("1.0")
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);

  // Setup gRPC microservice
  const grpcApp = await NestFactory.createMicroservice<MicroserviceOptions>(
    AppModule,
    {
      transport: Transport.GRPC,
      options: {
        package: "MediaService",
        protoPath: join(__dirname, "../proto/media_service.proto"),
        url: `0.0.0.0:${configService.get("GRPC_PORT") || 50051}`,
      },
    }
  );

  // Start gRPC microservice
  await grpcApp.listen();
  logger.log(
    `gRPC server started on port ${configService.get("GRPC_PORT") || 50051}`
  );

  // Start HTTP server
  const port = configService.get("PORT") || 3000;
  await app.listen(port);

  logger.log(`HTTP server started on port ${port}`);
  logger.log(`Swagger documentation: http://localhost:${port}/api/docs`);
}

bootstrap();
