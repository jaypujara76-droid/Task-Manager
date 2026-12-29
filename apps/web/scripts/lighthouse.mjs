/* global process, console */

import { spawn } from "node:child_process";
import { readFile, unlink } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const url = process.env.LIGHTHOUSE_URL ?? "http://localhost:3003/login";
const reportPath = resolve(process.cwd(), ".lighthouse-report.json");
const lighthouseBin =
  process.platform === "win32"
    ? resolve(process.cwd(), "../../node_modules/.bin/lighthouse.cmd")
    : resolve(process.cwd(), "../../node_modules/.bin/lighthouse");
const chromePath = chromium.executablePath();

await new Promise((resolveProcess, rejectProcess) => {
  const child = spawn(
    lighthouseBin,
    [
      url,
      `--chrome-path=${chromePath}`,
      "--chrome-flags=--headless --no-sandbox",
      "--only-categories=performance,accessibility,best-practices,seo",
      "--output=json",
      `--output-path=${reportPath}`,
      "--quiet",
    ],
    { stdio: "inherit", shell: process.platform === "win32" },
  );

  child.once("error", rejectProcess);
  child.once("exit", (code) => {
    if (code === 0) resolveProcess();
    else rejectProcess(new Error(`Lighthouse exited with code ${code}`));
  });
});

const report = JSON.parse(await readFile(reportPath, "utf8"));
const thresholds = {
  performance: 90,
  accessibility: 90,
  "best-practices": 90,
  seo: 90,
};

for (const [category, threshold] of Object.entries(thresholds)) {
  const score = Math.round((report.categories[category]?.score ?? 0) * 100);
  console.log(`${category}: ${score}`);

  if (score < threshold) {
    await unlink(reportPath).catch(() => {});
    throw new Error(`${category} score ${score} is below the required ${threshold}`);
  }
}

console.log(`Lighthouse report saved to ${reportPath}`);
