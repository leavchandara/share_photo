import { DataSource } from "typeorm";
import { MediaEntity } from "./entities/media.entity";
import { UserEntity } from "./entities/user.entity";

export const AppDataSource = new DataSource({
  type: "sqlite",
  database: process.env.DATABASE_PATH || "./media.db",
  entities: [MediaEntity, UserEntity],
  migrations: ["src/database/migrations/*.ts"],
  synchronize: false, // Always false for migrations
  logging: process.env.NODE_ENV === "development",
});
