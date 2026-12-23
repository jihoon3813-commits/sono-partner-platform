/**
 * anzdream00.cafe24.com 메인 페이지의 탭별 제품 정보를 가져와
 * Convex DB(careProducts / products)에 동기화하는 스크립트입니다.
 *
 * 이유: Convex 클라우드(해외 IP)에서 Cafe24 요청 시 보안 확인 페이지가 반환되므로
 *       국내 네트워크 환경에서 직접 실행하여 반영합니다.
 *       기존 bizinno.kr URL은 각 플랜의 backupSyncUrl 필드에 자동 백업됩니다.
 *
 * 사용법:
 *   node scripts/sync_cafe24_products.js            # .env.local(개발 DB) 반영
 *   node scripts/sync_cafe24_products.js --prod     # 운영 DB 반영
 *   node scripts/sync_cafe24_products.js --both     # 개발 + 운영 DB 모두 반영
 */

const fs = require("fs");
const path = require("path");
const { ConvexHttpClient } = require("convex/browser");

const CAFE24_URL = "https://anzdream00.cafe24.com/";
const PROD_CONVEX_URL = "https://resolute-orca-48.convex.cloud";

const BRAND_MAP = [
  ["삼성전자", "삼성"], ["삼성", "삼성"],
  ["LG전자", "LG"], ["LG", "LG"], ["엘지", "LG"],
  ["애플_아이패드", "애플"], ["애플", "애플"], ["Apple", "애플"],
  ["브람스안마의자", "브람스"], ["브람스", "브람스"],
  ["블룸즈베리랩", "블룸즈베리"], ["블룸즈베리", "블룸즈베리"],
  ["SK매직", "SK매직"], ["로보락", "로보락"], ["다이슨", "다이슨"],
  ["세라젬", "세라젬"], ["바디프랜드", "바디프랜드"], ["쿠쿠", "쿠쿠"],
  ["로라스타", "로라스타"], ["샤크", "샤크"], ["제스파", "제스파"],
  ["드리미", "드리미"], ["소노시즌", "소노시즌"], ["아츠아크", "아츠아크"],
  ["자코모", "자코모"], ["풀무원", "풀무원"], ["우즈", "우즈"],
  ["노바이러스", "노바이러스"], ["유라", "유라"], ["경동나비엔", "경동나비엔"],
  ["에스테오", "에스테오"], ["DJI", "DJI"], ["레노버", "레노버"],
  ["코지마", "코지마"], ["위닉스", "위닉스"], ["캐리어", "캐리어"],
  ["파세코", "파세코"], ["발뮤다", "발뮤다"], ["필립스", "필립스"],
  ["미닉스", "미닉스"], ["오아", "오아"], ["하만카돈", "하만카돈"],
  ["보스", "보스"], ["소니", "소니"], ["닌텐도", "닌텐도"],
].sort((a, b) => b[0].length - a[0].length);

const PLAN_TAB_MAP = [
  { match: (n) => n.replace(/\s/g, "").includes("4더블"), tabId: "tabContent4" },
  { match: (n) => n.replace(/\s/g, "").includes("5트리플"), tabId: "tabContent2" },
  { match: (n) => n.replace(/\s/g, "").includes("5쿼드"), tabId: "tabContent7" },
  { match: (n) => n.replace(/\s/g, "").includes("5더블"), tabId: "tabContent3" },
  { match: (n) => n.replace(/\s/g, "").includes("스마트케어5"), tabId: "tabContent5" },
];

function decodeHtml(str) {
  let s = str;
  for (let i = 0; i < 2; i++) {
    s = s
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&#x27;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
  }
  return s;
}

function extractBrandAndName(rawTitle) {
  let title = rawTitle.trim();
  const specialPrefixes = [];
  title = title.replace(/^(★[^★]+★)\s*/g, (_, p) => {
    specialPrefixes.push(p.trim());
    return "";
  });
  title = title.replace(/^\[스마트케어[^\]]*\]\s*/i, "").trim();

  let brand = "기타";
  let cleanTitle = title;
  for (const [prefix, canonical] of BRAND_MAP) {
    if (title.toLowerCase().startsWith(prefix.toLowerCase())) {
      brand = canonical;
      cleanTitle =
        prefix === "애플_아이패드"
          ? "아이패드 " + title.slice(prefix.length).trim()
          : title.slice(prefix.length).replace(/^[_\s-]+/, "").trim();
      break;
    }
  }
  if (brand === "기타") {
    const firstWord = title.split(/\s+/)[0];
    if (firstWord && firstWord.length <= 10) {
      brand = firstWord;
      cleanTitle = title.slice(firstWord.length).trim();
    }
  }
  const extra = specialPrefixes.length > 0 ? specialPrefixes.join(" ") + " " : "";
  return `[${brand}] ${extra}${cleanTitle}`.replace(/\s+/g, " ").trim();
}

