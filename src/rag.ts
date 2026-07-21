import OpenAI from "openai";
import { config } from "./config.js";
import { catalog, catalogText } from "./catalog.js";
import type { CatalogProduct } from "./types.js";

export const cosine = (a: number[], b: number[]) => {
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i];
  }
  return dot / (Math.sqrt(aa) * Math.sqrt(bb) || 1);
};

export class CatalogRag {
  private vectors = new Map<string, number[]>();
  constructor(private readonly openai: OpenAI) {}

  async initialise() {
    const response = await this.openai.embeddings.create({
      model: config.OPENAI_EMBEDDING_MODEL,
      input: catalog.map(catalogText)
    });
    response.data.forEach((item, index) => this.vectors.set(catalog[index].id, item.embedding));
  }

  async search(query: string, limit = 4): Promise<CatalogProduct[]> {
    if (this.vectors.size !== catalog.length) await this.initialise();
    const response = await this.openai.embeddings.create({ model: config.OPENAI_EMBEDDING_MODEL, input: query });
    const queryVector = response.data[0].embedding;
    return catalog.map((product) => ({ product, score: cosine(queryVector, this.vectors.get(product.id)!) }))
      .sort((a, b) => b.score - a.score).slice(0, limit).map(({ product }) => product);
  }
}
