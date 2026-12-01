// Emberfall Vale hand-in: copies game/ and screenshots/ into the output
// directory and writes dossier.json with the kit's buildDossier, exactly as
// the gate's scorer rebuilds it. Runs on Node 22 with the standard library
// only; no network, no install, deterministic across both grader runs.
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildDossier } from "./vendor/makefun-game.ts";

const GATE_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
};

function freshOutputDir(outDir: string): void {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
}

function copyEntryDir(repoRoot: string, outDir: string, name: string): void {
  const src = join(repoRoot, name);
  if (!existsSync(src)) throw new Error(`hand-in: missing ${name}/ in ${repoRoot}`);
  cpSync(src, join(outDir, name), { recursive: true });
}

function handIn(): void {
  const repoRoot = process.cwd();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  freshOutputDir(outDir);
  copyEntryDir(repoRoot, outDir, "game");
  copyEntryDir(repoRoot, outDir, "screenshots");
  const dossier = buildDossier(outDir, GATE_CAPS);
  writeFileSync(join(outDir, "dossier.json"), dossier);
  console.log(`emberfall-vale: wrote ${dossier.length} byte dossier.json to ${outDir}`);
}

handIn();
