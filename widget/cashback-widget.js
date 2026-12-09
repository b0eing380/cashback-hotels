// Widget iOS pour l'app gratuite « Scriptable » (App Store). Colle ce script dans Scriptable,
// remplace RATES_URL par l'adresse de ton rates.json, puis ajoute un widget Scriptable à l'écran d'accueil.
const RATES_URL = "https://VOTRE-PSEUDO.github.io/VOTRE-DEPOT/rates.json";

const w = new ListWidget();
w.backgroundColor = new Color("#0e7490");
try {
  const d = await new Request(RATES_URL + "?t=" + Date.now()).loadJSON();
  const best = d.recommendation.best;
  const title = w.addText("Cashback hôtels");
  title.textColor = new Color("#ffffff", 0.7);
  title.font = Font.semiboldSystemFont(12);
  w.addSpacer(4);
  if (best) {
    const big = w.addText(`${String(best.rate).replace(".", ",")} %`);
    big.textColor = Color.white();
    big.font = Font.boldSystemFont(34);
    const sub = w.addText(`${d.merchants[best.merchant]} via ${best.site}`);
    sub.textColor = Color.white();
    sub.font = Font.mediumSystemFont(14);
  } else {
    const t = w.addText("Aucun taux relevé");
    t.textColor = Color.white();
  }
  w.addSpacer();
  const up = w.addText("Relevé : " + new Date(d.updated).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }));
  up.textColor = new Color("#ffffff", 0.7);
  up.font = Font.systemFont(10);
} catch (e) {
  const t = w.addText("Erreur : " + e.message);
  t.textColor = Color.white();
  t.font = Font.systemFont(12);
}
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);
if (config.runsInWidget) Script.setWidget(w); else await w.presentSmall();
Script.complete();
