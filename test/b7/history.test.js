const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const history = require("../../app/b7/history");

const at = (s) => new Date(s);

test("snapshot names: <piece>-YYYY-MM-DD-HHMM.ans in local/, parsed back to their time", () => {
    assert.equal(history.snapshotName("daydream", at("2026-12-04T15:02:30")), "daydream-2026-12-04-1502.ans");
    assert.deepEqual(history.parseSnapshot("daydream", "daydream-2026-12-04-1502.ans"), at("2026-12-04T15:02:00"));
    assert.equal(history.parseSnapshot("daydream", "daydream-05.ans"), null, "hand-made saves are not snapshots");
    assert.equal(history.parseSnapshot("daydream", "daydream-phone-2026-11-30.ans"), null);
    assert.equal(history.parseSnapshot("other", "daydream-2026-12-04-1502.ans"), null);
});

test("10-minute spacing: first save of a session, then only after 10 minutes (the table example)", () => {
    let last = null; const made = [];
    for (const t of ["15:02", "15:05", "15:09", "15:13", "15:14", "15:20", "15:26"]) {
        const now = at(`2026-12-04T${t}:00`);
        if (history.dueForSnapshot(last, now, 10)) { made.push(t); last = now; }
    }
    assert.deepEqual(made, ["15:02", "15:13", "15:26"]);
    assert.equal(history.dueForSnapshot(null, at("2026-12-04T15:00:00"), 0), true);
});

test("thinning keeps every snapshot of the last day, one per hour for a week, per day for 90 days, per week after", () => {
    const now = at("2026-12-04T16:00:00");
    const names = [
        "2026-12-04-1502", "2026-12-04-1513", "2026-12-04-1526",            // today: all kept
        "2026-12-03-1402", "2026-12-03-1455", "2026-12-03-1501",            // this week: last per hour
        "2026-11-25-1010", "2026-11-25-1726",                               // >7 days: last per day
        "2026-08-03-1200", "2026-08-05-1200", "2026-08-12-1200",            // >90 days: last per ISO week
    ].map((s) => `daydream-${s}.ans`);
    const {keep, remove} = history.thin("daydream", names, now);
    assert.deepEqual(remove.sort(), ["daydream-2026-08-03-1200.ans", "daydream-2026-11-25-1010.ans", "daydream-2026-12-03-1402.ans"].sort());
    assert.ok(keep.includes("daydream-2026-12-03-1455.ans") && keep.includes("daydream-2026-12-03-1501.ans"));
    assert.ok(keep.includes("daydream-2026-08-05-1200.ans") && keep.includes("daydream-2026-08-12-1200.ans"));
    assert.ok(["1502", "1513", "1526"].every((t) => keep.includes(`daydream-2026-12-04-${t}.ans`)));
});

test("on save: copies the saved file into local/ when due, skips identical content, thins, never touches other files", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "b7-hist-"));
    const file = path.join(dir, "daydream.ans");
    fs.mkdirSync(path.join(dir, "local"));
    fs.writeFileSync(path.join(dir, "local", "daydream-05.ans"), "hand-made");
    history.enable(file);
    assert.equal(history.enabled(file), true);
    const save = (content, t) => { fs.writeFileSync(file, content); return history.afterSave(file, at(t)); };
    assert.equal(save("v1", "2026-12-04T15:02:00").made, "daydream-2026-12-04-1502.ans");
    assert.equal(save("v2", "2026-12-04T15:05:00").made, null, "too soon");
    assert.equal(save("v2", "2026-12-04T15:13:00").made, "daydream-2026-12-04-1513.ans");
    assert.equal(save("v2", "2026-12-04T15:30:00").made, null, "same content as the last snapshot");
    assert.equal(fs.readFileSync(path.join(dir, "local", "daydream-2026-12-04-1513.ans"), "utf8"), "v2");
    assert.equal(fs.readFileSync(path.join(dir, "local", "daydream-05.ans"), "utf8"), "hand-made");
    history.disable(file);
    assert.equal(history.enabled(file), false);
    assert.equal(save("v3", "2026-12-04T16:00:00").made, null, "off: no snapshots");
});
