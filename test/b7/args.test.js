const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const {parse, user_args} = require("../../app/b7/args");

const exe = "/opt/moebius-b7/moebius-b7";
const p = (...a) => parse([exe, ...a], {cwd: "/work"});

test("packaged app: arguments start after the executable; Chromium switches are dropped", () => {
    assert.deepEqual(user_args([exe, "--no-sandbox", "a.ans"], false), ["a.ans"]);
    assert.deepEqual(user_args(["electron", ".", "a.ans"], true), ["a.ans"]);
});

test("opens files, resolving relative paths, with file:row and --row", () => {
    const r = p("one.ans:120", "/abs/two.ans", "--row", "7");
    assert.equal(r.command, "open");
    assert.deepEqual(r.files, [{file: "/work/one.ans", row: 120}, {file: "/abs/two.ans", row: 7}]);
});

test("a path with a colon but no row stays a path", () => {
    assert.deepEqual(p("weird:name.ans").files, [{file: "/work/weird:name.ans", row: undefined}]);
});

test("--new with size, font and SAUCE; defaults to 80x25", () => {
    const r = p("--new", "pieces/x.ans", "--columns", "160", "--rows", "100", "--9px", "--ice", "--title", "T", "--guide", "square");
    assert.equal(r.command, "new");
    assert.equal(r.file, path.resolve("/work", "pieces/x.ans"));
    assert.equal(r.columns, 160); assert.equal(r.rows, 100);
    assert.equal(r.use_9px_font, true); assert.equal(r.ice_colors, true);
    assert.equal(r.title, "T"); assert.equal(r.guide, "square");
    assert.equal(p("--new", "y.ans").columns, 80);
    assert.equal(p("--new", "y.ans").rows, 25);
});

test("study options: reference, timer, banner, view", () => {
    const r = p("s.ans", "--reference", "ref.jpg", "--timer", "30", "--banner", "Editing a template", "--view");
    assert.equal(r.reference, "/work/ref.jpg"); assert.equal(r.timer, 30);
    assert.equal(r.banner, "Editing a template"); assert.equal(r.view, true);
});

test("connect takes a password file, never a password", () => {
    const r = p("--connect", "example.org/ansi", "--pass-file", "pw.txt", "--row", "1080");
    assert.deepEqual([r.command, r.server, r.pass_file, r.row], ["connect", "example.org/ansi", "/work/pw.txt", 1080]);
    assert.equal("pass" in r, false);
});

test("export and info subcommands", () => {
    assert.deepEqual(p("export", "a.ans", "--png", "out/a.png", "--width", "320"), {command: "export", file: "/work/a.ans", png: "/work/out/a.png", width: 320});
    assert.deepEqual(p("info", "a.ans", "--json"), {command: "info", file: "/work/a.ans"});
    assert.throws(() => p("export", "a.ans"), /usage/);
});

test("help and version win over everything else", () => {
    assert.equal(p("a.ans", "--help").command, "help");
    assert.deepEqual(p("--version", "--json"), {command: "version", json: true});
});

test("rejects bad numbers and unknown guides with a clear message", () => {
    assert.throws(() => p("a.ans", "--row", "0"), /--row must be a whole number/);
    assert.throws(() => p("a.ans", "--row", "abc"), /--row/);
    assert.throws(() => p("--new", "a.ans", "--columns", "99999"), /--columns/);
    assert.throws(() => p("a.ans", "--guide", "huge"), /--guide must be one of/);
    assert.throws(() => p("a.ans", "--timer", "0"), /--timer/);
});

test("export --rows renders a range of rows (1-based, inclusive)", () => {
    assert.deepEqual(p("export", "a.ans", "--png", "o.png", "--rows", "901-1900"), {command: "export", file: "/work/a.ans", png: "/work/o.png", width: undefined, rows: [901, 1900]});
    assert.throws(() => p("export", "a.ans", "--png", "o.png", "--rows", "50-10"), /--rows/);
    assert.throws(() => p("export", "a.ans", "--png", "o.png", "--rows", "x"), /--rows/);
});

test("--history / --no-history turn automatic history on or off for the files", () => {
    assert.equal(p("a.ans", "--history").history, true);
    assert.equal(p("a.ans", "--no-history").history, false);
    assert.equal(p("a.ans").history, undefined);
    assert.equal(p("--new", "n.ans", "--history").history, true);
});
