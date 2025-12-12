# Geometry Dash (Rust + WebAssembly + JS)

This project uses Rust (compiled to WebAssembly) for the physics & collision core and plain JavaScript for rendering & audio.

Prerequisites:
- Rust (install from https://rustup.rs)
- wasm-pack (install: `cargo install wasm-pack`)
- Node.js (v14+), npm

Build & run:
1. From this folder, build the wasm package:
   wasm-pack build --target web --out-dir pkg

2. Install node dependencies:
   npm install

3. Start the static server:
   npm start

4. Open http://localhost:8080 in your browser.

Notes:
- Browser audio often requires an initial user gesture. Click "Start" in the page before expecting sound.
- You can edit the Rust physics in src/lib.rs and re-run wasm-pack build to update.