import { GET as lounges } from "./api/v1/lounges.js";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { lookup } from "./lib/feed.js";
const types = {
  js: "text/javascript",
  css: "text/css",
  json: "application/json",
  html: "text/html",
  woff2: "font/woff2",
  svg: "image/svg+xml",
};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    if (path.startsWith("/api/v1/")) {
      const out =
        path === "/api/v1/lounges"
          ? await lounges()
          : await lookup(
              req,
              res,
              path === "/api/v1/status"
                ? "status"
                : path === "/api/v1/cards"
                  ? "cards"
                  : "item",
            );
      res.writeHead(out.status, Object.fromEntries(out.headers));
      res.end(await out.text());
      return;
    }
    if (!/^\/(?:fonts\/)?[a-zA-Z0-9_.-]*$/.test(path) || path.includes(".."))
      throw Error();
    const f = path === "/" ? "/index.html" : path;
    const content = await readFile(new URL("./public" + f, import.meta.url));
    res.writeHead(200, {
      "Content-Type": types[f.split(".").pop()] || "text/plain",
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(Number(process.env.PORT || 8787), "127.0.0.1", function () {
  console.log("Cardwise http://127.0.0.1:" + this.address().port);
});
