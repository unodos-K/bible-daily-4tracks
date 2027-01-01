import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const db = new PGlite();
const user = "00000000-0000-4000-8000-000000000001",
  friend = "00000000-0000-4000-8000-000000000002";
const as = async (id, role = "authenticated") => {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]);
  await db.exec(`SET ROLE ${role}`);
};
const select = async (day, verse, expected = null) =>
  (await db.query("SELECT set_one_verse_selection($1,$2,$3) ok", [day, verse, expected])).rows[0].ok;
const a = { book: "창세기", chapter: 1, verse: 1 },
  b = { book: "창세기", chapter: 1, verse: 2 };
try {
  await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    GRANT USAGE ON SCHEMA auth TO authenticated;GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated;
    CREATE TABLE auth.users(id uuid PRIMARY KEY,created_at timestamptz DEFAULT now());
    CREATE TABLE profiles(id uuid PRIMARY KEY,nickname text,name text);
    CREATE TABLE reading_settings(user_id uuid PRIMARY KEY,start_date date,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
    CREATE TABLE reading_records(user_id uuid,day_index integer,read_date date NOT NULL,completed_at timestamptz,one_verse jsonb,PRIMARY KEY(user_id,day_index));
    CREATE TABLE friendships(user_id uuid,friend_id uuid,status text,created_at timestamptz DEFAULT now(),PRIMARY KEY(user_id,friend_id));
    CREATE TABLE one_verse_likes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),liker_id uuid,author_id uuid,day_index integer,created_at timestamptz DEFAULT now());
    GRANT SELECT, INSERT, UPDATE, DELETE ON reading_records, reading_settings TO authenticated;
  `);
  for (const file of [
    "20260902100000_one_verse_candidates.sql",
    "20260918090000_notifications.sql",
    "20260919090000_refine_notifications.sql",
    "20260919110000_atomic_one_verse_completion.sql",
    "20260919130000_admin_readonly_inspection.sql",
    "20260919200000_admin_record_corrections.sql",
    "20260921100000_separate_one_verse_selection.sql",
    "20270101000100_one_verse_progress.sql",
  ]) {
    await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"));
  }
  for (const id of [user, friend]) {
    await db.query("INSERT INTO auth.users(id) VALUES($1)", [id]);
    await db.query("INSERT INTO profiles VALUES($1,'test','test')", [id]);
  }
  const sql = async (q, ...args) => (await db.query(q, args)).rows[0]?.v;
  const list = (owner = user) => sql("SELECT reading_journeys($1) v", owner);
  const restart = (summary) =>
    sql("SELECT start_reading_journey($1,$2,$3) v", user, summary?.id ?? null, summary?.start ?? null);
  const remove = (id, owner = user) => sql("SELECT delete_reading_archive($1,$2) v", owner, id);
  const verse = {
    ...a,
    trackType: "구약",
    rawText: "본문",
    displayText: "본문",
    reference: "창세기 1장 1절",
    chunks: ["본문"],
  };
  const write = (id, action) =>
    sql("SELECT write_journey_verse($1,$2,1,$3,$4,null) v", user, id, action, verse);
  const items = (id, owner = user) => sql("SELECT reading_journey_detail($1,$2) v", owner, id);
  await db.query("insert into reading_settings(user_id,start_date) values($1,'2025-01-01')", [user]);
  await db.query(
    "insert into one_verse_candidates(user_id,day_index,track_type,book,chapter,verse,raw_text,display_text,chunks,reference) values($1,1,'구약','창세기',1,1,'a','a','[]','a')",
    [user],
  );
  await as(user);
  await select(1, b);
  await select(1, { ...verse, memo: { prayer: "private" }, isMemorized: true }, b);
  await db.exec("RESET ROLE");
  await db.query("insert into one_verse_likes(liker_id,author_id,day_index) values($1,$2,1)", [friend, user]);
  await db.exec(
    await readFile(
      new URL("../supabase/migrations/20270101000200_reading_journeys.sql", import.meta.url),
      "utf8",
    ),
  );
  await db.exec(`CREATE FUNCTION fail_update() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'INTENTIONAL'; END $$;
    CREATE TRIGGER fail_update BEFORE UPDATE ON reading_settings FOR EACH ROW EXECUTE FUNCTION fail_update();`);
  await as(user);
  await assert.rejects(db.query("DELETE FROM reading_records"), /permission denied/);
  await assert.rejects(db.query("DELETE FROM reading_settings"), /permission denied/);
  const before = (await list())[0];
  assert.equal(before.days.length, 1);
  for (const key of ["marks", "verses", "memos", "memory", "likes", "history"])
    assert.equal(before[key], 1, key);
  assert.ok(!JSON.stringify(before).includes("private"));
  await assert.rejects(restart(before), /INTENTIONAL/);
  assert.deepEqual(await list(), [before], "rollback preserves all live data");
  await db.exec("RESET ROLE; DROP TRIGGER fail_update ON reading_settings;");
  await as(user);
  const next = await restart(before);
  await assert.rejects(restart(before), /STALE_JOURNEY/);
  let [current, past] = await list();
  assert.equal(current.id, next);
  assert.equal(current.days.length + current.verses + current.marks + current.likes + current.history, 0);
  assert.equal((await items(past.id)).records[0].one_verse.memo.prayer, "private");
  assert.equal((await items(past.id)).marks[0].book, "창세기");
  await assert.rejects(remove(next), /JOURNEY_NOT_FOUND/);
  await assert.rejects(select(1, a), /STALE_JOURNEY/);
  await as(friend);
  await assert.rejects(list(), /AUTH_REQUIRED/);
  assert.deepEqual(await list(friend), []);
  await assert.rejects(items(past.id, friend), /JOURNEY_NOT_FOUND/);
  await assert.rejects(remove(past.id, friend), /JOURNEY_NOT_FOUND/);
  await assert.rejects(db.query("SELECT * FROM reading_archives"), /permission denied/);
  await as(user);
  await restart(current);
  assert.equal((await list()).length, 2, "empty restart does not leave empty archive");
  await assert.rejects(write(next, "select"), /STALE_JOURNEY/);
  current = (await list())[0];
  assert.equal(await write(current.id, "mark"), true);
  await restart(current);
  assert.equal((await list())[1].marks, 1, "mark-only period survives");
  current = (await list())[0];
  assert.equal(await write(current.id, "select"), true);
  await assert.rejects(select(1, null, verse), /STALE_JOURNEY/);
  assert.equal((await list())[0].verses, 1);
  const target = {
    book: verse.book,
    chapter: 1,
    verse: 1,
    trackType: verse.trackType,
    selectionId: (await items(current.id)).records[0].selection_id,
  };
  await sql(
    "SELECT save_one_verse_progress($1,1,$2,'prayer',$3,null) as v",
    user,
    target,
    JSON.stringify("new memo"),
  );
  assert.equal((await items(current.id)).records[0].one_verse.memo.prayer, "new memo");
  assert.equal(await write(current.id, "mark"), true);
  assert.equal(await write(current.id, "unmark"), true);
  assert.equal(await remove(past.id), true);
  assert.equal((await list())[0].verses, 1, "new Day 1 unaffected");
  await assert.rejects(items(past.id), /JOURNEY_NOT_FOUND/);
  await as(user, "anon");
  await assert.rejects(list(), /permission denied/);
  console.log("Journey archive, restart, isolation, stale writes, rollback and deletion passed");
} finally {
  await db.close();
}
