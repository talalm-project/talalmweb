// Run against a local development stack. Only records created by this suite are deleted.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test, before, after } from "node:test";
import { chromium } from "playwright-core";

const web = process.env.WEB_URL || "http://localhost:8000";
const api = process.env.API_BASE_URL || "http://localhost:3000";
let browser;
let context;
let headers;

before(async () => {
  const executablePath = process.env.CHROMIUM_PATH || execFileSync("which", ["chromium"], { encoding: "utf8" }).trim();
  browser = await chromium.launch({ executablePath });
  context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
  const page = await context.newPage();
  await page.goto(web);
  await page.locator(".login-form input").first().fill(process.env.TEST_EMAIL || "admin@example.com");
  await page.locator("input[type=password]").fill(process.env.TEST_PASSWORD || "password");
  const login = page.waitForResponse(r => r.url() === api + "/login" && r.request().method() === "POST");
  await page.locator(".login-form button[type=submit]").click();
  const { token } = await (await login).json();
  await page.waitForURL(/dashboard/);
  headers = { Authorization: "Bearer " + token };
  await page.close();
});

after(async () => browser?.close());

async function request(path, options = {}) {
  const response = await context.request.fetch(api + path, { ...options, headers });
  assert.ok(response.ok(), path + " returned " + response.status());
  return response.json();
}

async function create(t, resource, attributes) {
  const record = await request(resource, { method: "POST", data: attributes });
  const path = resource + "/" + record.id;
  t.after(() => request(path, { method: "DELETE" }));
  return path;
}

async function open(t, path) {
  const page = await context.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(10000);
  await page.goto(web + "/#" + path);
  return page;
}

test("a failed prompt can be retried and chat stays in the originating notebook", async t => {
  const first = await create(t, "/notebooks", { title: randomUUID() });
  const title = randomUUID();
  const second = await create(t, "/notebooks", { title });
  const page = await open(t, first);
  const requests = [];
  await page.route(api + first + "/infer", route => {
    requests.push(route.request().postDataJSON().input);
    if (requests.length === 1) {
      return route.fulfill({ status: 504, json: { message: "Provider timed out." } });
    }
    return route.fulfill({ json: { response: { choices: [{ message: { content: "Test reply" } }] } } });
  });
  const prompt = page.getByPlaceholder("Write a prompt");
  await prompt.fill("Question");
  await prompt.press("Enter");
  await page.getByText("Provider timed out.").waitFor();
  assert.equal(await prompt.inputValue(), "Question");
  await prompt.press("Enter");
  await page.getByText("Test reply", { exact: true }).waitFor();
  assert.deepEqual(requests[1], [{ role: "user", content: "Question" }]);
  await prompt.fill("Private draft");
  await page.goto(web + "/#" + second);
  await page.getByText(title, { exact: true }).first().waitFor();
  assert.equal(await prompt.inputValue(), "");
  assert.equal(await page.getByText("Test reply", { exact: true }).count(), 0);
});

test("a delayed file read cannot replace a later selection or redirect autosave", async t => {
  const path = await create(t, "/papers", { name: randomUUID() });
  const upload = (name, text) => request(path + "/files/upload", {
    method: "POST", multipart: { file: { name, mimeType: "text/plain", buffer: Buffer.from(text) } }
  });
  const first = await upload("main.tex", "First");
  const second = await upload("extra.tex", "Second");
  const page = await open(t, path);
  const file = name => page.locator("button.talalm-paper-file-name").filter({ hasText: name }).first();
  const url = id => path + "/files/" + id + "/content";
  const delayed = Promise.withResolvers();
  await page.route(api + url(first.id), async route => {
    const response = await route.fetch();
    await delayed.promise;
    await route.fulfill({ response });
  });
  await file("source").waitFor();
  if (!await file("main.tex").isVisible()) await file("source").click();
  const started = page.waitForRequest(api + url(first.id));
  await file("main.tex").click();
  await started;
  await file("extra.tex").click();
  const editor = page.locator(".cm-content").first();
  await editor.waitFor();
  const received = page.waitForResponse(api + url(first.id));
  delayed.resolve();
  await (await received).finished();
  await editor.click();
  await page.keyboard.press("End");
  const saved = page.waitForResponse(r => r.request().method() === "PUT" && r.url().endsWith("/content"));
  await page.keyboard.type(" edited");
  assert.equal((await saved).url(), api + url(second.id));
  assert.equal((await request(url(first.id))).content, "First");
  assert.equal((await request(url(second.id))).content, "Second edited");
});

test("an open notebook notices a failed reindex and can remove the failed file", async t => {
  const path = await create(t, "/notebooks", { title: randomUUID() });
  const page = await open(t, path);
  const file = { id: randomUUID(), name: "Sample", filename: "sample.txt", status: "active" };
  let removed = false;
  let failed = false;
  await page.route(api + path, route => route.fulfill({ json: {
    id: path.split("/").pop(), title: "Test notebook", status: "active", model_settings: {},
    embedding_config_id: failed ? "new" : "old", embedding_readiness: failed && !removed ? "failed" : "ready",
    files_count: removed ? 0 : 1
  } }));
  await page.route(api + path + "/notebook_files", route => route.fulfill({ json: {
    records: removed ? [] : [{ ...file, status: failed ? "failed" : "active", error_message: failed ? "No text found" : null }]
  } }));
  await page.route(api + path + "/notebook_files/" + file.id, route => {
    removed = true;
    return route.fulfill({ json: { message: "ok" } });
  });
  await page.reload();
  const manual = page.locator("#notebook-manual-retrieval");
  await manual.check();
  await page.locator("#notebook-file-context-" + file.id).check();
  failed = true;
  await page.getByText("No text found").waitFor({ timeout: 12000 });
  assert.equal(await manual.isChecked(), false);
  await page.getByRole("button", { name: "Delete Sample" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await page.getByText("No files.").waitFor();
  assert.equal(removed, true);
});
