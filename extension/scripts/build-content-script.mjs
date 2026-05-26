import { build } from "esbuild";
import { mkdir } from "node:fs/promises";

await mkdir("dist/content", { recursive: true });

await build({
  entryPoints: ["src/content/recorder.ts"],
  outfile: "dist/content/recorder.js",
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["chrome114", "edge114"],
  sourcemap: false,
  legalComments: "none",
  define: {
    "import.meta.env.DEV": "false"
  }
});
