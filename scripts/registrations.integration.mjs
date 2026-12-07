import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve, join, dirname, sep } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, mkdir, writeFile, rm, stat, unlink } from "node:fs/promises";
import { tmpdir } from "node:os";

const root = process.cwd(),
  req = createRequire(resolve(root, "backend/package.json"));
const rootReq = createRequire(resolve(root, "package.json"));
req("reflect-metadata");
const { Client } = req("pg");
const { RegistrationHistory1796212800000 } = req(
  "./dist/migrations/registration-history.js",
);
const binaryReq = createRequire(rootReq.resolve("embedded-postgres"));
const binaries = binaryReq(
  `@embedded-postgres/${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`,
);
const temp = await mkdtemp(join(tmpdir(), "hockey-secretary-"));
const dbPort = 15447,
  port = 4142,
  base = `http://127.0.0.1:${port}/api/`;
const dbUrl = `postgresql://secretary_test:secretary_test_only@127.0.0.1:${dbPort}/postgres`;
let pg,
  server,
  db,
  log = "",
  passed = 0;
const sessions = {};
const ok = (message) => {
  passed++;
  console.log("✓ " + message);
};
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(path, method = "GET", body, who = "admin", expected = 200) {
  const response = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(sessions[who] ? { Cookie: sessions[who] } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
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
  const r = await fetch(base + "auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: who, password: "SecretaryTest2026!" }),
  });
  assert.equal(r.status, 200);
  sessions[who] = r.headers.get("set-cookie").split(";")[0];
}
async function latest(id) {
  return (await db.query("SELECT * FROM registrations WHERE id=$1", [id]))
    .rows[0];
}
async function change(row, fields, who = "admin", status = 200) {
  return api(
    "workspace/registrations/" + row.id,
    "PATCH",
    { expectedVersion: row.version, ...fields },
    who,
    status,
  );
}
async function withdraw(row, who = "admin") {
  return api(
    "workspace/registrations/" + row.id,
    "DELETE",
    { expectedVersion: row.version },
    who,
  );
}
async function stop(child) {
  if (child && child.exitCode === null) {
    const exited = once(child, "exit");
    child.kill();
    await exited;
  }
}
try {
  const passwordFile = join(temp, "init-password");
  await writeFile(passwordFile, "secretary_test_only");
  const init = spawnSync(
    binaries.initdb,
    [
      "-D",
      join(temp, "data"),
      "-U",
      "secretary_test",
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
    const candidate = new Client({ connectionString: dbUrl });
    try {
      await candidate.connect();
      db = candidate;
      break;
    } catch {
      await candidate.end().catch(() => {});
      if (pg.exitCode !== null) throw Error(log);
      await delay(100);
    }
  }
  assert.ok(db, log);
  await db.query(
    'CREATE SCHEMA registration_fixture; SET search_path TO registration_fixture; CREATE TABLE registrations(id int,active boolean); CREATE TABLE audit(entity text,"entityId" int,action text,"createdAt" timestamptz)',
  );
  await db.query(
    `INSERT INTO registrations VALUES(1,true),(2,false),(3,false); INSERT INTO audit VALUES('registration',2,'remove','2026-11-29T10:00:00Z')`,
  );
  const migration = new RegistrationHistory1796212800000();
  const runner = { query: (...args) => db.query(...args) };
  await migration.up(runner);
  const migrated = (await db.query("SELECT * FROM registrations ORDER BY id"))
    .rows;
  assert.deepEqual(
    migrated.map((r) => r.version),
    [1, 1, 1],
  );
  assert.equal(migrated[0].withdrawnAt, null);
  assert.equal(
    migrated[1].withdrawnAt.toISOString(),
    "2026-11-29T10:00:00.000Z",
  );
  assert.equal(migrated[2].withdrawnAt, null);
  await migration.down(runner);
  assert.deepEqual(
    (await db.query("SELECT * FROM registrations ORDER BY id")).rows,
    [
      { id: 1, active: true },
      { id: 2, active: false },
      { id: 3, active: false },
    ],
  );
  await db.query(
    "SET search_path TO public; DROP SCHEMA registration_fixture CASCADE",
  );
  ok(
    "Миграция сохраняет заявки, переносит известные даты из аудита и поддерживает откат",
  );

  const serverCwd = join(temp, "server");
  await mkdir(serverCwd);
  server = spawn(process.execPath, [resolve(root, "backend/dist/main.js")], {
    cwd: serverCwd,
    env: {
      ...process.env,
      DATABASE_URL: dbUrl,
      NODE_ENV: "test",
      DEMO_SEED: "true",
      DEMO_PASSWORD: "SecretaryTest2026!",
      JWT_SECRET: "secretary-integration-only-secret-at-least-32-chars",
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
  for (let i = 0; i < 180; i++) {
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
  for (const who of ["admin", "secretary"]) await login(who);
  await db.query(
    `UPDATE tournaments SET rules=jsonb_set(jsonb_set(rules,'{registrationDeadline}','null'),'{transferLimit}','5')`,
  );
  const initial = await api("workspace");
  const t = initial.tournaments.find((t) => t.division === "40+");
  assert.ok(t);
  const played = initial.matches.find(
    (m) => m.tournamentId === t.id && m.status === "completed",
  );
  assert.ok(played);
  const published = await api("matches/" + played.id);
  const ids = new Set(
    [...published.protocol.homeRoster, ...published.protocol.awayRoster].map(
      (r) => r.playerId,
    ),
  );
  let row = initial.registrations.find(
    (r) =>
      r.tournamentId === t.id &&
      ids.has(r.playerId) &&
      !r.captain &&
      initial.players.find((p) => p.id === r.playerId)?.qualification ===
        "amateur",
  );
  assert.ok(row);
  const originalRow = { ...row },
    player = initial.players.find((p) => p.id === row.playerId);
  const originalProtocol = JSON.stringify(published.protocol),
    originalStats = JSON.stringify(initial.stats);
  const own = initial.registrations.filter(
    (r) =>
      r.tournamentId === t.id && r.teamId === row.teamId && r.id !== row.id,
  );
  const otherLeague = initial.tournaments.find(
    (x) => x.id !== t.id && x.division === "18+",
  );
  const otherReg = await api(
    "workspace/registrations",
    "POST",
    {
      tournamentId: otherLeague.id,
      teamId: otherLeague.teamIds[0],
      playerId: row.playerId,
      number: 98,
      captain: "",
    },
    "admin",
    201,
  );
  row = await change(row, { number: 99 }, "secretary");
  assert.equal(row.number, 99);
  assert.equal((await latest(otherReg.id)).number, 98);
  assert.equal(
    JSON.stringify((await api("matches/" + played.id)).protocol),
    originalProtocol,
  );
  assert.equal(
    (await api("matches/" + played.id)).match.protocolVersion,
    published.match.protocolVersion,
  );
  ok(
    "Секретарь меняет номер только в выбранной лиге; опубликованный протокол и его версия сохраняются",
  );

  await change(row, { number: own[0].number }, "secretary", 409);
  await change(row, { number: 0 }, "secretary", 400);
  const requests = await Promise.all(
    [94, 95].map((number) =>
      fetch(base + "workspace/registrations/" + row.id, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessions.secretary,
        },
        body: JSON.stringify({ expectedVersion: row.version, number }),
      }),
    ),
  );
  assert.deepEqual(requests.map((r) => r.status).sort(), [200, 409]);
  row = await latest(row.id);
  ok(
    "Занятые и недопустимые номера отклоняются; одновременные изменения защищены версией заявки",
  );
  const beforeWithdrawal = { ...row };
  await withdraw(row, "secretary");
  row = await latest(row.id);
  const work = await api("workspace", "GET", undefined, "secretary");
  assert.ok(
    work.inactiveRegistrations.some((r) => r.id === row.id && r.withdrawnAt),
  );
  assert.ok(!work.registrations.some((r) => r.id === row.id));
  assert.ok(work.players.some((p) => p.id === row.playerId));
  const pub = await api("public");
  assert.equal(pub.inactiveRegistrations, undefined);
  assert.ok(!pub.registrations.some((r) => r.id === row.id));
  assert.ok(pub.players.some((p) => p.id === row.playerId));
  assert.equal(JSON.stringify((await api("workspace")).stats), originalStats);
  await change(row, { active: true, number: own[0].number }, "secretary", 409);
  assert.equal((await latest(row.id)).active, false);
  row = await change(row, { active: true, number: 99 }, "secretary");
  assert.equal(row.id, originalRow.id);
  assert.equal(row.withdrawnAt, null);
  assert.equal(row.active, true);
  await change(beforeWithdrawal, { number: 92 }, "secretary", 409);
  ok(
    "Отзаявка сохраняет карточку и статистику; архив доступен назначенному секретарю, восстановление сохраняет ID и проверяет номер",
  );

  await withdraw(row);
  row = await latest(row.id);
  const anotherTeam = t.teamIds.find((id) => id !== row.teamId);
  const transferred = await api(
    "workspace/registrations",
    "POST",
    {
      tournamentId: t.id,
      teamId: anotherTeam,
      playerId: row.playerId,
      number: 99,
      captain: "",
    },
    "admin",
    201,
  );
  assert.equal(transferred.transfers, 1);
  await change(row, { active: true, number: 99 }, "admin", 409);
  await withdraw(transferred);
  await change(row, { active: true, number: 99 }, "secretary", 403);
  row = await change(row, { active: true, number: 99 }, "admin");
  assert.equal(row.transfers, 2);
  ok(
    "Нельзя восстановить вторую активную команду в одной лиге; смена команды после отзаявки учитывает переход и права администратора",
  );

  await withdraw(row);
  row = await latest(row.id);
  await db.query(
    `UPDATE tournaments SET rules=jsonb_set(rules,'{registrationDeadline}','"2000-01-01"') WHERE id=$1`,
    [t.id],
  );
  await change(row, { active: true, number: 99 }, "admin", 409);
  const active = await latest(own[0].id);
  await change(active, { number: 93 }, "secretary");
  await db.query(
    `UPDATE tournaments SET rules=jsonb_set(rules,'{registrationDeadline}','null') WHERE id=$1`,
    [t.id],
  );
  const ownCount = Number(
    (
      await db.query(
        'SELECT count(*) FROM registrations WHERE "tournamentId"=$1 AND "teamId"=$2 AND active',
        [t.id, row.teamId],
      )
    ).rows[0].count,
  );
  await db.query(
    `UPDATE tournaments SET rules=jsonb_set(rules,'{maxRoster}',to_jsonb($2::int)) WHERE id=$1`,
    [t.id, ownCount],
  );
  await change(row, { active: true, number: 99 }, "admin", 409);
  await db.query(
    `UPDATE tournaments SET rules=jsonb_set(rules,'{maxRoster}','30') WHERE id=$1`,
    [t.id],
  );
  await db.query('UPDATE players SET "birthDate"=$2 WHERE id=$1', [
    player.id,
    "2020-01-01",
  ]);
  await change(row, { active: true, number: 99 }, "admin", 400);
  await db.query('UPDATE players SET "birthDate"=$2 WHERE id=$1', [
    player.id,
    player.birthDate,
  ]);
  row = await change(row, { active: true, number: 99 });
  ok(
    "Восстановление проверяет срок дозаявки, размер состава и возраст; исправление номера действующего игрока доступно после срока дозаявок",
  );

  await db.query("UPDATE tournaments SET status='completed' WHERE id=$1", [
    t.id,
  ]);
  await change(row, { number: 91 }, "admin", 409);
  await db.query(
    `UPDATE tournaments SET status='active',"qualificationSnapshot"='{}' WHERE id=$1`,
    [t.id],
  );
  await change(row, { number: 91 }, "admin", 409);
  await db.query(
    'UPDATE tournaments SET "qualificationSnapshot"=null WHERE id=$1',
    [t.id],
  );
  await api(
    "workspace/users",
    "POST",
    {
      username: "unassigned_secretary",
      displayName: "Другой секретарь",
      password: "SecretaryTest2026!",
      role: "secretary",
      active: true,
      tournamentIds: [],
    },
    "admin",
    201,
  );
  await login("unassigned_secretary");
  await change(row, { number: 91 }, "unassigned_secretary", 403);
  ok("Закрытые составы и доступ к чужому турниру защищены на сервере");

  // Reproduce the lock held by player deletion before it removes registrations.
  // The PATCH must wait on the player before taking a registration write lock.
  const deletion = new Client({ connectionString: dbUrl });
  await deletion.connect();
  let pending;
  try {
    await deletion.query("BEGIN; SET LOCAL statement_timeout='2s'");
    await deletion.query("SELECT id FROM players WHERE id=$1 FOR UPDATE", [
      row.playerId,
    ]);
    pending = fetch(base + "workspace/registrations/" + row.id, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessions.secretary,
      },
      body: JSON.stringify({ number: 99, expectedVersion: row.version }),
    });
    let waiting = false;
    for (let i = 0; i < 100; i++) {
      const locks = await db.query(
        "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type='Lock' AND query LIKE '%FROM \"players\"%' AND query LIKE '%FOR SHARE%'",
      );
      if (Number(locks.rows[0].count) > 0) {
        waiting = true;
        break;
      }
      await delay(10);
    }
    assert.ok(waiting, "Registration edit waits for the shared player lock");
    await deletion.query("DELETE FROM registrations WHERE id=$1", [row.id]);
  } finally {
    await deletion.query("ROLLBACK");
    await deletion.end();
  }
  assert.equal((await pending).status, 200);
  row = await latest(row.id);
  ok(
    "Редактирование заявки совместимо с блокировками удаления игрока и не создаёт взаимную блокировку",
  );

  assert.equal(
    JSON.stringify((await api("matches/" + played.id)).protocol),
    originalProtocol,
  );
  assert.equal(JSON.stringify((await api("workspace")).stats), originalStats);
  const history = (
    await db.query(
      'SELECT action FROM audit WHERE entity=$1 AND "entityId"=$2',
      ["registration", row.id],
    )
  ).rows.map((r) => r.action);
  for (const action of ["update", "remove", "restore"])
    assert.ok(history.includes(action));
  assert.equal(
    (
      await db.query(
        'SELECT count(*) FROM registrations WHERE "tournamentId"=$1 AND "playerId"=$2 AND active',
        [t.id, row.playerId],
      )
    ).rows[0].count,
    "1",
  );
  ok(
    "История изменений записана в аудит; номера и статистика сыгранных матчей не изменились",
  );
  // Keep the birthday fixture relative to the registration date, not the seed season.
  const dateOnly = (value) => value.toISOString().slice(0, 10);
  const currentDate = dateOnly(new Date());
  const currentYear = Number(currentDate.slice(0, 4));
  const birthYear = currentYear - 18;
  const birthdaySuffix = currentDate.slice(5) === "02-29" ? "02-28" : currentDate.slice(5);
  const birthday = `${currentYear}-${birthdaySuffix}`;
  const beforeBirthday = dateOnly(new Date(Date.parse(birthday) - 86400000));
  const seasonStart = `${currentYear - 1}-${birthdaySuffix}`;
  const youthFields = {
    lastName: "Возрастной",
    firstName: "Тест",
    middleName: "Вратаревич",
    birthDate: `${birthYear}-${birthdaySuffix}`,
    position: "G",
    qualification: "amateur",
    insured: true,
    medicallyCleared: true,
    tournamentId: otherLeague.id,
    teamId: otherLeague.teamIds[0],
    number: 90,
    registerAfter: true,
  };
  const previousSeasonStart = (
    await db.query('SELECT "startsOn" FROM seasons WHERE id=$1', [otherLeague.seasonId])
  ).rows[0].startsOn;
  await db.query('UPDATE seasons SET "startsOn"=$2 WHERE id=$1', [otherLeague.seasonId, seasonStart]);
  const youth = await api("workspace/players", "POST", youthFields, "secretary", 201);
  let youthRegistration = (
    await db.query('SELECT * FROM registrations WHERE "tournamentId"=$1 AND "playerId"=$2 AND active', [otherLeague.id, youth.id])
  ).rows[0];
  assert.ok(youthRegistration, "Player can be created with a registration after turning 18 during the season");
  await withdraw(youthRegistration, "secretary");
  youthRegistration = await latest(youthRegistration.id);
  youthRegistration = await change(youthRegistration, {active: true}, "secretary");
  assert.equal(youthRegistration.active, true);
  const transferredYouth = await api("workspace/registrations", "POST", {
    tournamentId: otherLeague.id,
    teamId: otherLeague.teamIds[1],
    playerId: youth.id,
    number: 90,
    captain: "",
  }, "admin", 201);
  assert.equal(transferredYouth.transfers, 1);
  await api("workspace/registrations", "POST", {
    tournamentId: otherLeague.id,
    teamId: otherLeague.teamIds[0],
    playerId: youth.id,
    number: 90,
    captain: "",
  }, "admin", 201);
  ok("Достигший 18 лет после начала сезона игрок создаётся с заявкой, восстанавливается и переходит в другую команду");

  const underageFields = {
    ...youthFields,
    lastName: "Несовершеннолетний",
    birthDate: `${birthYear + 1}-${birthdaySuffix}`,
    number: 91,
  };
  const underageError = await api("workspace/players", "POST", underageFields, "secretary", 400);
  assert.match(underageError.message, /возраст не соответствует дивизиону/);
  assert.ok(underageError.message.includes(currentDate.split("-").reverse().join(".")));
  assert.match(underageError.message, /17 лет; требуется не менее 18/);
  assert.equal((await db.query('SELECT count(*) FROM players WHERE "lastName"=$1', [underageFields.lastName])).rows[0].count, "0");
  const underage = await api("workspace/players", "POST", {...underageFields, registerAfter: false}, "admin", 201);
  await api("workspace/registrations", "POST", {
    tournamentId: otherLeague.id,
    teamId: otherLeague.teamIds[0],
    playerId: underage.id,
    number: 91,
    captain: "",
  }, "admin", 400);
  await api("workspace/registrations", "POST", {
    tournamentId: t.id,
    teamId: t.teamIds[0],
    playerId: youth.id,
    number: 90,
    captain: "",
  }, "admin", 400);
  ok("Несовершеннолетний не получает заявку; отказ объясняет дату и возраст, создание с ошибочной заявкой откатывается, порог 40+ сохраняется");

  const matchFixture = initial.matches.find(m =>
    m.tournamentId === otherLeague.id && m.status === "scheduled" && m.homeTeamId === otherLeague.teamIds[0]);
  assert.ok(matchFixture);
  const matchWorkspace = await api("workspace");
  const makeRoster = (teamId) => matchWorkspace.registrations
    .filter(r => r.tournamentId === otherLeague.id && r.teamId === teamId && r.playerId !== row.playerId)
    .filter(r => r.playerId !== youth.id)
    .map(r => ({playerId: r.playerId, number: r.number,
      position: matchWorkspace.players.find(p => p.id === r.playerId).position,
      captain: r.captain || "", played: true}));
  const {emptyProtocol} = req("./dist/domain.js");
  const birthdayProtocol = emptyProtocol();
  birthdayProtocol.timeBasis = "match";
  birthdayProtocol.resolution = "draw";
  birthdayProtocol.homeRoster = makeRoster(matchFixture.homeTeamId);
  birthdayProtocol.awayRoster = makeRoster(matchFixture.awayTeamId);
  const replacedKeeper = birthdayProtocol.homeRoster.find(r => r.position === "G");
  assert.ok(replacedKeeper);
  replacedKeeper.playerId = youth.id;
  replacedKeeper.number = 90;
  const publishBirthday = async (expected) => {
    const detail = await api("workspace/matches/" + matchFixture.id);
    return api("workspace/matches/" + matchFixture.id + "/publish", "POST", {
      protocol: birthdayProtocol,
      expectedDraftVersion: detail.draftVersion,
      expectedProtocolVersion: detail.match.protocolVersion,
      reason: "Проверка допуска после дня рождения",
    }, "secretary", expected);
  };
  await db.query('UPDATE matches SET "startsAt"=$2 WHERE id=$1', [matchFixture.id, beforeBirthday + "T12:00:00Z"]);
  const earlyMatchError = await publishBirthday(400);
  assert.ok(earlyMatchError.message.includes(beforeBirthday.split("-").reverse().join(".")));
  assert.match(earlyMatchError.message, /17 лет; требуется не менее 18/);
  const failedMatch = (await db.query('SELECT "protocolVersion",status FROM matches WHERE id=$1', [matchFixture.id])).rows[0];
  assert.deepEqual(failedMatch, {protocolVersion: 0, status: "scheduled"});
  await db.query('UPDATE matches SET "startsAt"=$2 WHERE id=$1', [matchFixture.id, birthday + "T12:00:00Z"]);
  await publishBirthday(201);
  const birthdayPublished = await api("matches/" + matchFixture.id);
  assert.ok(birthdayPublished.protocol.homeRoster.some(r => r.playerId === youth.id));
  assert.equal(birthdayPublished.match.status, "completed");
  assert.equal(JSON.stringify((await api("matches/" + played.id)).protocol), originalProtocol);
  await db.query('UPDATE seasons SET "startsOn"=$2 WHERE id=$1', [otherLeague.seasonId, previousSeasonStart]);
  const finalRules = (await api("workspace")).tournaments.find(x => x.id === otherLeague.id).rules;
  assert.equal(finalRules.minAge, otherLeague.rules.minAge);
  assert.equal(finalRules.maxGoalies, otherLeague.rules.maxGoalies);
  ok("В протоколе возраст проверяется на дату игры: до 18-летия публикация отклоняется, в день рождения допускается; старые протоколы и лимиты не меняются");

  console.log(`Готово: ${passed} сквозных проверок заявок.`);
  if (process.env.SECRETARY_TEST_PREVIEW === "1") {
    // Restore fixture names and expose only a local test preview for the browser checks.
    const artifacts = resolve(process.env.SECRETARY_TEST_ARTIFACTS || temp);
    await mkdir(artifacts, { recursive: true });
    const stopFile = join(artifacts, "stop-preview");
    await unlink(stopFile).catch(() => {});
    await writeFile(
      join(artifacts, "preview.json"),
      JSON.stringify({
        base,
        playerId: row.playerId,
        playerName: player.name,
        registrationId: row.id,
        tournamentId: t.id,
        teamId: row.teamId,
        playedId: played.id,
        scheduledId: initial.matches.find(
          (m) => m.tournamentId === t.id && m.status === "scheduled",
        ).id,
      }),
    );
    console.log(
      `PREVIEW_READY http://127.0.0.1:${port}/office (secretary / SecretaryTest2026!)`,
    );
    for (let i = 0; i < 3600; i++) {
      try {
        await stat(stopFile);
        break;
      } catch {}
      await delay(250);
    }
  }
} finally {
  await stop(server);
  if (db) await db.end();
  if (pg && pg.exitCode === null) {
    const control = spawnSync(
      join(
        dirname(binaries.postgres),
        process.platform === "win32" ? "pg_ctl.exe" : "pg_ctl",
      ),
      ["-D", join(temp, "data"), "stop", "-m", "fast", "-w", "-t", "10"],
      { encoding: "utf8", windowsHide: true },
    );
    assert.equal(control.status, 0, control.stderr || control.stdout);
  }
  await stop(pg);
  const target = resolve(temp),
    allowed = resolve(tmpdir()) + sep + "hockey-secretary-";
  assert.ok(
    target.startsWith(allowed),
    "Cleanup is restricted to this test run",
  );
  await rm(target, {
    recursive: true,
    force: true,
    maxRetries: 10,
    retryDelay: 200,
  });
}
