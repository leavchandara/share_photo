import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("media")
export class MediaEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 255 })
  filename: string;

  @Column({ type: "varchar", length: 255 })
  originalFilename: string;

  @Column({ type: "varchar", length: 100 })
  mimetype: string;

  @Column({ type: "bigint" })
  size: number;

  @Column({ type: "varchar", length: 500 })
  filePath: string;

  @Column({ type: "varchar", length: 32, nullable: true })
  checksum: string;

  @Column({ type: "text", nullable: true })
  metadata: string; // JSON string for EXIF and other metadata

  @Column({ type: "varchar", length: 100, nullable: true })
  deviceId: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  deviceType: string; // 'android' | 'ios'

  @Column({ type: "boolean", default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
