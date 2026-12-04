// Moebius B7 M0.2 checkpoint: launch options in the real editor. Run: npm run test:b7:e2e
// Needs Playwright (PLAYWRIGHT_PATH, default ~/dev/ansicrime/node_modules/playwright) and a display.
const path = require("path");
const fs = require("fs");
const os = require("os");
const assert = require("node:assert/strict");
const {_electron} = require(process.env.PLAYWRIGHT_PATH || path.join(os.homedir(), "dev/ansicrime/node_modules/playwright"));
const repo = path.resolve(__dirname, "../../..");
const electron_bin = path.join(repo, "node_modules/.bin/electron");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "b7-e2e-"));
const env = {...process.env, MOEBIUS_B7_STATE: path.join(tmp, "state")};
const art = process.env.B7_TEST_ART;          // any .ans with 100+ rows
const reference = process.env.B7_TEST_IMAGE;  // any .png/.jpg

async function doc_window(app) {
    for (let i = 0; i < 50; i++) {
        for (const w of app.windows()) if ((await w.url()).includes("document.html")) return w;
        await new Promise((r) => setTimeout(r, 200));
    }
    throw new Error("no document window");
}
const step = (name) => console.log(`  ✔ ${name}`);

(async () => {
    // 1. --new creates the file, turns the guide on, shows banner + timer
    const new_file = path.join(tmp, "pieces", "fresh", "fresh.ans");
    let app = await _electron.launch({executablePath: electron_bin, args: [repo, "--new", new_file, "--columns", "80", "--rows", "50", "--guide", "square", "--timer", "2", "--banner", "Test banner"], env});
    let win = await doc_window(app);
    await win.waitForSelector("#b7_bar", {timeout: 15000});
    for (let i = 0; i < 25 && !fs.existsSync(new_file); i++) await new Promise((r) => setTimeout(r, 200));
    assert.ok(fs.existsSync(new_file), "--new saved the file"); step("--new creates the file (and its folder)");
    const bar = await win.textContent("#b7_bar");
    assert.match(bar, /Test banner/); assert.match(bar, /Study timer 1:5\d|Study timer 2:00/); step(`banner + timer: "${bar.trim()}"`);
    const guide_on = await win.evaluate(() => !document.getElementById("guide").classList.contains("hidden"));
    assert.ok(guide_on, "square guide visible"); step("--guide square is on");
    await app.close();

    // 2. open a copy at --row with a reference, read-only: scrolls, loads the image, refuses to save
    const copy = path.join(tmp, "copy.ans"); fs.copyFileSync(art, copy); const before = fs.statSync(copy).mtimeMs;
    app = await _electron.launch({executablePath: electron_bin, args: [repo, `${copy}:90`, "--reference", reference, "--view"], env});
    win = await doc_window(app);
    await win.waitForSelector("#b7_bar", {timeout: 15000});
    await win.waitForTimeout(800);
    const scrolled = await win.evaluate(() => document.getElementById("viewport").scrollTop);
    assert.ok(scrolled > 500, `scrolled to row 90 (scrollTop ${scrolled})`); step(`file:90 scrolls the editor (scrollTop ${scrolled})`);
    const ref = await win.evaluate(() => document.getElementById("reference_image").style.backgroundImage.slice(0, 30));
    assert.match(ref, /data:image/); step("--reference loads the image into the reference layer");
    assert.match(await win.textContent("#b7_bar"), /Read-only copy/);
    await win.evaluate(() => require("../document/doc").save());
    await win.waitForTimeout(500);
    assert.equal(fs.statSync(copy).mtimeMs, before, "file untouched"); step("--view refuses to save and says so");
    await app.close();

    // 3. a normal save records the cursor row for B7 Studio
    app = await _electron.launch({executablePath: electron_bin, args: [repo, `${copy}:42`], env});
    win = await doc_window(app);
    await win.waitForTimeout(1500);
    await win.evaluate(() => require("../document/doc").save());
    await win.waitForTimeout(500);
    const sessions = JSON.parse(fs.readFileSync(path.join(tmp, "state", "sessions.json"), "utf-8"));
    assert.equal(sessions[copy].row, 42, JSON.stringify(sessions)); step(`saving records the cursor: row ${sessions[copy].row}`);
    const openList = () => { try { return JSON.parse(fs.readFileSync(path.join(tmp, "state", "open.json"), "utf-8")).files; } catch { return []; } };
    assert.ok(openList().includes(copy), `open.json lists the open file: ${openList()}`); step("open files are listed for B7 Studio (open.json)");

    await app.close();

    // 3b. --history: two quick saves leave one dated copy in local/, hand-made files untouched; --no-history turns it off
    const piece = path.join(tmp, "hist", "hist.ans"); fs.mkdirSync(path.dirname(piece) + "/local", {recursive: true}); fs.copyFileSync(art, piece);
    fs.writeFileSync(path.join(path.dirname(piece), "local", "hist-05.ans"), "hand-made");
    app = await _electron.launch({executablePath: electron_bin, args: [repo, piece, "--history"], env});
    win = await doc_window(app);
    await win.waitForTimeout(1500);
    assert.ok(fs.existsSync(path.join(path.dirname(piece), "local", ".history.json")), "marker written");
    await win.evaluate(() => require("../document/doc").save()); await win.waitForTimeout(400);
    await win.evaluate(() => require("../document/doc").save()); await win.waitForTimeout(600);
    const snaps = fs.readdirSync(path.join(path.dirname(piece), "local")).filter((n) => /^hist-\d{4}-\d\d-\d\d-\d{4}\.ans$/.test(n));
    assert.equal(snaps.length, 1, `one dated copy: ${snaps}`);
    assert.equal(fs.readFileSync(path.join(path.dirname(piece), "local", "hist-05.ans"), "utf8"), "hand-made");
    step(`--history: two quick saves → one copy (${snaps[0]}); hand-made saves untouched`);
    await app.close();
    app = await _electron.launch({executablePath: electron_bin, args: [repo, piece, "--no-history"], env});
    await doc_window(app); await new Promise((r) => setTimeout(r, 1200));
    assert.equal(fs.existsSync(path.join(path.dirname(piece), "local", ".history.json")), false);
    step("--no-history turns it off for the piece");
    await app.close();

    // 4. a second launch is handed to the running instance (no second app)
    app = await _electron.launch({executablePath: electron_bin, args: [repo, `${copy}:42`], env});
    win = await doc_window(app);
    await win.waitForTimeout(1500);
    const second = require("child_process").spawnSync(electron_bin, [repo, `${copy}:10`], {env, timeout: 15000});
    assert.equal(second.status, 0); await win.waitForTimeout(800);
    const top = await win.evaluate(() => document.getElementById("viewport").scrollTop);
    assert.ok(top < 400, `second launch moved the running window to row 10 (scrollTop ${top})`); step("a second launch reuses the running window (row 10)");
    await app.close();
    assert.deepEqual(openList(), [], "closing Moebius B7 empties the open list"); step("closing Moebius B7 empties the open list");
    console.log("M0.2 checkpoint: all passed");
})().catch((err) => { console.error("FAILED:", err.message); process.exit(1); });
