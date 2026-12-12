import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/discman-portfolio-playback/" : "/",
  plugins: [
    tanstackStart({
      server: { entry: "server" },
      spa: {
        enabled: true,
      },
    }),
    nitro(),
    viteReact(),
  ],
}));