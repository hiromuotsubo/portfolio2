import { cp, mkdir } from "node:fs/promises";
import { defineConfig } from "vite";

// Runtime-selected scene and media paths stay stable in the production build.
export default defineConfig({
  base: "./",
  publicDir: false,
  plugins: [
    {
      name: "portfolio-media",
      async writeBundle() {
        for (const name of [
          "media",
          "scene",
          "audio",
          "images/portrait-mouth",
        ]) {
          await mkdir("dist/assets", { recursive: true });
          await cp("assets/" + name, "dist/assets/" + name, {
            recursive: true,
            filter: (path) =>
              !path.endsWith(".css") &&
              !path.endsWith(".woff2") &&
              !path.endsWith(".DS_Store"),
          });
        }
      },
    },
  ],
});
