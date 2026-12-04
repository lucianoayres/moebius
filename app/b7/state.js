// Moebius B7: where B7 Studio can read what Moebius knows. sessions.json records, for every saved file,
// the last cursor position, so the dashboard can offer "Resume at row N" and "where you left off".
// Location: $XDG_STATE_HOME/moebius-b7 (default ~/.local/state/moebius-b7), or MOEBIUS_B7_STATE.
const fs = require("fs");
const path = require("path");
const os = require("os");

function state_dir() {
    if (process.env.MOEBIUS_B7_STATE) return process.env.MOEBIUS_B7_STATE;
    const base = process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state");
    return path.join(base, "moebius-b7");
}

function sessions_file() {
    return path.join(state_dir(), "sessions.json");
}

function read_sessions() {
    try {
        return JSON.parse(fs.readFileSync(sessions_file(), "utf-8"));
    } catch (err) {
        return {};
    }
}

// Atomic write: B7 Studio may read the file at any moment.
function record_cursor(file, {row, col}, now = new Date()) {
    if (!file || !Number.isInteger(row)) return;
    const sessions = read_sessions();
    sessions[path.resolve(file)] = {row, col: Number.isInteger(col) ? col : 0, at: now.toISOString()};
    fs.mkdirSync(state_dir(), {recursive: true});
    const tmp = `${sessions_file()}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(sessions, null, 1));
    fs.renameSync(tmp, sessions_file());
}

// Files open in this Moebius B7 (single instance), so B7 Studio never moves a piece being edited.
function open_file_path() {
    return path.join(state_dir(), "open.json");
}

function set_open(files) {
    fs.mkdirSync(state_dir(), {recursive: true});
    const tmp = `${open_file_path()}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({pid: process.pid, files: [...new Set(files.map((f) => path.resolve(f)))]}));
    fs.renameSync(tmp, open_file_path());
}

function read_open() {
    try {
        const {pid, files} = JSON.parse(fs.readFileSync(open_file_path(), "utf-8"));
        process.kill(pid, 0); // throws if that Moebius B7 is gone
        return files;
    } catch (err) {
        return [];
    }
}

module.exports = {state_dir, sessions_file, read_sessions, record_cursor, set_open, read_open};
