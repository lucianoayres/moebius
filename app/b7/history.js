// Moebius B7: automatic history. You keep saving <piece>.ans in place; when history is on for that piece
// (a marker file, local/.history.json), each save may also leave a dated copy in local/:
//   - spacing: the first save of a session, then at most one copy every N minutes (default 10);
//     a save whose content equals the latest copy makes none;
//   - thinning: every copy from the last day, the last one per hour for a week, per day for 90 days,
//     per ISO week after that.
// Only files named <piece>-YYYY-MM-DD-HHMM.ans are ever created or removed here: hand-made saves,
// phone imports and published/ are never touched.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const MARKER = ".history.json";
const pad = (n) => String(n).padStart(2, "0");
const stem = (file) => path.basename(file).replace(/\.[^.]+$/, "");
const localDir = (file) => path.join(path.dirname(file), "local");
const markerOf = (file) => path.join(localDir(file), MARKER);

function snapshotName(piece, d) {
    return `${piece}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.ans`;
}

function parseSnapshot(piece, name) {
    const esc = piece.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const m = new RegExp(`^${esc}-(\\d{4})-(\\d{2})-(\\d{2})-(\\d{2})(\\d{2})\\.ans$`).exec(name);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : null;
}

const dueForSnapshot = (last, now, everyMinutes) => !last || now - last >= everyMinutes * 60000;

function isoWeek(d) {
    const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const year = t.getUTCFullYear();
    return `${year}-W${Math.ceil(((t - Date.UTC(year, 0, 1)) / 864e5 + 1) / 7)}`;
}

function thin(piece, names, now) {
    const DAY = 864e5;
    const snaps = names.map((name) => ({name, at: parseSnapshot(piece, name)})).filter((s) => s.at).sort((a, b) => a.at - b.at);
    const lastOf = new Map();
    for (const s of snaps) {
        const age = now - s.at;
        const key = age < DAY ? `all:${s.name}`
            : age < 7 * DAY ? `hour:${s.name.slice(0, -6)}`
                : age < 90 * DAY ? `day:${s.name.slice(0, -8)}`
                    : `week:${isoWeek(s.at)}`;
        lastOf.set(key, s.name); // sorted oldest → newest: the last one written wins
    }
    const keep = new Set(lastOf.values());
    return {keep: snaps.filter((s) => keep.has(s.name)).map((s) => s.name), remove: snaps.filter((s) => !keep.has(s.name)).map((s) => s.name)};
}

function enabled(file) {
    return fs.existsSync(markerOf(file));
}

function settings(file) {
    try { return {every: 10, ...JSON.parse(fs.readFileSync(markerOf(file), "utf-8"))}; } catch (err) { return {every: 10}; }
}

function enable(file, {every = 10} = {}, now = new Date()) {
    fs.mkdirSync(localDir(file), {recursive: true});
    fs.writeFileSync(markerOf(file), JSON.stringify({every, since: now.toISOString()}, null, 1));
}

function disable(file) {
    try { fs.unlinkSync(markerOf(file)); } catch (err) { /* already off */ }
}

const digest = (f) => crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex");

/** Call after <file> was saved. Returns {made: name|null, removed: [names]}. */
function afterSave(file, now = new Date()) {
    if (!file || !enabled(file) || !fs.existsSync(file)) return {made: null, removed: []};
    const piece = stem(file), dir = localDir(file);
    const names = fs.readdirSync(dir).filter((n) => parseSnapshot(piece, n));
    const latest = names.map((n) => ({n, at: parseSnapshot(piece, n)})).sort((a, b) => b.at - a.at)[0];
    let made = null;
    if (dueForSnapshot(latest ? latest.at : null, now, settings(file).every) && !(latest && digest(path.join(dir, latest.n)) === digest(file))) {
        made = snapshotName(piece, now);
        if (!fs.existsSync(path.join(dir, made))) fs.copyFileSync(file, path.join(dir, made));
        names.push(made);
    }
    const {remove} = thin(piece, names, now);
    for (const n of remove) fs.unlinkSync(path.join(dir, n));
    return {made, removed: remove};
}

module.exports = {MARKER, snapshotName, parseSnapshot, dueForSnapshot, thin, enabled, enable, disable, afterSave, isoWeek};
