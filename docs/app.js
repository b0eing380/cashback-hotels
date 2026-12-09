const $ = (id) => document.getElementById(id);
const fmt = (x) => String(x).replace(".", ",");

async function load() {
  $("reco").textContent = "Chargement…";
  try {
    const res = await fetch("rates.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    render(await res.json());
  } catch (e) {
    $("reco").textContent = "Impossible de charger les taux (" + e.message + ").";
  }
}

function render(d) {
  const rec = d.recommendation;
  $("reco").textContent = rec.message;

  const sites = [...new Set(d.rows.map((r) => r.site))];
  const best = rec.best;
  let html = "<table><thead><tr><th></th>" + sites.map((s) => `<th>${s}</th>`).join("") + "</tr></thead><tbody>";
  for (const [key, label] of Object.entries(d.merchants)) {
    html += `<tr><td>${label}</td>`;
    for (const s of sites) {
      const r = d.rows.find((x) => x.merchant === key && x.site === s);
      if (!r || r.rate == null) { html += '<td class="na">—</td>'; continue; }
      const isBest = best && best.merchant === key && best.site === s;
      html += `<td class="${isBest ? "best" : ""}">${fmt(r.rate)} %${r.upto ? "ᵘ" : ""}` +
              (r.ambiguous ? ' <span class="flag">⚠</span>' : "") + "</td>";
    }
    html += "</tr>";
  }
  $("table").innerHTML = html + "</tbody></table>";

  const bad = d.rows.filter((r) => r.rate == null);
  $("issues").hidden = bad.length === 0;
  $("issues-list").innerHTML = bad
    .map((r) => `<li>${d.merchants[r.merchant]} / ${r.site} : ${r.error || "inconnu"}</li>`)
    .join("");

  $("updated").textContent = "Relevé du " + new Date(d.updated).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" });
}

$("refresh").addEventListener("click", load);
document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
load();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
