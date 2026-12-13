# Etymolog bugs

Found while testing the glyph editor on iPad (2026-10-17).

**All three fixed 2026-10-17 in `eb061b504` (merged `ded65b177`, unpushed).** Still needs a real iPad check: a finger tap on a stroke with Select / Node, press-and-hold on a Parts chip, and the tooltip on a tool press.

- **1** — tools show a name + usage tooltip on hover, keyboard focus and finger press. The tooltip replaces the native `title`, which never appears on a tablet.
- **2** — chips, palette tiles and tool buttons no longer allow text selection, the iOS callout or the tap highlight.
- **3** — the dead buttons were Select (arrow icon) and Edit nodes. With a mouse they always worked. On a tablet their hit radius (6–10 px) was too small for a fingertip, so taps on strokes missed. Touch now gets ≥22 px. On an empty canvas they now say "draw a mark first". Editor notices moved over the canvas, because under it they were off-screen on the iPad. Hover styling is now limited to real-hover devices, so it no longer sticks after a tap and turns the button into a blank square.

## 1. Draw toolbar has no hover tooltips

Every tool in the left-hand draw SVG toolbar (the vertical column next to the canvas) needs a hover tooltip naming the tool, so icon-only buttons are self-explanatory.

## 2. Parts chips get selected on press-and-hold

In the Parts section, pressing and holding a chip (for example "Hats") turns it blue/selected, as if it were a text selection or a long-press highlight. Expected: a press should not leave a selected or highlighted state behind. Likely a missing `user-select: none` and/or touch-callout suppression on the chip buttons.

## 3. Top-left tool button does nothing

The top two buttons in the left-hand tool column (the pen-nib icon and the node/path icon, circled in the screenshot) appear to do nothing when tapped. Needs confirming which of the two is the dead one; both may be unwired.
