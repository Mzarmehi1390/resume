import test from "node:test";
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createFileUploadStore,
  MAX_FILES,
  isUploadFileUrl,
  sniffImageType
} from "../src/infrastructure/storage/file-upload-store.js";
import { handleUploadRoutes } from "../src/http/routes/upload-routes.js";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2, 3, 4]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
const UUID = "0f0e0d0c-0b0a-4a49-8b8c-0d0e0f101112";

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-uploads-"));
  const store = createFileUploadStore({ directory, createId: () => UUID, now: () => "2026-01-01T00:00:00.000Z" });
  await store.load();
  return { directory, store, cleanup: () => rm(directory, { recursive: true, force: true }) };
}

test("detects real image signatures instead of trusting the declared type", () => {
  assert.equal(sniffImageType(PNG), "image/png");
  assert.equal(sniffImageType(JPEG), "image/jpeg");
  assert.equal(sniffImageType(Buffer.from("<html><script>alert(1)</script>")), null);
  assert.equal(sniffImageType(Buffer.alloc(4)), null);
});

test("stores images with metadata and serves their public URL", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  const saved = await f.store.save({ buffer: PNG, mimeType: "image/png", ownerId: "user-1" });
  assert.match(saved.url, /^\/uploads\/[0-9a-f-]{36}\.png$/);
  assert.equal(saved.size, PNG.length);
  assert.equal(isUploadFileUrl(saved.url), true);

  const metadata = JSON.parse(await readFile(join(f.directory, "uploads.json"), "utf8"));
  assert.equal(metadata.files[0].id, UUID);
  assert.equal((await readFile(join(f.directory, `${UUID}.png`))).length, PNG.length);

  const reloaded = createFileUploadStore({ directory: f.directory });
  await reloaded.load();
  assert.equal(reloaded.list().length, 1);
  assert.equal(reloaded.list("other").length, 0);
  const entry = reloaded.read(`${UUID}.png`);
  assert.equal(entry.record.mimeType, "image/png");
});

test("does not overwrite an existing file when a generated upload ID collides", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  const existing = Buffer.from("pre-existing file must remain unchanged");
  await writeFile(join(f.directory, `${UUID}.png`), existing);

  await assert.rejects(
    () => f.store.save({ buffer: PNG, mimeType: "image/png", ownerId: "user-1" }),
    (error) => error.code === "EEXIST"
  );
  assert.deepEqual(await readFile(join(f.directory, `${UUID}.png`)), existing);
  assert.equal(f.store.list().length, 0);
});

test("rejects disguised payloads, mismatched types, and invalid images", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await assert.rejects(
    () => f.store.save({ buffer: Buffer.from("<html>"), mimeType: "image/png", ownerId: "user-1" }),
    (error) => error.code === "UPLOAD_TYPE_UNSUPPORTED"
  );
  await assert.rejects(
    () => f.store.save({ buffer: PNG, mimeType: "image/jpeg", ownerId: "user-1" }),
    (error) => error.code === "UPLOAD_TYPE_UNSUPPORTED"
  );
  assert.equal(f.store.list().length, 0);
});

test("removes files only for their owner or an administrator", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await f.store.save({ buffer: PNG, mimeType: "image/png", ownerId: "user-1" });
  assert.equal(await f.store.remove(UUID, { ownerId: "user-2" }), false);
  assert.equal(await f.store.remove(UUID, { ownerId: "user-1" }), true);
  assert.equal(f.store.list().length, 0);
  await assert.rejects(() => readFile(join(f.directory, `${UUID}.png`)));
});

test("restricts existing upload metadata permissions before parsing, including corrupt files", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  const metadataPath = join(f.directory, "uploads.json");
  await writeFile(metadataPath, "{ not json", { encoding: "utf8", mode: 0o644 });
  await chmod(metadataPath, 0o644);

  await assert.rejects(() => f.store.load(), SyntaxError);
  assert.equal((await stat(metadataPath)).mode & 0o777, 0o600);
});

test("fails closed for corrupt or structurally invalid upload metadata", async (t) => {
  const f = await fixture();
  t.after(f.cleanup);
  await writeFile(join(f.directory, "uploads.json"), "{ not json", "utf8");
  await assert.rejects(() => f.store.load(), SyntaxError);

  await writeFile(join(f.directory, "uploads.json"), JSON.stringify({ schemaVersion: 1, files: [{ id: "bad" }] }), "utf8");
  await assert.rejects(() => f.store.load(), /invalid or duplicate/);
});

function response() {
  return {
    status: null,
    headers: null,
    body: null,
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(body) { this.body = body; }
  };
}

