import test from "node:test";
import assert from "node:assert/strict";
import { handleThemeRoute } from "../src/http/routes/public-module-routes.js";

function response() {
  return { status: null, headers: null, body: null, writeHead(status, headers) { this.status=status; this.headers=headers; }, end(body) { this.body=body; } };
}

test("renders validated CMS design tokens and block layout styles", () => {
  const res=response();
  assert.equal(handleThemeRoute({method:"GET"},res,{pathname:"/theme.css",search:""}, {
    getSite:()=>({settings:{accent:"#abcdef"},design:{surface:"#ffffff",radius:"large",font:"inter"}}),
    headers:{}
  }),true);
  assert.match(res.body,/--accent:#abcdef/);
  assert.match(res.body,/--cms-surface:#ffffff/);
  assert.match(res.body,/--cms-radius:24px/);
  assert.match(res.body,/\.cms-spacer--8/);
});

test("requires permission and serves draft tokens without caching in preview", () => {
  const denied=response();
  assert.equal(handleThemeRoute({method:"GET"},denied,{pathname:"/theme.css",search:"?preview=1"}, {
    getSite:()=>({settings:{accent:"#000000"}}),getDraftSite:()=>({settings:{accent:"#abcdef"}}),
    authorize:()=>false,headers:{}
  }),true);
  assert.equal(denied.status,403);
  const allowed=response();
  handleThemeRoute({method:"GET"},allowed,{pathname:"/theme.css",search:"?preview=1"}, {
    getSite:()=>({settings:{accent:"#000000"}}),getDraftSite:()=>({settings:{accent:"#abcdef"}}),
    authorize:()=>true,headers:{}
  });
  assert.equal(allowed.status,200);
  assert.equal(allowed.headers["Cache-Control"],"no-store");
  assert.match(allowed.body,/--accent:#abcdef/);
});
