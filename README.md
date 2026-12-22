# MHTakeoff — Version 1.7.1

A line-based PDF takeoff and pricing tool designed for mirrors, shelving, and counted items. No subscription, server database, API key or AI token is required.

## Quick start

1. Extract the ZIP. Keep the entire contents of the MHTakeoff directory together.
2. To run on your own computer, serve the directory with a static HTTP server (do not double-click index.html; modern browsers restrict local JavaScript modules and PDF workers).
   - With Python installed: open Terminal or Command Prompt in the extracted directory and run `python -m http.server 8000` (or `python3 -m http.server 8000`).
   - Open `http://localhost:8000` in a recent Chrome or Edge browser.
3. Drag and drop one PDF onto the drawing workspace, or click **Open PDF** in the top bar. Set the scale using a known plan dimension.
4. Select a measurement tool on the left and drag the line. The right panel updates automatically.

## Tools

| Tool | What it does |
|---|---|
| Scale | Calibrate each PDF sheet against a known written length in feet and inches. |
| Shelves (S) | Drag one length line for linear feet (LF). |
| Stacks (T) | Enter a whole-number Stack Count (default 5), then drag one shelf length. Quantity = count × length, added to Shelving LF. The line displays the count, e.g. 5x 6.00 ft. |
| 42″ Mirror (M) | Drag one width line. Uses a fixed 42-inch (3.5 ft) height; quantity = width × 3.5 SF. |
| Custom (H) | Enter a positive Custom Count (decimals allowed, default 1), then drag a single line. Quantity = length × Custom Count (LF). The Custom category has its own rate per LF and total. |
| Count (N) | Enter an Item name, then click once for each item (EA). Each name has its own total and per-item price. Select a previous name to continue its count; capitalization and extra spaces do not create duplicates. |
| Select (A) | Click a measured line or marker, then Delete. You can also select or delete from the right panel. |
| Pan (V) | Click-drag to move around a zoomed drawing. |
| Undo | Remove the last measurement. Ctrl+Z also works. |

Normal dragging locks to whichever is closer: horizontal or vertical. Hold **Shift** during the drag to measure at any angle. Release Shift to return to horizontal/vertical locking.

Hold **Ctrl** and scroll over the drawing workspace to zoom the PDF toward the pointer. Ctrl + wheel elsewhere on the website is blocked so the browser page does not zoom. Scrolling without Ctrl remains normal.

The quantities and prices on the right cover **all pages** in the current PDF. Each sheet has its own calibration. When you recalibrate a page, existing quantities on that page are updated. Only one scale per page is supported; if a page includes multiple differently scaled details, do not measure across them without separating those details into their own pages or manually checking dimensions.

Set prices in the right panel. Prices start at zero unless you have saved default prices in Settings. Enter only approved company rates. The tool uses unrounded measurement quantities for multiplication, but displayed quantities are rounded to two decimal places.

## Program settings (private)

Open **Settings** in the top bar to set default shelving price per LF, 42-inch mirror price per SF, Custom price per LF, Stack Count, Custom Count, and optional named-item prices. Save defaults to remember them on this browser. New PDFs start at these prices; saved jobs keep their own prices. Use the checkbox if you explicitly want to apply the new prices to the currently open job.

Click **Download JSON** to create an editable MHTakeoff-settings.json file. Edit the numbers in a text editor such as VS Code, then use **Import JSON** and **Save defaults**. You can also copy the included example out of the repository and edit that private copy. The JSON setting is now named `customCount`; files saved before version 1.7.1 using `customVariable` still import correctly. Named item prices are entered as a map of item names to prices; item-name matching is case-insensitive.

The settings file is local to you. It is not automatically read from your hard drive or uploaded to GitHub. Browser storage remembers saved settings on this device; keep a private JSON backup to move them between devices or browsers. Never commit actual company rates or job files to a public repository.

## Save, export, and print

- **Save project:** downloads a .mhtakeoff project file containing the original PDF, scales, measurements and prices. Keep this file private; it contains your drawing.
- **Open project:** restores a saved .mhtakeoff file. Older projects remain readable. Old custom mirror square-foot measurements are preserved in a separate Custom mirrors (old) category only if the project contains them. Their rates stay separate from the new Custom LF rate. Previously unnamed counts are preserved as Counted items with their original price. Newly saved projects use version 4 and must be reopened with Version 1.4 or later.
- **Export CSV:** downloads line-item quantities, rates, totals and estimated total, including Stack Count and Custom Count columns and the original measured length.
- **Print:** opens a print-friendly estimate (not a marked-up drawing).
- Projects are not automatically saved to the cloud. Save explicitly before closing or opening another PDF.

## GitHub hosting

The app is a static website and can be deployed on compatible static hosting. Before using GitHub Pages for a work-related tool, check its terms and your employer's permission to publish the code. Never put customer drawings or .mhtakeoff job files in a public repository.

### Recommended: GitHub Desktop
1. Create a local repository named MHTakeoff in GitHub Desktop.
2. Copy everything inside the extracted MHTakeoff folder into the repository root. The root should contain index.html, styles.css, app.js, measure.mjs, settings.mjs, vendor/, and this README.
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

## Live website

[Open MHTakeoff](https://mudholecreation.github.io/MHTakeoff/index.html)
