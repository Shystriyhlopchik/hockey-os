import { MigrationInterface, QueryRunner } from 'typeorm';
export class RegistrationHistory1796212800000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE registrations ADD COLUMN version integer NOT NULL DEFAULT 1, ADD COLUMN "withdrawnAt" timestamptz');
    await q.query(`UPDATE registrations r SET "withdrawnAt" = (
      SELECT MAX(a."createdAt") FROM audit a WHERE a.entity='registration' AND a."entityId"=r.id AND a.action='remove'
    ) WHERE NOT r.active`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE registrations DROP COLUMN version, DROP COLUMN "withdrawnAt"');
  }
}
