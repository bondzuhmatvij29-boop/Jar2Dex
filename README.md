# Jar2Dex

Static browser-based JAR → DEX converter. No application server or manual compiler-file picker.

## Bundled tools
- `vendor/d8.jar` — Google D8 compiler, loaded automatically.
- `vendor/dx.jar` — legacy DX compiler, loaded automatically.
- `vendor/smali.jar` — Smali 3.0.10 fat JAR, loaded automatically for `.smali` sources.

The compiler selector only chooses between the bundled D8 and DX engines. There is no need to browse for D8 or DX files.

## Use
1. Publish the entire `Jar2Dex` folder to GitHub Pages.
2. Open the site using its HTTPS GitHub Pages URL.
3. Select a `.jar` containing Java `.class` files or `.smali` files.
4. Select D8 or DX and the minimum API level.
5. Press **Convert** and download the generated DEX.

## Important notes
- D8 and DX are already in `vendor/`; keep those files and their names unchanged.
- Smali 3.0.10 is already in `vendor/smali.jar`; the app detects its main class automatically.
- DX is an older compiler and may not support newer Java class-file versions.
- D8 may need Android platform library inputs for projects that reference Android framework classes; this build does not bundle `android.jar`.
- A message such as `Error for input '+': Invalid text` means the Smali parser rejected the source text at the reported line and column. It is a source syntax/encoding issue, not a request to select a D8/DX JAR. The actual `.smali` input is needed to diagnose and correct that line.
- CheerpJ is loaded from Leaning Technologies' CDN, so an internet connection is required.
- The archive and JavaScript were checked, but a real compile on the target GitHub Pages deployment has not been verified.

## Troubleshooting
If D8 or DX is shown as missing, confirm that GitHub Pages serves `vendor/d8.jar` and `vendor/dx.jar` at the same path and that the deployment contains the complete `vendor/` directory. If Smali reports a line/column error, inspect that source line in the input JAR.
