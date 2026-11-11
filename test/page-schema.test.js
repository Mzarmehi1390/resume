import test from "node:test";
import assert from "node:assert/strict";
import { BLOCK_TYPES, validCustomElementDefinition, validPageCollection, validPageDocument } from "../src/domain/page-schema.js";

const hero = {
  id: "hero-main",
  type: "hero",
  version: 1,
  data: { title: "Welcome", body: "Portfolio intro", ctaLabel: "Contact", ctaHref: "/contact.html" }
};

test("accepts versioned page documents with known accessible blocks", () => {
  const page = { schemaVersion: 1, path: "/", locale: "en", title: "Home", description: "Intro", blocks: [hero] };
  assert.ok(BLOCK_TYPES.includes("hero"));
  assert.equal(validPageDocument(page), true);
});

test("rejects unknown blocks, duplicate IDs, excessive nesting, and unsafe links", () => {
  const base = { schemaVersion: 1, path: "/", locale: "fa", title: "خانه", description: "", blocks: [hero] };
  assert.equal(validPageDocument({ ...base, blocks: [{ ...hero, type: "unknown" }] }), false);
  assert.equal(validPageDocument({ ...base, blocks: [hero, { ...hero }] }), false);
  assert.equal(validPageDocument({ ...base, blocks: [{ ...hero, data: { ...hero.data, ctaHref: "javascript:alert(1)" } }] }), false);
  assert.equal(validPageDocument({ ...base, blocks: Array.from({ length: 101 }, (_, i) => ({ ...hero, id: "hero-" + i })) }), false);
});

test("validates versioned custom element code and its declared input schema", () => {
  const definition = {
    id: "rating-card",
    name: "rating-card",
    version: 1,
    inputSchema: { rating: { type: "number", required: true }, label: { type: "string" } },
    code: "return { tag: 'p', text: props.label };",
    css: ".rating { color: var(--accent); }"
  };
  assert.equal(validCustomElementDefinition(definition), true);
  assert.equal(validCustomElementDefinition({ ...definition, name: "bad name" }), false);
  assert.equal(validCustomElementDefinition({ ...definition, code: "x".repeat(20_001) }), false);
  assert.equal(validCustomElementDefinition({ ...definition, inputSchema: { value: { type: "object" } } }), false);
});

test("checks custom block properties against the declared element schema", () => {
  const definition = { id:"rating-card", name:"rating-card", version:1, inputSchema:{ rating:{type:"number",required:true,min:1,max:5} }, code:"return {tag:'p',text:props.rating};", css:"" };
  const page = { schemaVersion:1,path:"/pages/ratings",locale:"en",title:"Ratings",description:"",blocks:[
    {id:"rating",type:"customElement",version:1,data:{elementId:"rating-card",props:{rating:5}}}
  ] };
  assert.equal(validPageCollection([page],[definition]),true);
  assert.equal(validPageCollection([{...page,blocks:[{...page.blocks[0],data:{...page.blocks[0].data,props:{rating:7}}}]}],[definition]),false);
  assert.equal(validPageCollection([{...page,blocks:[{...page.blocks[0],data:{...page.blocks[0].data,props:{rating:5,unexpected:true}}}]}],[definition]),false);
});
