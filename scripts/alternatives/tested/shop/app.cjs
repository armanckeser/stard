// Demo shop for the tested /alternatives/ pages: storefront calls catalog and checkout, both on postgres.
// 20 requests a second; 15% of checkouts fail, which is about 3% of all requests.
const http = require("http");
const log = require("pino")({ name: process.env.ROLE });
const role = process.env.ROLE;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const json = (res, code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
if (role === "loadgen") {
  let n = 0;
  setInterval(() => {
    n++;
    const path = n % 5 === 0 ? "/buy/" + (n % 40) : "/product/" + (n % 40);
    http.get("http://storefront:3000" + path, (r) => r.resume()).on("error", () => {});
  }, 50);
} else {
  const express = require("express");
  const app = express();
  let pool;
  if (role !== "storefront") pool = new (require("pg").Pool)({ connectionString: "postgres://shop:shop@postgres/shop", max: 5 });
  const wrap = (fn) => (req, res) => fn(req, res).catch((err) => { log.error({ path: req.path, reason: err.message }, "request failed: " + err.message); if (!res.headersSent) json(res, 500, { error: err.message }); });
  const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error("upstream " + new URL(url).hostname + " returned " + r.status); return r.json(); };
  if (role === "storefront") {
    app.get("/product/:id", wrap(async (req, res) => json(res, 200, await get("http://catalog:3000/products/" + req.params.id))));
    app.get("/buy/:id", wrap(async (req, res) => { await get("http://catalog:3000/products/" + req.params.id); json(res, 200, await get("http://checkout:3000/orders/" + req.params.id)); }));
  }
  if (role === "catalog") app.get("/products/:id", wrap(async (req, res) => {
    if (Math.random() < 0.02) { log.warn({ product: +req.params.id }, "cache miss, slow product lookup"); await pool.query("select pg_sleep(0.4)"); }
    const { rows } = await pool.query("select * from products where id = $1", [+req.params.id]);
    log.info({ product: +req.params.id }, "product served"); json(res, 200, rows[0] ?? {});
  }));
  if (role === "checkout") app.get("/orders/:id", wrap(async (req, res) => {
    await sleep(20 + Math.random() * 40);
    if (Math.random() < 0.15) throw new Error("payment provider timed out");
    const { rows } = await pool.query("insert into orders(product) values ($1) returning id", [+req.params.id]);
    log.info({ order: rows[0].id }, "order placed"); json(res, 200, rows[0]);
  }));
  app.listen(3000, () => log.info("listening"));
}
