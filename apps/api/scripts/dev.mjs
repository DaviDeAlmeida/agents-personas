// Dev loop without the Nest CLI: tsc compiles in watch mode and Node restarts on changes in dist/.
import { spawn, spawnSync } from "node:child_process";

const tsc = ["tsc", "-p", "tsconfig.build.json"];
const run = (args, options) => spawn("npx", args, { stdio: "inherit", shell: true, ...options });

const first = spawnSync("npx", tsc, { stdio: "inherit", shell: true });
if (first.status !== 0) process.exit(first.status ?? 1);

const children = [
  run([...tsc, "--watch", "--preserveWatchOutput"]),
  spawn(
    process.execPath,
    [
      "--env-file-if-exists=.env",
      "--experimental-loader=@opentelemetry/instrumentation/hook.mjs",
      "--import=./dist/instrumentation.js",
      "--watch",
      "dist/main.js",
    ],
    {
      stdio: "inherit",
    },
  ),
];

const stop = () => {
  for (const child of children) child.kill();
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
