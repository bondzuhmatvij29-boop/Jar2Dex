Jar2Dex

<p align="center">
  <img src="assets/icon.svg" width="110" alt="Jar2Dex logo">
</p><h1 align="center">Jar2Dex</h1><p align="center">
  <strong>Convert Java archives into Android DEX files — directly in your browser.</strong>
</p><p align="center">
  <a href="https://bondzuhmatvij29-boop.github.io/Jar2Dex/">🚀 Open Jar2Dex</a>
  ·
  <a href="#features">Features</a>
  ·
  <a href="#getting-started">Getting Started</a>
</p><p align="center">
  <img src="https://img.shields.io/badge/Platform-Web-blue?style=for-the-badge">
  <img src="https://img.shields.io/badge/JavaScript-Enabled-yellow?style=for-the-badge&logo=javascript">
  <img src="https://img.shields.io/badge/Android-DEX-green?style=for-the-badge&logo=android">
  <img src="https://img.shields.io/badge/License-See%20LICENSE-lightgrey?style=for-the-badge">
</p>---

✨ About

Jar2Dex is a browser-based conversion tool designed to turn Java ".jar" archives containing compiled Java classes or Smali source files into Android ".dex" files.

No traditional server installation is needed. The Java runtime is provided through CheerpJ, while the conversion tools are loaded from the project's bundled compiler files.

The goal is simple: make JAR-to-DEX conversion more accessible.

🚀 Features

- D8 Compiler — convert Java bytecode into Android DEX.
- DX Compiler — alternative DEX compilation engine.
- Smali Assembler — assemble Smali source files into DEX.
- DEX Validation — check the DEX header, file size and checksum.
- Multi-DEX Output — handle multiple DEX files when produced by the compiler.
- Browser-Based — use Jar2Dex without installing a desktop conversion application.
- Drag & Drop — conveniently select JAR archives.
- Compiler Log — inspect compiler output when troubleshooting.
- Mobile-Friendly Workflow — use the web interface on supported mobile browsers.

🛠️ Getting Started

Online version

Open the Jar2Dex website:

"🚀 Launch Jar2Dex" (https://bondzuhmatvij29-boop.github.io/Jar2Dex/)

How to convert a JAR

1. Open Jar2Dex.
2. Select your ".jar" archive.
3. Choose a compiler: D8 or DX.
4. Select the minimum Android API level.
5. Press Convert.
6. Wait for compilation and DEX validation.
7. Download the generated ".dex" file.

Supported input

Input| Support
JAR with ".class" files| Yes
ZIP with ".class" files| Yes
JAR/ZIP with ".smali" files| Yes
Standalone ".smali" files| Not currently supported

⚙️ Technology

Jar2Dex uses:

- HTML5
- CSS
- JavaScript
- CheerpJ
- D8
- DX
- Smali
- Firebase Realtime Database for anonymous usage analytics

The Java runtime is loaded from the CheerpJ CDN, so an internet connection is required.

🔒 Privacy

Jar2Dex uses anonymous Firebase authentication for its usage analytics.

The analytics implementation is designed to record basic usage events, such as file selection and conversion results. It does not intentionally upload JAR contents or filenames.

📦 Self-hosting

1. Clone or download this repository.
2. Keep the project files in their original directory structure.
3. Make sure the required compiler JAR files are present in "vendor/".
4. Publish the project using GitHub Pages or another static hosting service.
5. Open the website in a compatible browser.

🗺️ Roadmap

- [ ] Improve compiler error reporting.
- [ ] Improve mobile interface.
- [ ] Expand compiler compatibility.
- [ ] Improve Multi-DEX handling.
- [ ] Add more conversion diagnostics.
- [ ] Continue improving the user experience.

🤝 Contributing

Suggestions, bug reports and improvements are welcome!

If you find an issue, please open a GitHub Issue with:

- A description of the problem.
- The steps needed to reproduce it.
- The compiler selected.
- Relevant compiler log messages.

Please do not upload private or sensitive archives in public issues.

📄 License

See the repository's "LICENSE" file for licensing information.

---

<p align="center">
  <strong>Jar2Dex</strong><br>
  <sub>Making JAR to DEX conversion accessible.</sub>
</p>
