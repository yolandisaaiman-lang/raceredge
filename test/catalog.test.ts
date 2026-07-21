import assert from "node:assert/strict";
import test from "node:test";
import { catalog, productForStyle } from "../src/catalog.ts";

test("the customer receives four distinct style choices", () => {
  assert.equal(catalog.length, 4);
  assert.equal(new Set(catalog.map((product) => product.style)).size, 4);
});

test("every catalogue item has grounding and fitment fields", () => {
  for (const product of catalog) {
    assert.match(product.url, /^https:\/\/www\.theracersedge\.co\.za\//);
    assert.ok(product.pcd.length > 0);
    assert.ok(product.priceZar > 0);
    assert.equal(productForStyle(product.style).id, product.id);
  }
});
