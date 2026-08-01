const BASE_URL = "https://llofficial-cardgame.com";
const USER_AGENT =
  "LovecaNotesBot/0.1 (+https://lovecanotes.com; fan project card data mirror; contact christopher.omahen@gmail.com)";

// Single official site, low traffic tool — space requests out rather than hammering it.
const REQUEST_DELAY_MS = 400;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let lastRequestAt = 0;

async function throttle() {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < REQUEST_DELAY_MS) {
    await sleep(REQUEST_DELAY_MS - elapsed);
  }
  lastRequestAt = Date.now();
}

export async function getHtml(path: string): Promise<string> {
  await throttle();
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "User-Agent": USER_AGENT },
  });
  if (!res.ok) {
    throw new Error(`GET ${path} failed: ${res.status} ${res.statusText}`);
  }
  return res.text();
}

// The detail endpoint is the site's own AJAX call backing the card modal — it only
// returns a body when it looks like that AJAX call (X-Requested-With + a same-site Referer).
// A plain POST without those headers comes back empty.
export async function getCardDetailHtml(
  cardNumber: string,
  refererPath: string,
): Promise<string> {
  await throttle();
  const res = await fetch(`${BASE_URL}/cardlist/detail/?t=${Date.now()}`, {
    method: "POST",
    headers: {
      "User-Agent": USER_AGENT,
      "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
      "X-Requested-With": "XMLHttpRequest",
      Referer: `${BASE_URL}${refererPath}`,
    },
    body: new URLSearchParams({ cardno: cardNumber }),
  });
  if (!res.ok) {
    throw new Error(`POST detail ${cardNumber} failed: ${res.status} ${res.statusText}`);
  }
  const text = await res.text();
  if (text === "NG") {
    throw new Error(`Detail lookup for ${cardNumber} returned NG (unknown card number)`);
  }
  return text;
}
