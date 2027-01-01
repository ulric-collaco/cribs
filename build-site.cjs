const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = __dirname;
const listTag = '<ul id="crib-list" class="crib-list"></ul>';

function escapeHTML(value) {
  const entities = {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"};
  return String(value).replace(/[&<>"]/g, character => entities[character]);
}

function renderIndex() {
  const document = fs.readFileSync(path.join(source, "index.html"), "utf8");
  if (!document.includes(listTag)) throw new Error("Crib list element missing");
  const data = fs.readFileSync(path.join(source, "data.js"), "utf8");
  const window = {};
  vm.runInNewContext(data, {window}, {filename: "data.js", timeout: 500});
  const rows = window.cribs.sort((a, b) => Number(Boolean(b.photo)) - Number(Boolean(a.photo))).map(crib => {
    const note = crib.coords ? "" : "Pin pending";
    const name = escapeHTML(crib.name);
    if (crib.photo) {
      return `          <li class="crib-photo-item"><a class="crib-row" href="${escapeHTML(crib.maps)}"><img class="crib-photo" src="${escapeHTML(crib.photo.src)}" alt="" loading="lazy" decoding="async"><span class="row-copy"><strong>${name}</strong>${note ? `<small>${escapeHTML(note)}</small>` : ""}</span></a></li>`;
    }
    const label = crib.coords ? `<a href="${escapeHTML(crib.maps)}">${name}</a>` : name;
    return `          <li class="crib-row"><div class="row-copy"><strong>${label}</strong>${note ? `<small>${escapeHTML(note)}</small>` : ""}</div></li>`;
  });
  return document.replace(listTag, () => [
    '<ul id="crib-list" class="crib-list">',
    ...rows,
    "        </ul>"
  ].join("\n"));
}

if (require.main === module) {
  const output = path.join(source, "dist");
  let index = renderIndex();
  if (process.env.VERCEL_ENV === "production") {
    const {analytics} = JSON.parse(process.env.VERCEL_OBSERVABILITY_CLIENT_CONFIG || "{}");
    const scriptSrc = escapeHTML(`/${(analytics?.scriptSrc || "_vercel/insights/script.js").replace(/^\/+/, "")}`);
    const viewEndpoint = escapeHTML(`/${(analytics?.viewEndpoint || "_vercel/insights/view").replace(/^\/+/, "")}`);
    index = index.replace("</body>", () => [
      '  <script>window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };</script>',
      `  <script async src="${scriptSrc}" data-view-endpoint="${viewEndpoint}"></script>`,
      "</body>"
    ].join("\n"));
  }
  fs.mkdirSync(output, {recursive: true});
  fs.writeFileSync(path.join(output, "index.html"), index);
  for (const file of ["app.css", "app.js", "season-year.js", "data.js", "maps.js", "style.js", "robots.txt", "sitemap.xml", "favicon.ico", "assets"]) {
    fs.cpSync(path.join(source, file), path.join(output, file), {recursive: true});
  }
}

module.exports = {renderIndex};
