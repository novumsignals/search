#!/usr/bin/env node
import { run } from "./cli.js";

run(process.argv.slice(2), {
  out: (s) => process.stdout.write(`${s}\n`),
  err: (s) => process.stderr.write(`${s}\n`),
  isTTY: Boolean(process.stdout.isTTY),
  env: process.env,
}).then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    process.stderr.write(`novum-search: ${error?.stack ?? error}\n`);
    process.exitCode = 3;
  },
);
