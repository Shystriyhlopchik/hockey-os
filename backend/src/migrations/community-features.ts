import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CommunityFeatures1797508800000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`
     ALTER TABLE communities ADD COLUMN "vkUrl" varchar NOT NULL DEFAULT 'https://vk.ru/chhl_ru', ADD COLUMN "maxUrl" varchar NOT NULL DEFAULT 'https://max.ru/join/Xe8SxaQDGl9PQ28R4kfGDpwxu_EPeH87g1r4kJUFo9w';
     ALTER TABLE matches ADD COLUMN "broadcastUrl" varchar NOT NULL DEFAULT '';
     CREATE TABLE officials (
       id serial PRIMARY KEY, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(),
       name varchar NOT NULL, "nameKey" varchar UNIQUE NOT NULL, roles jsonb NOT NULL, active boolean NOT NULL DEFAULT true
     );
     INSERT INTO officials(name, "nameKey", roles) VALUES
       ('Щербаков Михаил','щербаков михаил','["referee","referee2","linesman1","linesman2"]'),
       ('Кокотанов Захар','кокотанов захар','["referee","referee2","linesman1","linesman2"]'),
       ('Чемеров Константин','чемеров константин','["referee","referee2","linesman1","linesman2"]'),
       ('Митрофанова Татьяна','митрофанова татьяна','["announcer","secretary"]'),
       ('Павлов Иван','павлов иван','["timekeeper"]');
     CREATE TABLE gallery_items (
       id serial PRIMARY KEY, "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now(),
       kind varchar NOT NULL CHECK(kind IN ('photo','video')), title varchar NOT NULL,
       "photoUrl" varchar, "videoUrl" varchar NOT NULL DEFAULT '',
       CHECK ((kind='photo' AND "photoUrl" IS NOT NULL AND "videoUrl"='') OR (kind='video' AND "videoUrl"<>''))
     );
   `);
  }
  async down(q: QueryRunner) {
    await q.query(`
     DROP TABLE gallery_items, officials;
     ALTER TABLE matches DROP COLUMN "broadcastUrl";
     ALTER TABLE communities DROP COLUMN "vkUrl", DROP COLUMN "maxUrl";
   `);
  }
}
