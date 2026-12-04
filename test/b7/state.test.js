const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

test("records the last cursor per file atomically, and reads it back", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "b7-state-"));
    process.env.MOEBIUS_B7_STATE = dir;
    const state = require("../../app/b7/state");
    assert.deepEqual(state.read_sessions(), {});
    state.record_cursor("/art/a.ans", {row: 77, col: 3}, new Date("2026-12-04T10:00:00Z"));
    state.record_cursor("/art/b.ans", {row: 5}, new Date("2026-12-04T10:01:00Z"));
    state.record_cursor("/art/a.ans", {row: 80, col: 0}, new Date("2026-12-04T10:02:00Z"));
    assert.deepEqual(state.read_sessions(), {
        "/art/a.ans": {row: 80, col: 0, at: "2026-12-04T10:02:00.000Z"},
        "/art/b.ans": {row: 5, col: 0, at: "2026-12-04T10:01:00.000Z"},
    });
    assert.deepEqual(fs.readdirSync(dir), ["sessions.json"], "no temp files left behind");
    state.record_cursor(undefined, {row: 1});
    state.record_cursor("/art/c.ans", {row: "x"});
    assert.equal(Object.keys(state.read_sessions()).length, 2, "ignores unsaved docs and bad rows");
});
