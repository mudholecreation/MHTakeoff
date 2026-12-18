# MHTakeoff — Version 1.2

A line-based PDF takeoff and pricing tool designed for mirrors, shelving, and counted items. No subscription, server database, API key or AI token is required.

## Quick start

1. Extract the ZIP. Keep the entire contents of the MHTakeoff directory together.
2. To run on your own computer, serve the directory with a static HTTP server (do not double-click index.html; modern browsers restrict local JavaScript modules and PDF workers).
   - With Python installed: open Terminal or Command Prompt in the extracted directory and run `python -m http.server 8000` (or `python3 -m http.server 8000`).
   - Open `http://localhost:8000` in a recent Chrome or Edge browser.
3. A two-page practice plan loads automatically. Click **Scale**, enter 10 ft and 0 in, then click-drag along the reference dimension labeled 10'-0".
4. Click a tool on the left and drag a line. The right panel updates immediately.
5. Use **Open PDF** to load your own construction drawing.

## Tools

| Tool | What it does |
|---|---|
| Scale | Calibrate each PDF sheet against a known written length in feet and inches. |
| Shelves (S) | Drag one length line for linear feet (LF). |
| Stacks (T) | Enter a whole-number Stack Count (default 2), then drag one shelf length. Quantity = count × length, added to Shelving LF. The line displays the count, e.g. 5x 6.00 ft. |
| 42″ Mirror (M) | Drag one width line. Uses a fixed 42-inch (3.5 ft) height; quantity = width × 3.5 SF. |
| Custom (H) | Enter a positive Variable (decimals allowed, default 1), then drag a single line. Quantity = length × Variable (LF). The Custom category has its own rate per LF and total. |
| Count (N) | Click to count one each (EA). |
| Select (A) | Click a measured line or marker, then Delete. You can also select or delete from the right panel. |
| Pan (V) | Click-drag to move around a zoomed drawing. |
| Undo | Remove the last measurement. Ctrl+Z also works. |

Normal dragging locks to whichever is closer: horizontal or vertical. Hold **Shift** during the drag to measure at any angle. Release Shift to return to horizontal/vertical locking.

The quantities and prices on the right cover **all pages** in the current PDF. Each sheet has its own calibration. When you recalibrate a page, existing quantities on that page are updated. Only one scale per page is supported; if a page includes multiple differently scaled details, do not measure across them without separating those details into their own pages or manually checking dimensions.

### Practice targets

- Page 1: the 10 ft calibration line; one 12 ft shelf, a 6 ft wide × 42 in mirror (21 SF), and an 8 ft wide dimension you can use to practice the Custom LF tool.
- Page 2: its own 10 ft reference; shelves of 8 ft and 6 ft, and a diagonal example.

To practice Stacks, select Stacks, enter 5, and measure the 12 ft shelf: it adds 60 LF to Shelving and the line reads 5x 12.00 ft. Each measurement stores its count independently. Change it to 2 for a high/low shelf without altering prior lines.

To practice Custom, select Custom, enter 2.5 in Variable, and draw along a 6 ft line. The label reads 2.5x 6.00 ft and adds 15 LF to Custom, not Shelving. The Variable is stored with each individual line.

Set prices in the right panel. All prices start at zero so you can enter approved company rates. The tool uses unrounded measurement quantities for multiplication, but displayed quantities are rounded to two decimal places.

## Save, export, and print

- **Save project:** downloads a .mhtakeoff project file containing the original PDF, scales, measurements and prices. Keep this file private; it contains your drawing.
- **Open project:** restores a saved .mhtakeoff file. Older projects remain readable. Old custom mirror square-foot measurements are preserved in a separate Custom mirrors (old) category only if the project contains them. Their rates stay separate from the new Custom LF rate. Newly saved projects use version 3 and must be reopened with Version 1.2 or later.
- **Export CSV:** downloads line-item quantities, rates, totals and estimated total, including Stack Count and Variable columns and the original measured length.
- **Print:** opens a print-friendly estimate (not a marked-up drawing).
- Projects are not automatically saved to the cloud. Save explicitly before closing or opening another PDF.

## GitHub hosting

The app is a static website and can be deployed on compatible static hosting. Before using GitHub Pages for a work-related tool, check its terms and your employer's permission to publish the code. Never put customer drawings or .mhtakeoff job files in a public repository.

### Recommended: GitHub Desktop
1. Create a local repository named MHTakeoff in GitHub Desktop.
2. Copy everything inside the extracted MHTakeoff folder into the repository root. The root should contain index.html, styles.css, app.js, measure.mjs, practice-plan.pdf, vendor/, and this README.
3. Commit the files, then publish the repository to GitHub. Free GitHub Pages on eligible public repositories makes source code public; do not include private data.
4. In the GitHub repository, go to Settings → Pages → Build and deployment → Deploy from a branch.
5. Choose main and / (root), then Save. The Pages settings will show the published URL when deployment completes.

### Alternative: Git command line
Create an empty repository, then from inside the extracted MHTakeoff directory:

```sh
git init
git add .
git commit -m "Initial MHTakeoff version"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/MHTakeoff.git
git push -u origin main
```

Then enable Pages as above. GitHub's web upload interface may require several batches because PDF.js includes multiple resource files. Using GitHub Desktop or Git avoids this limitation.

## Customize

- index.html: workspace structure and tool labels.
- styles.css: layout, colors and styling.
- app.js: PDF handling, tool interactions, drawing, pricing and exports.
- measure.mjs: line geometry and calculation functions.
- vendor/pdfjs/: bundled Mozilla PDF.js renderer and worker, version 5.6.205, with its license and resource files. There are no third-party CDN calls.

## Accuracy and limitations

This is a starter estimating application, not a certified quantity survey or quoting system. Verify every dimension and product requirement against authoritative written dimensions; drawings may be distorted, use different scales or not be to scale. The 42-inch mirror tool uses a fixed 42-inch height; Custom is now a separate linear-foot tool, not a mirror-area tool. No polygons, area drawing, material waste factors, sales tax or labor rules are included. A password-protected or very complex PDF may not load in this first version.

The PDF and project file are read locally by the browser; no server uploads or network pricing services are implemented. A browser still needs to download the website itself. Do not save private company rates or drawings in publicly hosted source files.
