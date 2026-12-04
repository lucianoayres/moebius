# Moebius B7 command line

`moebius-b7` is the modified Moebius that B7 Studio drives. The stock `moebius` command is the
original Moebius and doesn't understand any of this. Built-in help: `moebius-b7 --help`.

## Everyday examples

```sh
moebius-b7 piece.ans                     # open (in the running window, if Moebius B7 is open)
moebius-b7 piece.ans:120                 # open at row 120 (same as --row 120)
moebius-b7 --new ~/ansi/1-wip/night/night.ans --columns 80 --rows 50 --guide instagram
moebius-b7 study.ans --reference ref.jpg --timer 30     # reference layer + 30-minute countdown
moebius-b7 copy.ans --view                # read-only: shows a banner, refuses to save
moebius-b7 piece.ans --history            # automatic history on for this piece (--no-history: off)
moebius-b7 --connect host:80 --pass-file ~/.pw --row 530  # join a Moebius server at a row
moebius-b7 export piece.ans --png piece.png --width 320   # PNG without opening a window
moebius-b7 export piece.ans --png part.png --rows 901-1900 # only those rows, full resolution
moebius-b7 info piece.ans --json          # size, font, iCE colours and SAUCE as JSON
moebius-b7 --version --json               # version + capabilities (B7 Studio reads this)
```

The password for `--connect` comes from `--pass-file` or the `MOEBIUS_PASS` environment variable,
never the command line (other users can see command lines).

## Full reference (`moebius-b7 --help`)

```
Moebius B7, a modified Moebius for the Blocktronics workflow.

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
  --guide NAME            turn a guide on: smallscale, square, instagram, fileid, petscii
  --reference IMAGE       load IMAGE as the reference layer
  --timer MINUTES         show a countdown in a bar at the top
  --view                  read-only: shows a banner and refuses to save
  --history / --no-history  turn automatic history on/off for these pieces (remembered in local/):
                          a dated copy in local/ at most every 10 minutes, thinned over time
  --banner TEXT           show TEXT in a bar at the top (e.g. "Editing a template")
  --pass-file FILE        password for --connect (or MOEBIUS_PASS); never put it on the command line
  --version [--json]      version; with --json also the capabilities B7 Studio can use
  --help                  this text
```

## Automatic history

With history on (`--history`, remembered in the piece's `local/.history.json`), you just keep saving
`<piece>.ans`. Each save may also leave a dated copy in `local/`, like `daydream-2026-12-04-1502.ans`:
the first save of a session, then at most one copy every 10 minutes (saves that changed nothing make
none). Old copies thin out: every copy from the last day, the last one per hour for a week, per day for
90 days, then per week. Only those dated copies are ever created or removed; your own files in `local/`
and `published/` are never touched. B7 Studio turns this on for new pieces (you can untick it) and shows
each piece's history with Open beside and Restore.

## Where things are

- Settings: `~/.config/Moebius B7/` (copied from stock Moebius's settings on first start).
- Last cursor row per saved file (for B7 Studio's "Resume"): `~/.local/state/moebius-b7/sessions.json`.
- Build and install: `npm run build:b7 && npm run install:b7`.
