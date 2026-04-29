// Minimal downloader to avoid PowerShell quoting issues on Windows.
// Usage: node tools/download.js <url> <outputPath>
const fs = require("fs");
const path = require("path");
const https = require("https");

function usage() {
  console.error("Usage: node tools/download.js <url> <outputPath>");
  process.exit(2);
}

const [url, outPath] = process.argv.slice(2);
if (!url || !outPath) usage();

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const file = fs.createWriteStream(outPath);
https
  .get(url, (res) => {
    if (res.statusCode !== 200) {
      console.error(`HTTP ${res.statusCode} for ${url}`);
      process.exit(1);
    }
    res.pipe(file);
    file.on("finish", () => file.close(() => console.log(`saved ${outPath}`)));
  })
  .on("error", (err) => {
    console.error(err);
    process.exit(1);
  });

