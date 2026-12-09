const $ = (id) => document.getElementById(id);
const fmt = (x) => String(x).replace(".", ",");

// Domaines servant à retrouver les logos. Pour imposer un logo : déposer logos/<domaine>.png dans docs/.
const GROUP_DOMAIN = { "hotels-com": "hotels.com", "accor": "accor.com", "accor-be": "accor.com", "marriott": "marriott.com" };
const SITE_DOMAIN = { "iGraal": "igraal.com", "Widilo": "widilo.fr" };

// --- Relevé au lancement : l'app demande à GitHub Actions de relancer scrape.py, puis lit le nouveau rates.json ---
// (Le navigateur ne peut pas lire iGraal/Widilo lui-même : ces sites n'autorisent pas les lectures depuis une autre page.)
const OWNER = "b0eing380", REPO = "cashback-hotels", WORKFLOW = "daily.yml", BRANCH = "main";
const API = "https://api.github.com/repos/" + OWNER + "/" + REPO;
const MIN_AGE_MS = 10 * 60 * 1000;      // pas de nouveau relevé si le dernier a moins de 10 min
const POLL_MS = 5000;                    // interrogation de GitHub toutes les 5 s pendant le relevé
const START_TIMEOUT_MS = 90 * 1000;      // délai max avant que GitHub démarre le relevé
const RUN_TIMEOUT_MS = 6 * 60 * 1000;    // délai max total du relevé
const TOKEN_KEY = "gh-token";
const RAW = "application/vnd.github.raw+json";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function getToken() { try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; } }
function setToken(v) { try { if (v) localStorage.setItem(TOKEN_KEY, v); else localStorage.removeItem(TOKEN_KEY); } catch (e) {} }

async function gh(path, opts = {}) {
  const headers = { "Authorization": "Bearer " + getToken(), "Accept": opts.accept || "application/vnd.github+json" };
  if (opts.body) headers["Content-Type"] = "application/json";
  const res = await fetch(API + path, { method: opts.method || "GET", cache: "no-store", headers,
                                        body: opts.body ? JSON.stringify(opts.body) : undefined });
  if (!res.ok) {
    if (res.status === 401) throw new Error("jeton refusé ou expiré (401)");
    if (res.status === 403 || res.status === 404) throw new Error("droits du jeton insuffisants (" + res.status + ")");
    throw new Error("GitHub HTTP " + res.status);
  }
  return res.status === 204 ? null : res.json();
}

let current = null;   // dernières données affichées
let scanT0 = 0;       // heure de début du relevé en cours (0 = aucun)
let scanning = null;  // promesse du relevé en cours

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

