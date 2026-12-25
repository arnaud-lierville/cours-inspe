import { defineConfig } from "vite";
import { catalogue } from "./catalogue.ts";

export default defineConfig({
  // Chemins relatifs : le site marche à /cours-inspe/ comme à une autre adresse.
  base: "./",
  plugins: [catalogue()],
});
