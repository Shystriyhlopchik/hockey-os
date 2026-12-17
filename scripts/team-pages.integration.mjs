import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve, join, dirname, sep } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import {
  mkdtemp,
  mkdir,
  writeFile,
  readFile,
  rm,
  unlink,
  readdir,
  stat as fileStat,
} from "node:fs/promises";
import { tmpdir } from "node:os";
const root = process.cwd(),
  req = createRequire(resolve(root, "backend/package.json")),
  rootReq = createRequire(resolve(root, "package.json"));
req("reflect-metadata");
const { Client } = req("pg"),
  sharp = req("sharp");
const { TeamPhoto1796472000000 } = req("./dist/migrations/team-photo.js");
const binaryReq = createRequire(rootReq.resolve("embedded-postgres")),
  binaries = binaryReq(
    `@embedded-postgres/${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`,
  );
const temp = await mkdtemp(join(tmpdir(), "hockey-team-pages-")),
  dbPort = 15448,
  port = 4143,
  base = `http://127.0.0.1:${port}/api/`,
  dbUrl = `postgresql://profile_test:profile_test_only@127.0.0.1:${dbPort}/postgres`;
let pg,
  server,
  db,
  log = "",
  passed = 0;
const sessions = {},
  delay = (ms) => new Promise((r) => setTimeout(r, ms)),
  ok = (s) => {
    passed++;
    console.log("✓ " + s);
  };
