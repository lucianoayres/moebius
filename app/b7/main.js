// Moebius B7: main-process side of the launch interface. Required first by app/moebius.js, before
// app/prefs.js reads the settings folder, so Moebius B7 gets its own name and settings.
const electron = require("electron");
const fs = require("fs");
const path = require("path");
const args = require("./args");
const state = require("./state");
const history = require("./history");

const app = electron.app;
const stock_user_data = app.getPath("userData");
app.setName("Moebius B7");
const b7_user_data = path.join(app.getPath("appData"), "Moebius B7");
app.setPath("userData", b7_user_data);

// First run: start from the stock Moebius settings (nick, group, servers, F-keys) instead of defaults.
try {
    // Stock Moebius uses "Moebius" (packaged) or "moebius" (run from source).
    const stock_prefs = ["Moebius", "moebius"].map((n) => path.join(path.dirname(stock_user_data), n, "preferences.json")).find((f) => fs.existsSync(f));
    const b7_prefs = path.join(b7_user_data, "preferences.json");
    if (!fs.existsSync(b7_prefs) && stock_prefs) {
        fs.mkdirSync(b7_user_data, {recursive: true});
        fs.copyFileSync(stock_prefs, b7_prefs);
    }
} catch (err) {
    // Not fatal: defaults are used.
}

let launch;
try {
    launch = args.parse(process.argv, {default_app: process.defaultApp});
} catch (err) {
    console.error(`moebius-b7: ${err.message}\nTry: moebius-b7 --help`);
    app.exit(2);
    launch = {command: "noop"};
}

const headless = ["help", "version", "export", "info", "noop"].includes(launch.command);

if (launch.command === "help") {
    console.log(args.HELP);
    app.exit(0);
} else if (launch.command === "version") {
    const version = app.getVersion();
    console.log(launch.json ? JSON.stringify({name: "Moebius B7", version, b7: args.VERSION_B7, capabilities: args.CAPABILITIES, state_dir: state.state_dir()}) : `Moebius B7 ${version} (b7.${args.VERSION_B7})`);
    app.exit(0);
}

// Headless jobs render in a hidden window, print a JSON result and exit. They never take the
// single-instance lock, so B7 Studio can make previews while Moebius is open.
if (launch.command === "export" || launch.command === "info") {
    app.whenReady().then(() => {
        const win = new electron.BrowserWindow({show: false, webPreferences: {nodeIntegration: true, contextIsolation: false}});
        const job = encodeURIComponent(JSON.stringify(launch));
        // Safety net: a file the reader can't handle must not leave a hidden process running.
        const guard = setTimeout(() => {
            console.log(JSON.stringify({ok: false, file: launch.file, error: "timed out reading the file"}));
            app.exit(1);
        }, 60000);
        electron.ipcMain.once("b7_job_done", (event, result) => {
            clearTimeout(guard);
            console.log(JSON.stringify(result));
            app.exit(result.ok ? 0 : 1);
        });
        win.loadFile(path.join(__dirname, "export.html"), {search: `job=${job}`});
    });
}

let got_lock = true;
if (!headless) {
    got_lock = app.requestSingleInstanceLock();
    if (!got_lock) app.exit(0);
}

function read_pass(pass_file) {
    if (process.env.MOEBIUS_PASS) return process.env.MOEBIUS_PASS;
    if (!pass_file) return "";
    return fs.readFileSync(pass_file, "utf-8").split("\n")[0].trim();
}

const editor_opts = (l) => {
    const o = {row: l.row, guide: l.guide, reference: l.reference, timer: l.timer, view: l.view, banner: l.banner};
    Object.keys(o).forEach((k) => o[k] === undefined && delete o[k]);
    return Object.keys(o).length ? o : null;
};

// Carry out a parsed launch with the functions app/moebius.js already has. Returns false when there
// was nothing to do (so Moebius shows its splash screen as before).
// --history / --no-history: remember the choice in the piece's local/ (app/b7/history.js).
function set_history(file, on) {
    if (on === undefined || !file) return;
    if (on) history.enable(file); else history.disable(file);
}

async function run(l, api) {
    if (l.command === "open") {
        for (const f of l.files) if (fs.existsSync(f.file)) set_history(f.file, l.history);
        const files = l.files.filter((f) => fs.existsSync(f.file) && fs.statSync(f.file).isFile());
        for (const f of l.files) if (!files.includes(f)) console.error(`moebius-b7: no such file: ${f.file}`);
        for (const f of files) await api.open_file(f.file, editor_opts({...l, row: f.row}));
        return files.length > 0;
    }
    if (l.command === "new") {
        if (l.file && fs.existsSync(l.file)) {
            console.error(`moebius-b7: ${l.file} already exists, opening it instead`);
            await api.open_file(l.file, editor_opts(l));
            return true;
        }
        if (l.file) fs.mkdirSync(path.dirname(l.file), {recursive: true});
        set_history(l.file, l.history);
        const win = await api.new_document({columns: l.columns, rows: l.rows, font_name: l.font_name, use_9px_font: l.use_9px_font, ice_colors: l.ice_colors, title: l.title, author: l.author, group: l.group});
        win.send("b7_options", {...(editor_opts(l) || {}), new_file: l.file});
        return true;
    }
    if (l.command === "connect") {
        const win = await api.connect_to_server(l.server, read_pass(l.pass_file));
        const o = editor_opts(l);
        if (o) win.send("b7_options", o);
        return true;
    }
    return false;
}

// Open files, per window (set_file comes from the editor when a file is opened or saved under a name).
const open_files = new Map();
const publish_open = () => { try { state.set_open([...open_files.values()]); } catch (err) { /* not fatal */ } };
if (!headless) {
    electron.ipcMain.on("set_file", (event, {id, file}) => { open_files.set(id, file); publish_open(); });
    app.on("browser-window-created", (event, win) => {
        const id = win.id;
        win.on("closed", () => { if (open_files.delete(id)) publish_open(); });
    });
    app.on("will-quit", () => { open_files.clear(); publish_open(); });
}

// After every successful save: a dated copy in local/ when history is on and one is due.
electron.ipcMain.on("b7_saved", (event, {file}) => {
    try {
        history.afterSave(file);
    } catch (err) {
        console.error(`moebius-b7: history: ${err.message}`);
    }
});

electron.ipcMain.on("b7_cursor", (event, {file, row, col}) => {
    try {
        state.record_cursor(file, {row, col});
    } catch (err) {
        console.error(`moebius-b7: could not record the cursor: ${err.message}`);
    }
});

module.exports = {launch, headless, got_lock, run, parse: args.parse};
