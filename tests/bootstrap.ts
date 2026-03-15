import { configure } from "@japa/runner";
import adonisPreset from "@japa/preset-adonis";

export const runnerHooks = {
  setup: [],
  teardown: [],
};

configure({
  files: ["tests/**/*.spec.ts"],
  plugins: [adonisPreset as any],
});
