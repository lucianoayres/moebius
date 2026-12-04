// Moebius B7: editor-side hooks for the launch interface. Required by app/controller.js in every
// document window. Applies options sent by app/b7/main.js once the document is ready, and reports the
// cursor position so B7 Studio can offer "Resume at row N".
const electron = require("electron");
const {on, send} = require("../senders");
const doc = require("../document/doc");
const cursor = require("../document/tools/cursor");

const GUIDE_CHANNEL = {smallscale: "smallscale", square: "square", instagram: "instagram", fileid: "file_id", petscii: "petscii"};
let ready = false;
let pending = null;
let read_only = false;
let bar = null;
let timer = null;

function show_bar(html, tone = "info") {
    if (!bar) {
        bar = document.createElement("div");
        bar.id = "b7_bar";
        bar.style.cssText = "position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;padding:5px 14px;border-radius:999px;font:12px system-ui,sans-serif;box-shadow:0 4px 16px #0008;pointer-events:none";
        document.body.appendChild(bar);
    }
    const tones = {info: ["#1f2a1d", "#d8e0ad", "#4b5a43"], warn: ["#3a2a17", "#f0c674", "#6b5328"], done: ["#5a1f1f", "#ffd6d6", "#8a3a3a"]};
    const [bg, fg, border] = tones[tone];
    Object.assign(bar.style, {background: bg, color: fg, border: `1px solid ${border}`});
    bar.innerHTML = html;
}

function bar_text(opts, extra = "") {
    const parts = [];
    if (opts.view) parts.push("<b>Read-only copy</b>: changes can't be saved");
    if (opts.banner) parts.push(`<b>${escape_html(opts.banner)}</b>`);
    if (extra) parts.push(extra);
    return parts.join(" · ");
}

function escape_html(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;"}[c]));
}

function start_timer(opts) {
    const end = Date.now() + opts.timer * 60000;
    clearInterval(timer);
    const tick = () => {
        const left = Math.max(0, end - Date.now());
        const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
        if (left === 0) {
            clearInterval(timer);
            show_bar(bar_text(opts, "<b>Time's up</b>: save when you're ready"), "done");
        } else {
            show_bar(bar_text(opts, `Study timer <b>${mm}:${String(ss).padStart(2, "0")}</b>`), opts.view ? "warn" : "info");
        }
    };
    tick();
    timer = setInterval(tick, 1000);
}

function load_reference(file) {
    const image = electron.nativeImage.createFromPath(file);
    if (image.isEmpty()) return;
    const el = document.getElementById("reference_image");
    el.style.backgroundImage = `url(${image.toDataURL()})`;
    el.style.opacity = 0.4;
    send("enable_reference_image");
}

async function apply(opts) {
    if (opts.new_file) {
        doc.file = opts.new_file;
        await doc.save();
    }
    if (opts.view) {
        read_only = true;
    }
    if (opts.guide && GUIDE_CHANNEL[opts.guide]) {
        electron.ipcRenderer.emit(`toggle_${GUIDE_CHANNEL[opts.guide]}_guide`, {}, true);
    }
    if (opts.reference) load_reference(opts.reference);
    if (opts.row) {
        const row = Math.max(0, Math.min(doc.rows, opts.row) - 1);
        try {
            cursor.move_to(Math.min(cursor.x || 0, doc.columns - 1), row);
        } catch (err) {
            // The cursor may be hidden (e.g. brush mode): scrolling is enough.
        }
        doc.emit("goto_row", row);
    }
    if (opts.timer) {
        start_timer(opts);
    } else if (opts.view || opts.banner) {
        show_bar(bar_text(opts), opts.view ? "warn" : "info");
    }
}

on("b7_options", (event, opts) => {
    if (ready) apply(opts);
    else pending = opts;
});

doc.on("ready", () => {
    ready = true;
    if (pending) {
        const opts = pending;
        pending = null;
        apply(opts);
    }
});

// Read-only: refuse to save, explain why.
const original_save = doc.save.bind(doc);
doc.save = async (...a) => {
    if (read_only) {
        show_bar("<b>Read-only copy</b>: use Save As to keep your own version", "warn");
        return;
    }
    await original_save(...a);
    if (doc.file) send("b7_saved", {file: doc.file});
    report_cursor(true);
};

let last_report = "";
function report_cursor(force = false) {
    if (!doc.file || doc.connection || read_only) return;
    const key = `${doc.file}:${cursor.y}:${cursor.x}`;
    if (!force && key === last_report) return;
    last_report = key;
    send("b7_cursor", {file: doc.file, row: (cursor.y || 0) + 1, col: cursor.x || 0});
}
setInterval(() => report_cursor(), 15000);
window.addEventListener("beforeunload", () => report_cursor(true));

module.exports = {apply, is_read_only: () => read_only};
