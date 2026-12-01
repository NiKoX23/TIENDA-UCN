import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('roles_pendientes')
export class RolPendiente {
  @PrimaryColumn({ type: 'varchar', length: 100 })
  email!: string;

  @Column({ name: 'es_admin', type: 'boolean' })
  esAdmin!: boolean;

  @Column({ name: 'codigo_hash', type: 'varchar', length: 64, nullable: true })
  codigoHash!: string | null;
}
