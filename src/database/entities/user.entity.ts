import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("users")
export class UserEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 255, unique: true })
  deviceId: string;

  @Column({ type: "varchar", length: 50 })
  deviceType: string; // 'android' | 'ios'

  @Column({ type: "varchar", length: 255, nullable: true })
  deviceName: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  osVersion: string;

  @Column({ type: "varchar", length: 100, nullable: true })
  appVersion: string;

  @Column({ type: "boolean", default: true })
  isActive: boolean;

  @Column({ type: "datetime", nullable: true })
  lastSeenAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
