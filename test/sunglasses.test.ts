import assert from "node:assert/strict";
import test from "node:test";
import { sunglassesCatalog, sunglassesForStyle } from "../src/sunglasses.ts";

test("the optometry demo receives four distinct sunglasses styles", () => {
  assert.equal(sunglassesCatalog.length, 4);
  assert.equal(new Set(sunglassesCatalog.map((product) => product.style)).size, 4);
});

test("every sunglasses item has catalogue grounding", () => {
  for (const product of sunglassesCatalog) {
    assert.match(product.url, /^https:\/\/www\.mauijim\.com\/ZA\/en_GB\/shop\/sunglasses\//);
    assert.ok(product.priceZar > 0);
    assert.ok(product.frameStyle.length > 0);
    assert.equal(sunglassesForStyle(product.style).id, product.id);
  }
});