// Avec jeton : lecture directe dans le dépôt (à jour dès la fin du relevé, sans attendre la republication du site).
// Sans jeton ou hors connexion : rates.json publié sur le site (ou en cache).
async function fetchData() {
  if (getToken()) {
    try { return await gh("/contents/docs/rates.json?ref=" + BRANCH, { accept: RAW }); } catch (e) { /* repli */ }
  }
  const res = await fetch("rates.json?t=" + Date.now(), { cache: "no-store" });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

async function load() {
  try {
    current = await fetchData();
    render(current);
  } catch (e) {
    if (!current) {
      $("big").textContent = "—";
      $("who").textContent = "Impossible de charger les taux (" + e.message + ")";
    }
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

  updLine(d);
  const bad = d.rows.filter((r) => r.rate == null);
  $("issues").hidden = bad.length === 0;
  $("issues-sum").textContent = bad.length + " source" + (bad.length > 1 ? "s" : "") + " non relevée" + (bad.length > 1 ? "s" : "");
  $("issues-list").textContent = "";
  for (const r of bad) { const li = document.createElement("li"); li.textContent = d.merchants[r.merchant] + " / " + r.site + " : " + (r.error || "inconnu"); $("issues-list").append(li); }
}

// --- Heure du relevé en UTC (Z) et alerte si > 24 h ---
function updLine(d) {
  const t = new Date(d.updated);
  const p2 = (n) => String(n).padStart(2, "0");
  const MOIS = ["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","OCT","NOV","DEC"];
  const now = new Date();
  const valid = !isNaN(t.getTime());
  const old = !valid || now - t > 24 * 3600 * 1000;
  $("stale").hidden = !old;
  if (scanT0) return;  // pendant un relevé, la ligne affiche « SCAN nnS »
  const hhmm = p2(t.getUTCHours()) + ":" + p2(t.getUTCMinutes()) + "Z";
  const sameDay = t.getUTCFullYear() === now.getUTCFullYear() && t.getUTCMonth() === now.getUTCMonth() && t.getUTCDate() === now.getUTCDate();
  $("upd").textContent = valid ? "UPD " + (sameDay ? "" : p2(t.getUTCDate()) + MOIS[t.getUTCMonth()] + " ") + hhmm : "UPD --:--Z";
  $("upd").classList.toggle("old", old);
}

const latestRun = async () => (await gh("/actions/workflows/" + WORKFLOW + "/runs?per_page=1")).workflow_runs[0];

async function runScan() {
  scanT0 = Date.now();
  $("scanmsg").hidden = true;
  const tick = () => { $("upd").textContent = "SCAN " + Math.round((Date.now() - scanT0) / 1000) + "S"; };
  $("upd").classList.remove("old");
  $("upd").classList.add("scan");
  tick();
  const timer = setInterval(tick, 1000);
  try {
    // Si un relevé est déjà en cours (app rouverte, relevé quotidien), on le suit au lieu d'en lancer un autre.
    let run = await latestRun();
    if (!run || run.status === "completed") {
      const lastId = run ? run.id : 0;
      await gh("/actions/workflows/" + WORKFLOW + "/dispatches",
               { method: "POST", body: { ref: BRANCH, inputs: { source: "app" } } });
      run = null;
      while (!run) {
        if (Date.now() - scanT0 > START_TIMEOUT_MS) throw new Error("GitHub n'a pas démarré le relevé");
        await sleep(POLL_MS);
        const r = await latestRun();
        if (r && r.id > lastId) run = r;
      }
    }
    while (run.status !== "completed") {
      if (Date.now() - scanT0 > RUN_TIMEOUT_MS) throw new Error("relevé trop long");
      await sleep(POLL_MS);
      run = await gh("/actions/runs/" + run.id);
    }
    if (run.conclusion !== "success") throw new Error("relevé en échec sur GitHub (" + run.conclusion + ")");
    current = await gh("/contents/docs/rates.json?ref=" + BRANCH, { accept: RAW });
  } catch (e) {
    $("scanmsg").textContent = "SCAN FAILED : " + e.message;
    $("scanmsg").hidden = false;
  } finally {
    clearInterval(timer);
    scanT0 = 0;
    $("upd").classList.remove("scan");
    if (current) render(current); else $("upd").textContent = "";
  }
}

function scan() {
  if (!scanning) scanning = runScan().finally(() => { scanning = null; });
  return scanning;
}

// À l'ouverture et au retour dans l'app : affichage immédiat des derniers taux, puis relevé s'ils ont plus de 10 min.
async function start(force) {
  await load();
  if (!getToken()) return;
  const age = current ? Date.now() - new Date(current.updated).getTime() : NaN;
  if (force || !(age < MIN_AGE_MS)) scan();
}

// --- Réglage du jeton ---
function liveSummary(msg) {
  $("live-sum").textContent = msg || (getToken() ? "Relevé au lancement : actif" : "Relevé au lancement : inactif (jeton à saisir)");
}
$("token-save").addEventListener("click", async () => {
  const v = $("token").value.trim();
  if (!v) return;
  setToken(v);
  try { await gh("/actions/workflows/" + WORKFLOW); }
  catch (e) { setToken(""); liveSummary("Jeton non enregistré : " + e.message); return; }
  $("token").value = "";
  liveSummary();
  $("live").open = false;
  start(true);
});
$("token-del").addEventListener("click", () => { setToken(""); liveSummary(); });

$("refresh").addEventListener("click", () => start(true));
document.addEventListener("visibilitychange", () => { if (!document.hidden) start(false); });
liveSummary();
start(false);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
