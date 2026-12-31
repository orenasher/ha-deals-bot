// Writes the Hebrew post with Claude (Anthropic API), from the product photo
// or screenshot, product data from AliExpress (when available) and Oren's notes.

const API_BASE = process.env.ANTHROPIC_API_BASE || "https://api.anthropic.com";
export const LINK_PLACEHOLDER = "{{LINK}}";

// Shown in every post that needs an Apple home hub.
const HUB_INFO_URL = "https://www.facebook.com/100063656108226/posts/899569018841627/";

const PLATFORMS = {
  apple_home: "תומך בבית חכם - Apple HomeKit Israel",
  matter: "תומך בבית חכם - matter Israel",
  google: "תומך בבית חכם - Google Assistant Israel",
  alexa: "תומך בבית חכם - Amazon Alexa Israel",
  home_assistant: "תומך בבית חכם - Home Assistant Israel",
  hubitat: "תומך בבית חכם - Hubitat Israel",
  smartthings: "תומך במשתמשי SmartThings בישראל",
};

const SYSTEM = `אתה מכין פוסטים בעברית עבור אורן, שמנהל את הקהילה "בית חכם - Apple Home Israel" של חובבי בית חכם שתומך ב-Apple Home (HomeKit).
הפוסטים מתפרסמים בשם הקהילה, עם קישור לרכישה בעליאקספרס. אתה מחזיר את התוכן בשדות, והתוסף מסדר אותם בפוסט במבנה הקבוע של הקהילה. לכן אל תוסיף עיגולים צבעוניים, אימוג'י בתחילת שורה או קישורים.

כללים:
1. השתמש רק בעובדות שמופיעות בתמונה, בנתוני המוצר או בהערות של אורן. אל תמציא מפרט, מחיר, הנחה, דירוג או תאימות. מה שאורן כותב בהערות הוא עובדה.
2. platforms: רק פלטפורמות שהתמיכה בהן כתובה במפורש בחומר. הערכים האפשריים: ${Object.keys(PLATFORMS).join(", ")}. אם לא ברור אם יש תמיכה ב-Apple Home, השאר אותה בחוץ והוסף אזהרה.
3. thread: true רק אם כתוב במפורש שהמוצר עובד ב-Thread.
4. title: סוג המוצר, המותג והדגם אם ידועים, בשורה אחת קצרה. למשל "מתג חכם לתאורה Zigbee".
5. requirements: מה חייבים כדי שהמוצר יעבוד, למשל האב של היצרן, חוט אפס או חשמלאי מוסמך. בלי רכזת Apple, היא מתווספת אוטומטית. מוצר שמתחבר לחשמל הקבוע בבית: הוסף "התקנה על ידי חשמלאי מוסמך בלבד".
6. highlight: היתרון הבולט ביותר במשפט אחד או שניים, או מחרוזת ריקה אם אין משהו מיוחד.
7. features: 4 עד 10 שורות קצרות, תכונה אחת בכל שורה. כלול פרוטוקול אם ידוע ("פרוטוקול: Zigbee"). אם יש כמה גרסאות של המוצר, ציין את ההבדל ביניהן. אל תחזור כאן על הפלטפורמות.
8. price: המחיר כפי שהוא מופיע בחומר, או מחרוזת ריקה.
9. כתוב בעברית טבעית, בגוף ראשון רבים ("אצלנו", "בדקנו"). כתוב שבדקנו מוצר או שיש לנו אותו רק אם אורן כתב את זה. טקסט רגיל בלבד, בלי Markdown, HTML או האשטגים.
10. אל תכתוב שום דבר על קישור שותפים או על עמלה, ואל תוסיף קישורים לרשתות החברתיות.

ענה ב-JSON בלבד, בלי שום טקסט מסביב, במבנה:
{"product_name": "שם קצר", "title": "", "requirements": [], "highlight": "", "features": [], "platforms": [], "thread": false, "price": "", "warnings": ["הערות לאורן בעברית, למשל מה לא היה ברור"]}`;

