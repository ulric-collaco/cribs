const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const {renderIndex} = require("./build-site.cjs");

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".ico": "image/vnd.microsoft.icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8"
};

const root = path.resolve(__dirname);
const server = http.createServer((request, response) => {
  try {
    const url = new URL(request.url, "http://localhost");
    const pathname = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = path.resolve(root, `.${pathname}`);
    const contentType = types[path.extname(file)];
    if (!file.startsWith(root + path.sep) || !contentType || !fs.statSync(file).isFile()) throw new Error("Not found");
    response.writeHead(200, {"Content-Type": contentType, "X-Content-Type-Options": "nosniff"});
    if (pathname === "/index.html") {
      response.end(renderIndex());
    } else {
      fs.createReadStream(file).pipe(response);
    }
  } catch {
    response.writeHead(404, {"Content-Type": "text/plain; charset=utf-8"}).end("Not found");
  }
});

if (require.main === module) {
  server.listen(Number(process.env.CRIB_PREVIEW_PORT || 4173), "127.0.0.1", () => {
    console.log(`Vasai Crib Trail preview: http://127.0.0.1:${server.address().port}/`);
  });
}

module.exports = server;
