#!/usr/bin/env node

const REQUIRED_MAJOR = 22;
const [majorText = "0"] = process.versions.node.split(".");
const major = Number.parseInt(majorText, 10);

if (major !== REQUIRED_MAJOR) {
  console.error(
    [
      `Unsupported Node.js version: ${process.version}`,
      `This project requires Node.js ${REQUIRED_MAJOR}.x.`,
      "Use one of these commands and rerun:",
      "  nvm use 22",
      "  nvm install 22 && nvm use 22",
    ].join("\n")
  );
  process.exit(1);
}
