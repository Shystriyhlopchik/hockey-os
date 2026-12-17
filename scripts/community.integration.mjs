import assert from "node:assert/strict";

export async function checkCommunity({ api, db, ok, asset, upload, logo, played, t }) {
  const initial = await api("public");
  assert.equal(initial.officials.length, 5);
  assert.ok(initial.community.maxUrl.startsWith("https://max.ru/join/"));
  assert.equal(initial.community.vkUrl, "https://vk.ru/chhl_ru");
  await api(
    "workspace/community",
    "PATCH",
    { ...initial.community, maxUrl: "https://vk.com/group" },
    "admin",
    400,
  );
  await api("workspace/community", "PATCH", { ...initial.community, maxUrl: "" }, "admin");
  assert.equal((await api("public")).community.maxUrl, "");
  await api("workspace/community", "PATCH", initial.community, "admin");
  ok("Соцсети доступны после миграции, скрываются и восстанавливаются");
  const birthday = initial.registrations[0].playerId;
  await db.query(
    `UPDATE players SET "birthDate"=make_date(1980,EXTRACT(MONTH FROM now() AT TIME ZONE 'Europe/Moscow')::int,EXTRACT(DAY FROM now() AT TIME ZONE 'Europe/Moscow')::int) WHERE id=$1`,
    [birthday],
  );
  const publicData = await api("public");
  assert.ok(publicData.birthdayIds.includes(birthday));
  assert.equal(publicData.players.find((p) => p.id === birthday).birthDate, undefined);
  ok("Публичные поздравления не передают полные даты рождения");
  const input = { name: "Морозов Алексей", roles: ["referee", "referee2"], tournamentId: t.id };
  await api("workspace/officials", "POST", input, "profile_limited", 403);
  const created = await api("workspace/officials", "POST", input, "secretary", 201);
  await api("workspace/officials", "POST", { ...input, name: " морозов   Алексей " }, "admin", 409);
  await api(
    "workspace/officials/" + created.id,
    "PATCH",
    { ...input, active: false },
    "secretary",
    403,
  );
  await api("workspace/officials/" + created.id, "PATCH", { ...input, active: false }, "admin");
  assert.equal((await api("public")).officials.find((p) => p.id === created.id).active, false);
  ok("Назначенный секретарь создаёт профиль, администратор архивирует, дубли запрещены");
  const schedule = initial.matches.find((m) => m.status === "scheduled" && m.tournamentId === t.id);
  const path = "workspace/matches/" + schedule.id + "/broadcast";
  const url = "https://vkvideo.ru/video-101_55";
  await api(path, "PATCH", { url, expectedUrl: "" }, "profile_limited", 403);
  await api(path, "PATCH", { url, expectedUrl: "" }, "secretary");
  await api(path, "PATCH", { url: "", expectedUrl: "" }, "admin", 409);
  const visible = (await api("matches/" + schedule.id)).match;
  assert.equal(visible.broadcastUrl, url);
  assert.equal(visible.startsAt, schedule.startsAt);
  assert.equal(visible.scheduleVersion, schedule.scheduleVersion);
  await api(path, "PATCH", { url: "", expectedUrl: url }, "secretary");
  assert.equal((await api("matches/" + schedule.id)).match.broadcastUrl, "");
  const before = await api("matches/" + played.id);
  await api(
    "workspace/matches/" + played.id + "/broadcast",
    "PATCH",
    { url, expectedUrl: "" },
    "secretary",
  );
  const after = await api("matches/" + played.id);
  assert.deepEqual(after.protocol, before.protocol);
  assert.equal(after.match.protocolVersion, before.match.protocolVersion);
  assert.equal(after.match.broadcastUrl, url);
  ok(
    "Трансляции до и после игры не меняют расписание и протокол, проверены права и устаревшие правки",
  );
  const candidate = { name: "Щербаков Михаил", roles: ["referee"] };
  const current = await api("workspace/matches/" + schedule.id, "GET", undefined, "secretary");
  const protocol = { ...before.protocol, referee: candidate.name };
  await api(
    "workspace/matches/" + schedule.id + "/draft",
    "POST",
    { protocol, expectedDraftVersion: current.draftVersion, expectedProtocolVersion: 0 },
    "secretary",
    201,
  );
  const profile = async () =>
    (await api("public")).officials.find((p) => p.name === candidate.name);
  assert.equal((await profile()).games.length, 0);
  await db.query(
    `UPDATE protocol_revisions SET protocol=jsonb_set(protocol,'{referee}',to_jsonb($1::text)) WHERE "matchId"=$2 AND version=$3`,
    [candidate.name, played.id, before.match.protocolVersion],
  );
  assert.deepEqual((await profile()).games, [{ matchId: played.id, roles: ["referee"] }]);
  await db.query("UPDATE tournaments SET status='draft' WHERE id=$1", [t.id]);
  assert.equal((await profile()).games.length, 0);
  await db.query("UPDATE tournaments SET status='active' WHERE id=$1", [t.id]);
  ok("Профиль учитывает опубликованные матчи и исключает черновики и скрытые турниры");
  const gallery = "workspace/gallery";
  const image = { title: "На льду", kind: "photo", imageAction: "replace", expectedImageUrl: null };
  await api(gallery, "POST", upload(image, logo), "secretary", 403);
  await api(gallery, "POST", { kind: "photo", title: "Без файла" }, "admin", 400);
  const added = await api(gallery, "POST", upload(image, logo), "admin", 201);
  assert.ok(added.photoUrl.startsWith("/uploads/gallery/"));
  await asset(added.photoUrl);
  const updated = await api(
    gallery + "/" + added.id,
    "PATCH",
    { ...added, title: "Игра" },
    "admin",
  );
  assert.equal((await api("gallery?kind=photo")).items[0].title, "Игра");
  await api(gallery + "/" + added.id, "DELETE", { updatedAt: added.updatedAt }, "admin", 409);
  await api(gallery + "/" + added.id, "DELETE", { updatedAt: updated.updatedAt }, "admin");
  await asset(added.photoUrl, 404);
  ok("Публикация, редактирование и удаление фото вместе с файлом и проверкой версии");
  await api(
    gallery,
    "POST",
    { title: "Ссылка", kind: "video", videoUrl: "https://example.org/" },
    "admin",
    400,
  );
  const video = await api(
    gallery,
    "POST",
    { title: "Обзор тура", kind: "video", videoUrl: url },
    "admin",
    201,
  );
  assert.equal((await api("gallery?kind=video")).items[0].id, video.id);
  assert.equal((await api("gallery?kind=photo")).total, 0);
  await api(gallery + "/" + video.id, "DELETE", { updatedAt: video.updatedAt }, "admin");
  ok("Видео проверяется и публикуется отдельно от фотографий");
}