async function api(path, method = "GET", body, who = "", expected = 200) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(sessions[who] ? { Cookie: sessions[who] } : {}),
    },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  const value = await response.json();
  assert.equal(
    response.status,
    expected,
    `${method} ${path}: ${JSON.stringify(value)}`,
  );
  return value;
}
async function login(who) {
  const response = await fetch(base + "auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: who, password: "TeamPages2026!" }),
  });
  assert.equal(response.status, 200);
  sessions[who] = response.headers.get("set-cookie").split(";")[0];
}
async function stop(child) {
  if (child && child.exitCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
}
function upload(data, logo, photo) {
  const body = new FormData();
  body.set("data", JSON.stringify(data));
  if (logo)
    body.set("image", new Blob([logo], { type: "image/png" }), "logo.png");
  if (photo)
    body.set(
      "teamPhoto",
      new Blob([photo], { type: "image/jpeg" }),
      "team.jpg",
    );
  return body;
}
async function files(kind) {
  return (await readdir(join(temp, "uploads", kind)).catch(() => [])).sort();
}
async function asset(url, expected = 200) {
  const response = await fetch(`http://127.0.0.1:${port}` + url);
  assert.equal(response.status, expected);
  return response;
}
try {
  const passwordFile = join(temp, "password");
  await writeFile(passwordFile, "profile_test_only");
  const init = spawnSync(
    binaries.initdb,
    [
      "-D",
      join(temp, "data"),
      "-U",
      "profile_test",
      "--pwfile=" + passwordFile,
      "-A",
      "scram-sha-256",
      "--encoding=UTF8",
      "--locale=C",
    ],
    { cwd: dirname(binaries.initdb), encoding: "utf8", windowsHide: true },
  );
  assert.equal(init.status, 0, init.stderr || init.stdout);
  await unlink(passwordFile);
  pg = spawn(
    binaries.postgres,
    ["-D", join(temp, "data"), "-p", String(dbPort), "-h", "127.0.0.1"],
    {
      cwd: dirname(binaries.postgres),
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    },
  );
  pg.stderr.on("data", (b) => (log += b));
  pg.stdout.on("data", (b) => (log += b));
  for (let i = 0; i < 100; i++) {
    const c = new Client({ connectionString: dbUrl });
    try {
      await c.connect();
      db = c;
      break;
    } catch {
      await c.end().catch(() => {});
      if (pg.exitCode !== null) throw Error(log);
      await delay(100);
    }
  }
  assert.ok(db, log);
  await db.query(
    "CREATE SCHEMA photo_fixture;SET search_path TO photo_fixture;CREATE TABLE teams(id int,name text);INSERT INTO teams VALUES(1,'Прежняя команда')",
  );
  const migration = new TeamPhoto1796472000000(),
    runner = { query: (...args) => db.query(...args) };
  await migration.up(runner);
  assert.deepEqual((await db.query("SELECT * FROM teams")).rows, [
    { id: 1, name: "Прежняя команда", photoUrl: null },
  ]);
  await migration.down(runner);
  assert.deepEqual((await db.query("SELECT * FROM teams")).rows, [
    { id: 1, name: "Прежняя команда" },
  ]);
  const { CommunityFeatures1797508800000 } = req("./dist/migrations/community-features.js");
  const communityMigration = new CommunityFeatures1797508800000();
  await db.query("CREATE TABLE communities(id int); INSERT INTO communities VALUES (1); CREATE TABLE matches(id int, score int); INSERT INTO matches VALUES (5, 3)");
  await communityMigration.up(runner);
  assert.deepEqual((await db.query("SELECT * FROM matches")).rows, [{ id: 5, score: 3, broadcastUrl: "" }]);
  assert.equal((await db.query("SELECT * FROM communities")).rows[0].vkUrl, "https://vk.ru/chhl_ru");
  assert.equal((await db.query("SELECT id FROM officials")).rowCount, 5);
  await communityMigration.down(runner);
  assert.deepEqual((await db.query("SELECT * FROM matches")).rows, [{ id: 5, score: 3 }]);
  ok("Миграция сообщества сохраняет существующие матчи и заполняет ссылки");
  await db.query("SET search_path TO public;DROP SCHEMA photo_fixture CASCADE");
  ok("Миграция фотографии сохраняет прежние команды и поддерживает откат");
  const cwd = join(temp, "server");
  await mkdir(cwd);
  server = spawn(process.execPath, [resolve(root, "backend/dist/main.js")], {
    cwd,
    env: {
      ...process.env,
      DATABASE_URL: dbUrl,
      NODE_ENV: "test",
      DEMO_SEED: "true",
      DEMO_PASSWORD: "TeamPages2026!",
      JWT_SECRET: "team-pages-integration-only-secret-at-least-32-chars",
      HOST: "127.0.0.1",
      PORT: String(port),
      FRONTEND_ORIGIN: `http://127.0.0.1:${port}`,
      UPLOAD_DIR: join(temp, "uploads"),
    },
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  server.stdout.on("data", (b) => (log += b));
  server.stderr.on("data", (b) => (log += b));
  let ready = false;
  for (let i = 0; i < 200; i++) {
    try {
      if ((await fetch(base + "health")).ok) {
        ready = true;
        break;
      }
    } catch {}
    if (server.exitCode !== null) throw Error(log);
    await delay(100);
  }
  assert.ok(ready, log);
  await login("admin");
  await login("secretary");
  const initial = await api("public"),
    t = initial.tournaments.find((t) => t.division === "40+"),
    played = initial.matches.find(
      (m) => m.tournamentId === t.id && m.status === "completed",
    ),
    published = await api("matches/" + played.id),
    playerId = published.protocol.goals[0].scorerId;
  let team = initial.teams.find((team) => team.id === played.homeTeamId);
  const originalProtocol = JSON.stringify(published.protocol),
    originalStats = JSON.stringify(initial.stats);
  const logo = await sharp({
      create: {
        width: 640,
        height: 640,
        channels: 4,
        background: { r: 230, g: 20, b: 45, alpha: 0.7 },
      },
    })
      .png()
      .toBuffer(),
    photo = await sharp(
      await readFile(resolve(root, "frontend/public/arena/hockey-team.jpg")),
    )
      .resize(2400, 1200, { fit: "inside" })
      .jpeg()
      .toBuffer();
  team = await api(
    "workspace/teams/" + team.id,
    "PATCH",
    upload(
      {
        ...team,
        tournamentId: t.id,
        imageAction: "replace",
        expectedImageUrl: null,
        photoAction: "replace",
        expectedPhotoUrl: null,
      },
      logo,
      photo,
    ),
    "secretary",
  );
  assert.match(team.photoUrl, /^\/uploads\/team-photos\/.*\.webp$/);
  assert.match(team.logoUrl, /^\/uploads\/teams\//);
  const meta = await sharp(
    Buffer.from(await (await asset(team.photoUrl)).arrayBuffer()),
  ).metadata();
  assert.ok(meta.width <= 1600 && meta.height <= 1000);
  assert.equal(meta.format, "webp");
  assert.equal(
    (await api("public")).teams.find((x) => x.id === team.id).photoUrl,
    team.photoUrl,
  );
  ok(
    "Секретарь сохраняет логотип и общую фотографию одним запросом; фото доступно публично и ограничено по размеру",
  );
  const originalLogo = team.logoUrl,
    originalPhoto = team.photoUrl,
    beforeLogo = await files("teams"),
    beforePhoto = await files("team-photos");
  await api(
    "workspace/teams/" + team.id,
    "PATCH",
    upload(
      {
        ...team,
        tournamentId: t.id,
        imageAction: "replace",
        expectedImageUrl: team.logoUrl,
        photoAction: "replace",
        expectedPhotoUrl: "stale",
      },
      logo,
      photo,
    ),
    "secretary",
    409,
  );
  assert.deepEqual(await files("teams"), beforeLogo);
  assert.deepEqual(await files("team-photos"), beforePhoto);
  await asset(originalLogo);
  await asset(originalPhoto);
  ok(
    "Устаревшая фотография откатывает весь запрос: прежний логотип сохранён, лишние файлы удалены",
  );
  await api(
    "workspace/teams/" + team.id,
    "PATCH",
    upload(
      {
        ...team,
        tournamentId: t.id,
        imageAction: "replace",
        expectedImageUrl: team.logoUrl,
        photoAction: "replace",
        expectedPhotoUrl: team.photoUrl,
      },
      logo,
      Buffer.from("broken image"),
    ),
    "secretary",
    400,
  );
  assert.deepEqual(await files("teams"), beforeLogo);
  ok("Повреждённая фотография отклоняется без частичного изменения логотипа");
  team = await api(
    "workspace/teams/" + team.id,
    "PATCH",
    {
      ...team,
      tournamentId: t.id,
      photoAction: "remove",
      expectedPhotoUrl: team.photoUrl,
    },
    "secretary",
  );
  assert.equal(team.photoUrl, null);
  assert.equal(team.logoUrl, originalLogo);
  await asset(originalPhoto, 404);
  await asset(originalLogo);
  ok("Удаление фотографии сохраняет логотип команды");
  await api(
    "workspace/users",
    "POST",
    {
      username: "profile_limited",
      displayName: "Ограниченный секретарь",
      password: "TeamPages2026!",
      role: "secretary",
      active: true,
      tournamentIds: [],
    },
    "admin",
    201,
  );
  await login("profile_limited");
  await api(
    "workspace/teams/" + team.id,
    "PATCH",
    upload(
      {
        ...team,
        tournamentId: t.id,
        photoAction: "replace",
        expectedPhotoUrl: null,
      },
      undefined,
      photo,
    ),
    "profile_limited",
    403,
  );
  assert.deepEqual(await files("team-photos"), []);
  ok("Права на командную фотографию проверяются до записи файлов");
  assert.equal(
    JSON.stringify((await api("matches/" + played.id)).protocol),
    originalProtocol,
  );
  assert.equal(JSON.stringify((await api("public")).stats), originalStats);
  ok("Изменения изображений не затрагивают протоколы и статистику");
  const history = await api("players/" + playerId + "/matches");
  assert.ok(history.matches.some((row) => row.match.id === played.id));
  assert.ok(
    history.matches.every(
      (row) => row.stat.games === 1 && row.match.status === "completed",
    ),
  );
  assert.doesNotMatch(
    JSON.stringify(history),
    /birthDate|medicallyCleared|insured|passwordHash|homeRoster/,
  );
  const stat = initial.stats.find(
    (s) =>
      s.playerId === playerId &&
      s.teamId === played.homeTeamId &&
      s.tournamentId === t.id,
  );
  const historyRows = history.matches.filter(
    (row) => row.stat.teamId === stat.teamId && row.match.tournamentId === t.id,
  );
  assert.equal(
    historyRows.reduce((n, row) => n + row.stat.goals, 0),
    stat.goals,
  );
  ok(
    "История игрока совпадает с опубликованной статистикой и не раскрывает закрытые поля",
  );
  const spare = published.protocol.homeRoster.find(
    (row) => row.position === "G" && !row.played,
  );
  if (spare)
    assert.ok(
      !(await api("players/" + spare.playerId + "/matches")).matches.some(
        (row) => row.match.id === played.id,
      ),
    );
  await api("players/999999/matches", "GET", undefined, "", 404);
  ok(
    "Запасной вратарь без выхода на лёд не получает матч; неизвестный игрок возвращает 404",
  );
  await db.query(
    'UPDATE registrations SET active=false WHERE "playerId"=$1 AND "tournamentId"=$2',
    [playerId, t.id],
  );
  assert.ok(
    (await api("players/" + playerId + "/matches")).matches.some(
      (row) => row.match.id === played.id,
    ),
  );
  ok("Отзаявка игрока не удаляет историю сыгранных матчей");
  const stored = (
    await db.query(
      'SELECT * FROM protocol_revisions WHERE "matchId"=$1 AND version=$2',
      [played.id, played.protocolVersion],
    )
  ).rows[0];
  const revised = structuredClone(stored.protocol);
  revised.goals = revised.goals.filter(
    (g) => g.id !== revised.goals.find((g) => g.scorerId === playerId).id,
  );
  const { resolveProtocol } = req("./dist/domain.js"),
    result = resolveProtocol(revised, played, t.rules);
  await db.query(
    'INSERT INTO protocol_revisions("matchId",version,"actorId",protocol,result,identities,reason) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [
      played.id,
      played.protocolVersion + 1,
      stored.actorId,
      revised,
      result,
      stored.identities,
      "Test correction",
    ],
  );
  await db.query(
    'UPDATE matches SET "protocolVersion"=$2,"homeScore"=$3,"awayScore"=$4 WHERE id=$1',
    [played.id, played.protocolVersion + 1, result.homeScore, result.awayScore],
  );
  const corrected = (
    await api("players/" + playerId + "/matches")
  ).matches.find((row) => row.match.id === played.id);
  assert.equal(
    corrected.stat.goals,
    history.matches.find((row) => row.match.id === played.id).stat.goals - 1,
  );
  ok("История использует только действующую опубликованную версию протокола");
  const technical = { ...revised, resolution: "technical" };
  await db.query(
    'UPDATE protocol_revisions SET protocol=$3 WHERE "matchId"=$1 AND version=$2',
    [played.id, played.protocolVersion + 1, technical],
  );
  assert.ok(
    !(await api("players/" + playerId + "/matches")).matches.some(
      (row) => row.match.id === played.id,
    ),
  );
  await db.query(
    'UPDATE protocol_revisions SET protocol=$3 WHERE "matchId"=$1 AND version=$2',
    [played.id, played.protocolVersion + 1, revised],
  );
  await db.query("UPDATE tournaments SET status='draft' WHERE id=$1", [t.id]);
  assert.ok(
    (await api("players/" + playerId + "/matches")).matches.every(
      (row) => row.match.tournamentId !== t.id,
    ),
  );
  await db.query("UPDATE tournaments SET status='active' WHERE id=$1", [t.id]);
  ok(
    "Технические результаты и скрытые турниры исключены из истории личной статистики",
  );
  team = await api(
    "workspace/teams/" + team.id,
    "PATCH",
    upload(
      {
        ...team,
        tournamentId: t.id,
        photoAction: "replace",
        expectedPhotoUrl: null,
        description:
          "Команда Чебоксар. Общая игра, характер и поддержка друг друга.",
      },
      undefined,
      photo,
    ),
    "secretary",
  );
  const {checkCommunity}=await import("./community.integration.mjs");
  await checkCommunity({api,db,ok,asset,upload,logo,played,t});
  const assets = resolve(process.env.TEAM_PROFILE_ARTIFACTS || temp);
  await mkdir(assets, { recursive: true });
  await writeFile(
    join(assets, "preview.json"),
    JSON.stringify({
      base: `http://127.0.0.1:${port}`,
      teamId: team.id,
      playerId,
      tournamentId: t.id,
      playedId: played.id,
    }),
  );
  await writeFile(join(assets, "team-upload.jpg"), photo);
  await writeFile(join(assets, "logo-upload.png"), logo);
  console.log(`Passed ${passed} team/profile integration checks.`);
  if (process.env.TEAM_PROFILE_PREVIEW === "1") {
    const stopFile = join(assets, "stop-preview");
    await unlink(stopFile).catch(() => {});
    console.log(
      `PREVIEW_READY http://127.0.0.1:${port}/teams/${team.id}?tournament=${t.id}`,
    );
    for (let i = 0; i < 3600; i++) {
      try {
        await fileStat(stopFile);
        break;
      } catch {}
      await delay(250);
    }
  }
} finally {
  await stop(server);
  if (db) await db.end();
  if (pg && pg.exitCode === null) {
    const stopped = spawnSync(
      join(
        dirname(binaries.postgres),
        process.platform === "win32" ? "pg_ctl.exe" : "pg_ctl",
      ),
      ["-D", join(temp, "data"), "stop", "-m", "fast", "-w", "-t", "10"],
      { encoding: "utf8", windowsHide: true },
    );
    assert.equal(stopped.status, 0, stopped.stderr || stopped.stdout);
  }
  await stop(pg);
  const target = resolve(temp);
  assert.ok(target.startsWith(resolve(tmpdir()) + sep + "hockey-team-pages-"));
  await rm(target, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  });
}