test("exposes authenticated upload routes and public image delivery", async () => {
  const calls = [];
  const files = new Map();
  const store = {
    list: () => [{ id: UUID, url: `/uploads/${UUID}.png` }],
    save: async ({ ownerId }) => ({ id: UUID, url: `/uploads/${UUID}.png`, mimeType: "image/png", size: 16, ownerId }),
    read: (name) => name === `${UUID}.png` ? { record: { mimeType: "image/png" }, filePath: "/data/uploads/" + name } : null,
    remove: async (id, options) => {
      calls.push({ removedId: id, options });
      return id === UUID && options.isAdmin === true;
    }
  };
  const base = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBinaryBody: async () => PNG,
    readFile: async () => PNG,
    authorize: (_req, capability) => capability !== "users:manage",
    originAllowed: () => true,
    uploadStore: store,
    actorOf: () => ({ userId: "user-1", role: "admin" }),
    isReferenced: () => false,
    audit: () => {},
    log: () => {}
  };

  assert.equal(await handleUploadRoutes({ method: "GET", headers: {} }, {}, new URL("http://localhost/api/admin/uploads"), base), true);
  assert.equal(calls[0].status, 200);
  assert.equal(calls[0].body.maxBytes, 2 * 1024 * 1024);
  assert.equal(calls[0].body.maxFiles, MAX_FILES);

  const upload = await handleUploadRoutes({ method: "POST", headers: { "content-type": "image/png" } }, {}, new URL("http://localhost/api/admin/uploads"), base);
  assert.equal(upload, true);
  assert.equal(calls[1].status, 201);
  assert.match(calls[1].body.file.url, /^\/uploads\//);

  const wrongType = await handleUploadRoutes({ method: "POST", headers: { "content-type": "text/html" } }, {}, new URL("http://localhost/api/admin/uploads"), base);
  assert.equal(wrongType, true);
  assert.equal(calls[2].status, 415);

  const referenced = await handleUploadRoutes(
    { method: "DELETE", headers: {} }, {},
    new URL(`http://localhost/api/admin/uploads/${UUID}`),
    { ...base, isReferenced: () => true }
  );
  assert.equal(referenced, true);
  assert.equal(calls[3].status, 409);

  const removed = await handleUploadRoutes(
    { method: "DELETE", headers: {} }, {},
    new URL(`http://localhost/api/admin/uploads/${UUID}`),
    base
  );
  assert.equal(removed, true);
  assert.equal(calls[5].status, 200);
  assert.equal(calls[5].body.message, "تصویر حذف شد.");
  assert.equal(calls[4].options.isAdmin, true);

  const image = response();
  await handleUploadRoutes({ method: "GET", headers: {} }, image, new URL(`http://localhost/uploads/${UUID}.png`), base);
  assert.equal(image.status, 200);
  assert.equal(image.headers["Content-Type"], "image/png");
  assert.match(image.headers["Cache-Control"], /immutable/);
  assert.equal(image.body.length, PNG.length);
  assert.equal(files.size, 0);
});

test("refuses uploads without permission and maps size errors", async () => {
  const calls = [];
  const base = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBinaryBody: async () => { throw new Error("body_too_large"); },
    readFile: async () => PNG,
    authorize: () => false,
    originAllowed: () => true,
    uploadStore: { list: () => [], save: async () => ({}), read: () => null, remove: async () => false },
    actorOf: () => null,
    audit: () => {},
    log: () => {}
  };
  await handleUploadRoutes({ method: "POST", headers: { "content-type": "image/png" } }, {}, new URL("http://localhost/api/admin/uploads"), base);
  assert.equal(calls[0].status, 403);

  const allowed = { ...base, authorize: () => true, actorOf: () => ({ userId: "owner-1", role: "admin" }) };
  await handleUploadRoutes({ method: "POST", headers: { "content-type": "image/png" } }, {}, new URL("http://localhost/api/admin/uploads"), allowed);
  assert.equal(calls[1].status, 413);
});


test("rejects cross-origin upload and delete requests before touching media storage", async () => {
  const calls = [];
  let saved = false;
  let removed = false;
  const base = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBinaryBody: async () => PNG,
    readFile: async () => PNG,
    authorize: () => true,
    originAllowed: () => false,
    uploadStore: {
      list: () => [{ id: UUID, url: `/uploads/${UUID}.png` }],
      save: async () => { saved = true; return {}; },
      read: () => null,
      remove: async () => { removed = true; return true; }
    },
    actorOf: () => ({ userId: "owner-1", role: "admin" }),
    audit: () => {},
    log: () => {}
  };

  await handleUploadRoutes(
    { method: "POST", headers: { "content-type": "image/png", origin: "https://evil.example" } },
    {}, new URL("http://localhost/api/admin/uploads"), base
  );
  assert.equal(calls.at(-1).status, 403);
  assert.equal(saved, false);

  await handleUploadRoutes(
    { method: "DELETE", headers: { origin: "https://evil.example" } },
    {}, new URL(`http://localhost/api/admin/uploads/${UUID}`), base
  );
  assert.equal(calls.at(-1).status, 403);
  assert.equal(removed, false);
});

test("fails closed when an authorized upload request has no active owner identity", async () => {
  const calls = [];
  let saved = false;
  const base = {
    sendJson(_res, status, body) { calls.push({ status, body }); },
    readBinaryBody: async () => PNG,
    authorize: () => true,
    originAllowed: () => true,
    uploadStore: { save: async () => { saved = true; return {}; } },
    actorOf: () => null,
    audit: () => {},
    log: () => {}
  };
  await handleUploadRoutes({ method: "POST", headers: { "content-type": "image/png" } }, {}, new URL("http://localhost/api/admin/uploads"), base);
  assert.equal(calls[0].status, 401);
  assert.equal(saved, false);
});
