// Moebius B7: headless export/info, run in a hidden window by app/b7/main.js. Uses Moebius's own
// renderer so previews match the editor (font, 9px mode, iCE colours). Tall pieces are rendered in
// 100-row chunks and scaled down to stay under Chromium's canvas size limit.
const electron = require("electron");
const fs = require("fs");
const libtextmode = require("../libtextmode/libtextmode");

const MAX_HEIGHT = 30000;
const job = JSON.parse(decodeURIComponent(new URLSearchParams(location.search).get("job")));

function info_of(doc) {
    return {
        columns: doc.columns, rows: doc.rows, font_name: doc.font_name,
        use_9px_font: !!doc.use_9px_font, ice_colors: !!doc.ice_colors,
        title: (doc.title || "").trim(), author: (doc.author || "").trim(), group: (doc.group || "").trim(),
        date: (doc.date || "").trim(), comments: (doc.comments || "").trim(),
    };
}

async function export_png(doc, file, width, rows) {
    const render = await libtextmode.render_split(doc);
    let collection = doc.ice_colors ? render.ice_color_collection : render.blink_off_collection;
    let height = render.height, skip = 0;
    if (rows) {
        // Only rows [first, last] (1-based), at full resolution: B7 Studio's sharp server-map tiles.
        const fh = render.font.height, first = Math.min(rows[0], doc.rows) - 1, last = Math.min(rows[1], doc.rows) - 1;
        const chunk = render.maximum_rows;
        collection = collection.slice(Math.floor(first / chunk), Math.floor(last / chunk) + 1);
        skip = (first % chunk) * fh;
        height = (last - first + 1) * fh;
    }
    let scale = width ? width / render.width : 1;
    scale = Math.min(scale, MAX_HEIGHT / height);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(render.width * scale));
    out.height = Math.max(1, Math.round(height * scale));
    const ctx = out.getContext("2d");
    ctx.imageSmoothingEnabled = scale < 1;
    let y = -skip;
    for (const canvas of collection) {
        ctx.drawImage(canvas, 0, Math.round(y * scale), out.width, Math.round(canvas.height * scale));
        y += canvas.height;
    }
    fs.writeFileSync(file, out.toDataURL("image/png").split(";base64,").pop(), "base64");
    return {width: out.width, height: out.height, scale, font_width: render.font.width, font_height: render.font.height};
}

(async () => {
    try {
        if (!fs.existsSync(job.file) || !fs.statSync(job.file).isFile()) throw new Error(`no such file: ${job.file}`);
        const doc = await libtextmode.read_file(job.file);
        const result = {ok: true, file: job.file, ...info_of(doc)};
        if (job.command === "export") result.png = {file: job.png, ...(await export_png(doc, job.png, job.width, job.rows))};
        electron.ipcRenderer.send("b7_job_done", result);
    } catch (err) {
        electron.ipcRenderer.send("b7_job_done", {ok: false, file: job.file, error: err.message});
    }
})();
