// Moebius B7: the command line. B7 Studio (and artists) drive Moebius through these arguments.
// Pure parsing, no Electron calls, so it can be tested with node --test.
const path = require("path");
const minimist = require("minimist");

const VERSION_B7 = "1";
const CAPABILITIES = ["row", "new", "guide", "reference", "timer", "view", "banner", "connect", "export-png", "info-json", "sessions", "single-instance"];
const GUIDES = ["smallscale", "square", "instagram", "fileid", "petscii"];

const HELP = `Moebius B7, a modified Moebius for the Blocktronics workflow.

Usage:
  moebius-b7 [file[:row] ...] [options]      open files (in the running window if there is one)
  moebius-b7 --new <file> [size options]     create a new piece at <file> and open it
  moebius-b7 --connect <server> [--row N]    join a Moebius server
  moebius-b7 export <file> --png <out.png> [--width N] [--rows A-B]   render a PNG without opening a window
  moebius-b7 info <file> --json              size, font, iCE colours and SAUCE as JSON

Options:
  --row N                 jump to row N (1-based); file.ans:N does the same
  --columns N --rows N    size for --new (default 80×25)
  --font NAME --9px --ice font, 9px mode and iCE colours for --new
  --title --author --group SAUCE for --new
  --guide NAME            turn a guide on: ${GUIDES.join(", ")}
  --reference IMAGE       load IMAGE as the reference layer
  --timer MINUTES         show a countdown in a bar at the top
  --view                  read-only: shows a banner and refuses to save
  --history / --no-history  turn automatic history on/off for these pieces (remembered in local/):
                          a dated copy in local/ at most every 10 minutes, thinned over time
  --banner TEXT           show TEXT in a bar at the top (e.g. "Editing a template")
  --pass-file FILE        password for --connect (or MOEBIUS_PASS); never put it on the command line
  --version [--json]      version; with --json also the capabilities B7 Studio can use
  --help                  this text
`;

// Electron passes its own executable (and "." in development) before the real arguments, and Chromium
// may add switches such as --no-sandbox. Return only the arguments meant for us.
function user_args(argv, default_app) {
    const rest = argv.slice(default_app ? 2 : 1);
    return rest.filter((a) => !/^--(no-sandbox|disable-gpu|enable-logging|inspect|remote-debugging-port|allow-file-access-from-files|user-data-dir)(=|$)/.test(a) && !a.startsWith("--original-process-start-time"));
}

function split_row(file) {
    const m = /^(.*\.[A-Za-z0-9]+):(\d+)$/.exec(file);
    return m ? {file: m[1], row: Number(m[2])} : {file, row: undefined};
}

function number(value, name, {min = 1, max = 100000} = {}) {
    if (value === undefined) return undefined;
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) throw new Error(`--${name} must be a whole number from ${min} to ${max}`);
    return n;
}

function parse(argv, {default_app = false, cwd = process.cwd()} = {}) {
    const raw = user_args(argv, default_app);
    // Not given = follow the piece's marker (app/b7/history.js), so this can't be a plain boolean.
    const history = raw.includes("--no-history") ? false : raw.includes("--history") ? true : undefined;
    const args = minimist(raw.filter((a) => a !== "--history" && a !== "--no-history"), {
        string: ["new", "font", "title", "author", "group", "guide", "reference", "banner", "connect", "pass-file", "png", "rows"],
        boolean: ["9px", "ice", "view", "help", "version", "json"],
        alias: {h: "help", v: "version"},
    });
    const abs = (f) => (f ? path.resolve(cwd, f) : f);
    const positional = args._.map(String);
    const sub = ["export", "info"].includes(positional[0]) ? positional.shift() : null;
    if (args.help) return {command: "help"};
    if (args.version) return {command: "version", json: args.json};
    if (sub === "export") {
        if (!positional[0] || !args.png) throw new Error("usage: moebius-b7 export <file> --png <out.png> [--width N]");
        const out = {command: "export", file: abs(positional[0]), png: abs(args.png), width: number(args.width, "width", {min: 16, max: 4096})};
        if (args.rows !== undefined) {
            const m = /^(\d+)-(\d+)$/.exec(String(args.rows));
            if (!m || Number(m[1]) < 1 || Number(m[2]) < Number(m[1])) throw new Error("--rows must look like 901-1900 (first-last, 1-based)");
            out.rows = [Number(m[1]), Number(m[2])];
        }
        return out;
    }
    if (sub === "info") {
        if (!positional[0]) throw new Error("usage: moebius-b7 info <file> --json");
        return {command: "info", file: abs(positional[0])};
    }
    if (args.guide && !GUIDES.includes(args.guide)) throw new Error(`--guide must be one of: ${GUIDES.join(", ")}`);
    const common = {
        row: number(args.row, "row"),
        guide: args.guide,
        reference: abs(args.reference),
        timer: number(args.timer, "timer", {min: 1, max: 600}),
        view: args.view,
        banner: args.banner,
        history,
    };
    if (args.connect) {
        return {command: "connect", server: args.connect, pass_file: abs(args["pass-file"]), ...common};
    }
    if (args.new !== undefined) {
        const file = args.new === "" ? undefined : abs(args.new);
        return {
            command: "new", file, ...common,
            columns: number(args.columns, "columns", {max: 2000}) || 80,
            rows: number(args.rows, "rows", {max: 10000}) || 25,
            font_name: args.font, use_9px_font: args["9px"], ice_colors: args.ice,
            title: args.title, author: args.author, group: args.group,
        };
    }
    const files = positional.map((f) => {
        const {file, row} = split_row(f);
        return {file: abs(file), row: row || common.row};
    });
    return {command: "open", files, ...common};
}

module.exports = {parse, user_args, HELP, CAPABILITIES, GUIDES, VERSION_B7};
