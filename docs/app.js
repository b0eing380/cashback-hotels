const $ = (id) => document.getElementById(id);
const fmt = (x) => String(x).replace(".", ",");

// Domaines servant à retrouver les logos. Pour imposer un logo : déposer logos/<domaine>.png dans docs/.
const GROUP_DOMAIN = { "hotels-com": "hotels.com", "accor": "accor.com", "accor-be": "accor.com", "marriott": "marriott.com" };
const SITE_DOMAIN = { "iGraal": "igraal.com", "Widilo": "widilo.fr" };

function logo(domain, label, small) {
  const el = document.createElement("span");
  el.className = "logo" + (small ? " sm" : "");
  const initial = () => { el.textContent = (label || "?").charAt(0).toUpperCase(); };
  if (!domain) { initial(); return el; }
  const img = new Image();
  img.alt = "";
  img.onerror = () => {
    img.onerror = () => { img.remove(); initial(); };          // 3e repli : initiale
    img.src = "https://www.google.com/s2/favicons?sz=128&domain=" + encodeURIComponent(domain); // 2e : icône publique du site
  };
  img.src = "logos/" + domain + ".png";                          // 1er : image déposée dans le dépôt
  el.appendChild(img);
  return el;
}

function span(cls, text) { const e = document.createElement("span"); if (cls) e.className = cls; e.textContent = text; return e; }

async function load() {
  try {
    const res = await fetch("rates.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    render(await res.json());
  } catch (e) {
    $("big").textContent = "—";
    $("who").textContent = "Impossible de charger les taux (" + e.message + ")";
  }
}

function render(d) {
  const best = d.recommendation && d.recommendation.best;
  const rowOf = (m, s) => d.rows.find((r) => r.merchant === m && r.site === s);

  // --- Bloc principal ---
  const who = $("who"); who.textContent = "";
  if (best) {
    const r = rowOf(best.merchant, best.site) || {};
    $("big").innerHTML = fmt(best.rate) + "<small>%</small>";
    who.append(logo(GROUP_DOMAIN[best.merchant], d.merchants[best.merchant], true), span("", d.merchants[best.merchant]),
               span("via", "via"), logo(SITE_DOMAIN[best.site], best.site, true), span("site", best.site));
    const link = r.app_url || r.url;
    $("go").hidden = !link;
    if (link) $("go").href = link;
  } else {
    $("big").textContent = "—";
    who.textContent = "Aucun taux relevé aujourd'hui";
    $("go").hidden = true;
  }

  // --- Groupes d'hôtels ---
  const groups = $("groups"); groups.textContent = "";
  for (const [key, label] of Object.entries(d.merchants)) {
    const rows = d.rows.filter((r) => r.merchant === key && r.rate != null).sort((a, b) => b.rate - a.rate);
    const g = document.createElement("section"); g.className = "group";
    const head = document.createElement("div"); head.className = "ghead";
    head.append(logo(GROUP_DOMAIN[key], label), span("", label));
    g.append(head);
    if (!rows.length) g.append(span("none", "Aucun taux relevé"));
    for (const r of rows) {
      const row = document.createElement("div");
      row.className = "row" + (best && best.merchant === key && best.site === r.site ? " best" : "");
      const rate = document.createElement("span"); rate.className = "rate";
      rate.append(document.createTextNode(fmt(r.rate) + " %"));
      row.append(logo(SITE_DOMAIN[r.site], r.site, true), span("name", r.site), rate);
      g.append(row);
    }
    groups.append(g);
  }

  // --- Heure du relevé en UTC (Z) et alerte si > 24 h ---
  const t = new Date(d.updated);
  const p2 = (n) => String(n).padStart(2, "0");
  const MOIS = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  const hhmm = p2(t.getUTCHours()) + ":" + p2(t.getUTCMinutes()) + "Z";
  const now = new Date();
  const sameDay = t.getUTCFullYear() === now.getUTCFullYear() && t.getUTCMonth() === now.getUTCMonth() && t.getUTCDate() === now.getUTCDate();
  const valid = !isNaN(t.getTime());
  $("upd").textContent = valid ? "UPD " + (sameDay ? "" : p2(t.getUTCDate()) + MOIS[t.getUTCMonth()] + " ") + hhmm : "UPD --:--Z";
  const old = !valid || now - t > 24 * 3600 * 1000;
  $("upd").classList.toggle("old", old);
  $("stale").hidden = !old;
  const bad = d.rows.filter((r) => r.rate == null);
  $("issues").hidden = bad.length === 0;
  $("issues-sum").textContent = bad.length + " source" + (bad.length > 1 ? "s" : "") + " non relevée" + (bad.length > 1 ? "s" : "");
  $("issues-list").textContent = "";
  for (const r of bad) { const li = document.createElement("li"); li.textContent = d.merchants[r.merchant] + " / " + r.site + " : " + (r.error || "inconnu"); $("issues-list").append(li); }
}

$("refresh").addEventListener("click", load);
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
load();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
