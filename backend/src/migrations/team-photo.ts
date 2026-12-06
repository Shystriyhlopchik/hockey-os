import { MigrationInterface, QueryRunner } from 'typeorm';
export class TeamPhoto1796472000000 implements MigrationInterface {
 async up(q:QueryRunner):Promise<void> {await q.query('ALTER TABLE teams ADD COLUMN "photoUrl" varchar');}
 async down(q:QueryRunner):Promise<void> {await q.query('ALTER TABLE teams DROP COLUMN "photoUrl"');}
}