const line = (v) => (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
const lines = (v) => (Array.isArray(v) ? v.map(line).filter(Boolean) : []);

/** Lays the facts out in the community's fixed format. */
export function renderPost(o) {
  const platforms = [...new Set(Array.isArray(o.platforms) ? o.platforms : [])].filter((p) => Object.hasOwn(PLATFORMS, p));
  const red = [];
  if (platforms.includes("apple_home")) {
    red.push(
      o.thread === true
        ? "כדי לחבר את המוצר, לשלוט מחוץ לבית וליצור פעולות אוטומטיות אתם חייבים רכזת Apple שתומכת ב-Thread (למשל HomePod mini)."
        : "כדי לשלוט מחוץ לבית וליצור פעולות אוטומטיות אתם חייבים רכזת Apple.",
      `למידע נוסף היכנסו לכאן: ${HUB_INFO_URL}`,
    );
  }
  red.push(...lines(o.requirements));
  const green = [...lines(o.features), ...Object.keys(PLATFORMS).filter((p) => platforms.includes(p)).map((p) => PLATFORMS[p])];
  const blue = ["המוכר: AliExpress"];
  if (line(o.price)) blue.push(`מחיר: ${line(o.price)}`);
  blue.push(`קישור לרכישה: ${LINK_PLACEHOLDER}`);
  const block = (dot, items) => items.map((t) => dot + t).join("\n");
  const highlight = line(o.highlight);
  return [block("🟣", [line(o.title)]), block("🔴", red), highlight && `⭐${highlight}`, block("🟢", green), block("🔵", blue)].filter(Boolean).join("\n\n");
}

function mediaType(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return "image/png";
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57) return "image/webp";
  if (buf[0] === 0x47 && buf[1] === 0x49) return "image/gif";
  return "image/jpeg";
}

export class PostWriter {
  constructor({ apiKey, model }) {
    this.apiKey = apiKey;
    this.model = model || "claude-sonnet-5-5";
  }

  /**
   * @param {object} input
   * @param {Buffer|null} input.image product photo or screenshot
   * @param {object|null} input.product data from the AliExpress API or the product page
   * @param {string} input.notes Oren's own words about the product
   * @param {string} [input.previousPost] set when asking for a different version
   * @param {string} [input.instruction] extra request, e.g. "shorter"
   */
  async write({ image, product, notes, previousPost, instruction }) {
    if (!this.apiKey) throw new Error("חסר מפתח Anthropic API בהגדרות התוסף.");
    const content = [];
    if (image) {
      content.push({ type: "image", source: { type: "base64", media_type: mediaType(image), data: image.toString("base64") } });
    }
    const parts = [];
    if (product) parts.push("נתוני המוצר מעליאקספרס:\n" + JSON.stringify(stripEmpty(product), null, 2));
    if (notes) parts.push("הערות של אורן על המוצר:\n" + notes);
    if (!product && !notes && image) parts.push("כל המידע נמצא בתמונה (צילום של המוצר או של דף המוצר).");
    if (previousPost) parts.push("זו הגרסה הקודמת, כתוב גרסה שונה וטובה יותר:\n" + previousPost);
    if (instruction) parts.push("בקשה של אורן לגרסה הזו: " + instruction);
    parts.push("כתוב את הפוסט.");
    content.push({ type: "text", text: parts.join("\n\n") });

    const res = await fetch(`${API_BASE}/v1/messages`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({ model: this.model, max_tokens: 3000, system: SYSTEM, messages: [{ role: "user", content }] }),
      signal: AbortSignal.timeout(90000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = (data.error && data.error.message) || `HTTP ${res.status}`;
      throw new Error(`Anthropic API: ${msg}`);
    }
    const text = (data.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
    return parseAnswer(text);
  }
}

export function parseAnswer(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  let obj = null;
  if (start >= 0 && end > start) {
    try {
      obj = JSON.parse(text.slice(start, end + 1));
    } catch {
      obj = null;
    }
  }
  let post;
  if (obj && line(obj.title) && lines(obj.features).length) {
    post = renderPost(obj);
  } else {
    // Fall back to the raw text rather than failing.
    post = text.replace(/\*\*/g, "").trim();
    obj = { product_name: "", warnings: ["התשובה לא הגיעה במבנה הצפוי, בדוק את הפוסט לפני פרסום."] };
  }
  if (!post.includes(LINK_PLACEHOLDER)) post += `\n\n🔵קישור לרכישה: ${LINK_PLACEHOLDER}`;
  return {
    productName: String(obj.product_name || "").trim(),
    post,
    warnings: Array.isArray(obj.warnings) ? obj.warnings.map(String).filter(Boolean) : [],
  };
}

function stripEmpty(o) {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)));
}