function parseCafe24Tabs(html) {
  const tabLabels = {};
  const tabListMatch = html.match(/<ul[^>]*class="[^"]*main_product_tab[^"]*"[^>]*>([\s\S]*?)<\/ul>/i);
  if (tabListMatch) {
    for (const m of tabListMatch[1].matchAll(/data-id="([^"]+)"[^>]*>([\s\S]*?)<\/button>/gi)) {
      tabLabels[m[1]] = decodeHtml(m[2].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
    }
  }

  const sections = [...html.matchAll(/<div[^>]*class="[^"]*tabcontent[^"]*"[^>]*id="(tabContent\d+)"[^>]*>/gi)]
    .map((m) => ({ id: m[1], start: m.index }));

  const result = {};
  for (let i = 0; i < sections.length; i++) {
    const cur = sections[i];
    const end = i + 1 < sections.length ? sections[i + 1].start : html.length;
    const chunk = html.slice(cur.start, end);
    const cardStarts = [...chunk.matchAll(/<li[^>]*id="anchorBoxId_\d+"[^>]*>/gi)].map((m) => m.index);

    const items = [];
    for (let j = 0; j < cardStarts.length; j++) {
      const card = chunk.slice(cardStarts[j], j + 1 < cardStarts.length ? cardStarts[j + 1] : chunk.length);
      const imgMatch = card.match(/<img[^>]*src=["']((?:https?:)?\/\/[^"']*cafe24img\.com[^"']*web\/product\/[^"']+)["']/i);
      let image = imgMatch ? imgMatch[1] : "";
      if (image.startsWith("//")) image = "https:" + image;

      const nameDiv = card.match(/<div class="name">([\s\S]*?)<\/div>/i);
      const rawTitle = nameDiv ? decodeHtml(nameDiv[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim()) : "";

      const specMatch = card.match(/class="[^"]*spec"[^>]*>([\s\S]*?)<\/ul>/i);
      let model = "모델명 없음";
      if (specMatch) {
        const liMatch = specMatch[1].match(/<li[^>]*>([\s\S]*?)<\/li>/i);
        if (liMatch) {
          const parsedModel = decodeHtml(liMatch[1].replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim());
          if (parsedModel) model = parsedModel;
        }
      }

      if (!rawTitle && !image) continue;
      items.push({
        model_name: extractBrandAndName(rawTitle),
        model,
        model_thumnail_url: image,
      });
    }

    if (items.length > 0) {
      result[cur.id] = { label: tabLabels[cur.id] || cur.id, items };
    }
  }
  return result;
}

function getDevConvexUrl() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return "";
  const match = fs.readFileSync(envPath, "utf8").match(/^NEXT_PUBLIC_CONVEX_URL=(.+)$/m);
  return match ? match[1].trim().replace(/['"]/g, "") : "";
}

async function syncTarget(label, convexUrl, tabs) {
  if (!convexUrl) {
    console.log(`[${label}] Convex URL 없음 - 건너뜀`);
    return;
  }
  console.log(`\n========== [${label}] ${convexUrl} ==========`);
  const client = new ConvexHttpClient(convexUrl);
  const plans = await client.query("careProducts:get");

  for (const plan of plans) {
    if (plan.productType === "standard" || plan.name.includes("더해피450")) continue;
    const mapping = PLAN_TAB_MAP.find((m) => m.match(plan.name));
    if (!mapping || !tabs[mapping.tabId]) {
      console.log(`  [SKIP] ${plan.name} (매칭 탭 없음)`);
      continue;
    }

    const tabInfo = tabs[mapping.tabId];
    const targetUrl = `${CAFE24_URL}?tab=${mapping.tabId}`;
    const prevSyncUrl = plan.syncUrl || "";
    const backupSyncUrl = prevSyncUrl.includes("bizinno.kr")
      ? prevSyncUrl
      : plan.backupSyncUrl || "";

    await client.mutation("careProducts:setSyncUrls", {
      id: plan._id,
      syncUrl: targetUrl,
      backupSyncUrl,
    });

    if (plan.autoUpdate) {
      await client.mutation("careProducts:toggleAutoUpdate", {
        id: plan._id,
        autoUpdate: false,
      });
    }

    const res = await client.mutation("products:applyParsedProductsForPlan", {
      planId: plan._id,
      items: tabInfo.items,
    });
    console.log(
      `  [OK] ${plan.name} <- ${mapping.tabId}(${tabInfo.label}): ${res.inserted}개 반영 (기존 베스트 참조 ${res.preservedBest}건, 백업=${backupSyncUrl ? "보관됨" : "없음"})`
    );
  }
}

async function main() {
  const args = process.argv.slice(2);
  const doProd = args.includes("--prod") || args.includes("--both");
  const doDev = args.includes("--both") || !args.includes("--prod");

  console.log(`Fetching ${CAFE24_URL} ...`);
  const res = await fetch(CAFE24_URL, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "ko-KR,ko;q=0.9",
    },
  });
  if (!res.ok) {
    throw new Error(`Cafe24 요청 실패: HTTP ${res.status}`);
  }
  const html = await res.text();
  if (res.url.includes("veritas-hub.cafe24.com/challenge") || html.includes("veritas-hub.cafe24.com/challenge")) {
    throw new Error("Cafe24 보안 확인 페이지가 반환되었습니다. 잠시 후 다시 시도하거나 브라우저에서 확인하세요.");
  }

  const tabs = parseCafe24Tabs(html);
  const total = Object.values(tabs).reduce((acc, t) => acc + t.items.length, 0);
  console.log(`Parsed ${Object.keys(tabs).length} tabs, total ${total} products.`);
  for (const [id, info] of Object.entries(tabs)) {
    console.log(`  - ${id} (${info.label}): ${info.items.length}개`);
  }

  if (doDev) await syncTarget("DEV", getDevConvexUrl(), tabs);
  if (doProd) await syncTarget("PROD", PROD_CONVEX_URL, tabs);
}

main().catch((err) => {
  console.error("동기화 오류:", err.message || err);
  process.exit(1);
});
