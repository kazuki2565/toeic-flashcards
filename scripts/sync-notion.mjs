const token = process.env.NOTION_TOKEN;
if (!token) throw new Error("Missing NOTION_TOKEN secret");
const databaseId = "42b45484-9c29-8105-8438-d59fc1012659";
const headers = {
  Authorization: `Bearer ${token}`,
  "Notion-Version": "2022-06-28",
  "Content-Type": "application/json"
};
const rows = [];
let cursor;
do {
  const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
    method: "POST",
    headers,
    body: JSON.stringify({ page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) })
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Notion API ${response.status}: ${body}`);
  }
  const data = await response.json();
  rows.push(...data.results);
  cursor = data.has_more ? data.next_cursor : undefined;
} while (cursor);

const cards = rows.map(page => {
  const p = page.properties || {};
  const title = p["重要語句"]?.title?.map(x => x.plain_text).join("") || "";
  const meaning = p["意味"]?.rich_text?.map(x => x.plain_text).join("") || "";
  const category = p["分野"]?.select?.name || "";
  const order = p["追加順"]?.number ?? 0;
  return { term: title, meaning, category, order };
}).filter(card => card.term && card.meaning && card.category)
  .sort((a, b) => b.order - a.order)
  .map(({term, meaning, category}) => ({term, meaning, category}));

if (!cards.length) throw new Error("Notion returned zero usable cards; refusing to overwrite data.");
await (await import("node:fs/promises")).mkdir("data", { recursive: true });
await (await import("node:fs/promises")).writeFile("data/cards.json", JSON.stringify({
  syncedAt: new Date().toISOString(),
  count: cards.length,
  cards
}, null, 2) + "\n");
console.log(`Synced ${cards.length} TOEIC cards from Notion.`);
