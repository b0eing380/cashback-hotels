// Widget iOS pour l'app gratuite « Scriptable » : meilleur cashback hôtels du jour.
// Petit widget : le taux en grand + enseigne + site. Moyen widget : en plus, le meilleur taux de chaque groupe.
// Toucher le widget ouvre la page de l'enseigne chez le site de cashback concerné.
const RATES_URL = "https://b0eing380.github.io/cashback-hotels/rates.json";

const GROUP_DOMAIN = { "hotels-com": "hotels.com", "accor": "accor.com", "accor-be": "accor.com", "marriott": "marriott.com" };
const SITE_DOMAIN = { "iGraal": "igraal.com", "Widilo": "widilo.fr" };
const fmt = (x) => String(x).replace(".", ",");

async function icon(domain) {
  try { return await new Request("https://www.google.com/s2/favicons?sz=64&domain=" + domain).loadImage(); }
  catch (e) { return null; }
}

const CYAN = "#00e5ff", GREEN = "#00ff66", AMBER = "#ffb300";

function text(parent, s, size, weight, opacity, color) {
  const t = parent.addText(s);
  t.textColor = new Color(color || "#ffffff", opacity === undefined ? 1 : opacity);
  t.font = Font.boldMonospacedSystemFont(size);
  t.minimumScaleFactor = 0.6;
  t.lineLimit = 1;
  return t;
}

async function logoAndName(parent, domain, name, size, color) {
  const row = parent.addStack();
  row.centerAlignContent();
  const img = domain ? await icon(domain) : null;
  if (img) {
    const i = row.addImage(img);
    i.imageSize = new Size(size + 2, size + 2);
    i.cornerRadius = 4;
    row.addSpacer(5);
  }
  text(row, name.toUpperCase(), size, "semi", 1, color);
  return row;
}

const w = new ListWidget();
w.backgroundColor = new Color("#000000");
w.setPadding(14, 14, 12, 14);

try {
  const d = await new Request(RATES_URL + "?t=" + Date.now()).loadJSON();
  const best = d.recommendation.best;
  const medium = config.widgetFamily === "medium";

  const main = medium ? w.addStack() : w;
  const left = medium ? main.addStack() : w;
  if (medium) left.layoutVertically();

  text(left, "BEST CASHBACK", 10, "semi", 1, CYAN);
  if (best) {
    const row = d.rows.find((r) => r.merchant === best.merchant && r.site === best.site) || {};
    left.addSpacer(4);
    text(left, fmt(best.rate) + "%", medium ? 52 : 46, "bold");
    left.addSpacer(4);
    await logoAndName(left, GROUP_DOMAIN[best.merchant], d.merchants[best.merchant], 13);
    left.addSpacer(2);
    const via = left.addStack();
    via.centerAlignContent();
    text(via, "VIA ", 11, "regular", 0.6);
    const sv = await logoAndName(via, SITE_DOMAIN[best.site], best.site, 11, CYAN);
    const link = row.app_url || row.url;
    if (link) w.url = link;

    if (medium) {
      main.addSpacer();
      const right = main.addStack();
      right.layoutVertically();
      right.centerAlignContent();
      for (const [key, label] of Object.entries(d.merchants)) {
        const rates = d.rows.filter((r) => r.merchant === key && r.rate != null).map((r) => r.rate);
        if (!rates.length) continue;
        const line = right.addStack();
        line.centerAlignContent();
        text(line, label.toUpperCase(), 11, "regular", 1);
        line.addSpacer(10);
        text(line, fmt(Math.max(...rates)) + "%", 15, "bold", 1, GREEN);
        right.addSpacer(6);
      }
    }
  } else {
    left.addSpacer();
    text(left, "Aucun taux relevé", 14, "semi");
  }
  w.addSpacer();
  const t = new Date(d.updated);
  const p2 = (n) => String(n).padStart(2, "0");
  const stale = isNaN(t.getTime()) || Date.now() - t > 24 * 3600 * 1000;
  const upd = isNaN(t.getTime()) ? "--:--Z" : p2(t.getUTCHours()) + ":" + p2(t.getUTCMinutes()) + "Z";
  text(w, stale ? "RATES OLDER THAN 24H" : "UPD " + upd, 9, "regular", 1, stale ? AMBER : CYAN);
} catch (e) {
  text(w, "Erreur : " + e.message, 12, "regular");
}

w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
Script.complete();
