import type { MigrationInterface, QueryRunner } from 'typeorm';

export class NewsBlocks1797512400000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(
      'ALTER TABLE news ADD COLUMN content jsonb, ADD COLUMN "featuredOrder" integer CHECK ("featuredOrder" BETWEEN 0 AND 99)',
    );
  }
  async down(q: QueryRunner) {
    await q.query('ALTER TABLE news DROP COLUMN content, DROP COLUMN "featuredOrder"');
  }
}
