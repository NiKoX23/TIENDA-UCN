import { Column, Entity, PrimaryColumn } from 'typeorm';

export const CREAR_TABLA_ROLES_PENDIENTES = `
  CREATE TABLE IF NOT EXISTS roles_pendientes (
    email VARCHAR(100) PRIMARY KEY,
    es_admin BOOLEAN NOT NULL,
    codigo_hash VARCHAR(64)
  )
`;

@Entity('roles_pendientes')
export class RolPendiente {
  @PrimaryColumn({ type: 'varchar', length: 100 })
  email!: string;

  @Column({ name: 'es_admin', type: 'boolean' })
  esAdmin!: boolean;

  @Column({ name: 'codigo_hash', type: 'varchar', length: 64, nullable: true })
  codigoHash!: string | null;
}
