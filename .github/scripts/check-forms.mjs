// Daily check of the three launch2027.com forms. Sends are intercepted, so no real lead is created.
import { chromium } from "playwright";
const URL_ = process.env.SITE_URL || "https://launch2027.com/";
const FORM_VIEW = "https://docs.google.com/forms/d/e/1FAIpQLSff-icnugIfyevhf5rEsT9NreD9J80qA9tUfLfGYqPfJAcywQ/viewform";
const fails = [];
const b = await chromium.launch(process.env.PW_EXE?{executablePath:process.env.PW_EXE}:{});
const pg = await b.newPage();
const errs = []; const posts = [];
pg.on("pageerror", e => errs.push(e.message));
await pg.route(/hooks\.zapier\.com|docs\.google\.com\/forms/, r => { posts.push(r.request().url()); r.fulfill({ status: 200, body: "ok" }); });
await pg.goto(URL_ + (URL_.includes("?") ? "&" : "?") + "c=monitor", { waitUntil: "load" });
const sent = (re) => posts.some(u => re.test(u));
async function step(name, fn, want) {
  posts.length = 0; const e0 = errs.length;
  try { await fn(); await pg.waitForTimeout(1500); } catch (e) { fails.push(`${name}: ${e.message.split("\n")[0]}`); return; }
  if (errs.length > e0) fails.push(`${name}: page error "${errs.slice(e0).join("; ")}"`);
  for (const [label, re] of want) if (!sent(re)) fails.push(`${name}: nothing sent to ${label}`);
}
const click = sel => pg.evaluate(s => document.querySelector(s).click(), sel);
// 1. Meet your mentor
await step("Meet your mentor form", async () => {
  await pg.fill("#f1", "Monitor"); await pg.fill("#f2", "Test"); await pg.fill("#f3", "9095550100"); await pg.fill("#f4", "monitor@example.com");
  await pg.check('#lf input[name=stage] >> nth=0', { force: true });
  await click("#lf button[type=submit]");
  await pg.waitForSelector("#thanks", { state: "visible", timeout: 8000 }).catch(() => { throw new Error("thank-you message did not appear"); });
}, [["the Google Form", /docs\.google\.com/]]);
// 2. Roadmap questionnaire
await step("Roadmap questionnaire", async () => {
  await click("#rmgo");
  await pg.fill("#r1", "Monitor"); await pg.check('input[name=rtype][value=doer]', { force: true });
  await pg.check('input[name=acts] >> nth=0', { force: true }); await pg.check('input[name=conn] >> nth=0', { force: true });
  await pg.selectOption("#r4", { index: 2 }); await pg.selectOption("#r5", { index: 2 });
  await click("#rmq button[type=submit]");
  await pg.waitForSelector("#rmres", { state: "visible", timeout: 8000 }).catch(() => { throw new Error("results did not appear"); });
}, []);
// 3. Email me my Roadmap ideas
await step("Email me my Roadmap ideas", async () => {
  await pg.fill("#rmm input[name=email]", "monitor@example.com"); await click("#rmm button[type=submit]");
}, [["the Zapier hook", /hooks\.zapier\.com/]]);
// 4. Request my Roadmap consultation
await step("Request my Roadmap consultation", async () => {
  await pg.fill("#r7", "Test"); await pg.fill("#r8", "9095550100"); await pg.fill("#r9", "monitor@example.com");
  await pg.selectOption("#r10", "Redlands"); await pg.check('#rmc input[name=stage] >> nth=1', { force: true });
  await click("#rmc button[type=submit]");
  await pg.waitForSelector("#rmthanks", { state: "visible", timeout: 8000 }).catch(() => { throw new Error("thank-you message did not appear"); });
}, [["the Zapier hook", /hooks\.zapier\.com/], ["the Google Form", /docs\.google\.com/]]);
await b.close();
// 5. Google Form still accepting responses
if (!process.env.SKIP_GFORM) try {
  const t = await (await fetch(FORM_VIEW)).text();
  if (/no longer accepting responses/i.test(t)) fails.push("Google Form: it is no longer accepting responses");
} catch (e) { fails.push("Google Form: could not be reached (" + e.message + ")"); }
if (fails.length) { console.error("LAUNCH 2027 FORM CHECK FAILED\n- " + fails.join("\n- ")); process.exit(1); }
console.log("All launch2027.com forms OK");
