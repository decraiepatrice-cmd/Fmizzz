// Fourmizzz Stats - lit les relevés du dossier data/ et affiche joueurs et alliances.

const $ = (id) => document.getElementById(id);
const nombre = (n) => Number(n).toLocaleString("fr-FR");

// Positions des champs dans un relevé joueur et alliance (voir scripts/collecte.py)
const J = { id: 0, pseudo: 1, alliance: 2, terrain: 3, bat: 4, tech: 5, trophees: 6, x: 7, y: 8 };
const A = { tag: 0, nom: 1, membres: 2, terrain: 3, bat: 4, tech: 5, trophees: 6 };

let serveur = "2";
let releves = [];        // un relevé par jour, du plus ancien au plus récent
let graphiques = {};

async function charger() {
  $("etat").textContent = "Chargement…";
  releves = [];
  try {
    const rep = await fetch(`data/s${serveur}/index.json`);
    if (!rep.ok) throw new Error("pas encore de données");
    const jours = await rep.json();
    // On charge tous les relevés en parallèle.
    releves = await Promise.all(
      jours.map((j) => fetch(`data/s${serveur}/${j}.json`).then((r) => r.json()))
    );
    $("etat").textContent = `${releves.length} relevé(s), dernier : ${releves[releves.length - 1].jour}`;
  } catch (e) {
    $("etat").textContent = "Aucune donnée pour ce serveur pour l'instant. Lance la collecte une première fois.";
  }
  $("fiche-joueur").innerHTML = "";
  $("fiche-alliance").innerHTML = "";
}

function dernier() { return releves[releves.length - 1]; }

// ---------- Recherche ----------
function brancherRecherche(champ, liste, chercher, afficher) {
  champ.addEventListener("input", () => {
    const q = champ.value.trim().toLowerCase();
    liste.innerHTML = "";
    if (q.length < 2 || !releves.length) return;
    chercher(q).slice(0, 10).forEach(({ texte, valeur }) => {
      const li = document.createElement("li");
      li.textContent = texte;
      li.onclick = () => { liste.innerHTML = ""; champ.value = ""; afficher(valeur); };
      liste.appendChild(li);
    });
  });
}

brancherRecherche(
  $("recherche-joueur"), $("suggestions-joueur"),
  (q) => dernier().joueurs
    .filter((j) => j[J.pseudo].toLowerCase().includes(q))
    .map((j) => ({ texte: `${j[J.pseudo]}${j[J.alliance] ? " [" + j[J.alliance] + "]" : ""}`, valeur: j[J.id] })),
  afficherJoueur
);

brancherRecherche(
  $("recherche-alliance"), $("suggestions-alliance"),
  (q) => dernier().alliances
    .filter((a) => a[A.tag].toLowerCase().includes(q) || a[A.nom].toLowerCase().includes(q))
    .map((a) => ({ texte: `${a[A.tag]} - ${a[A.nom]}`, valeur: a[A.tag] })),
  afficherAlliance
);

// ---------- Graphiques ----------
function courbe(idCanvas, titre, labels, donnees) {
  if (graphiques[idCanvas]) graphiques[idCanvas].destroy();
  graphiques[idCanvas] = new Chart($(idCanvas), {
    type: "line",
    data: { labels, datasets: [{ label: titre, data: donnees, borderColor: "#8a6d1f", tension: 0.2, pointRadius: 2 }] },
    options: { plugins: { legend: { display: true } }, scales: { y: { ticks: { callback: (v) => nombre(v) } } } },
  });
}

function bloc(idCanvas) {
  return `<div class="graphique"><canvas id="${idCanvas}"></canvas></div>`;
}

// ---------- Fiche joueur ----------
function afficherJoueur(id) {
  // Historique du joueur : une ligne par relevé où il apparaît.
  const histo = [];
  releves.forEach((r) => {
    const j = r.joueurs.find((x) => x[J.id] === id);
    if (j) histo.push({ jour: r.jour, j });
  });
  if (!histo.length) return;
  const actuel = histo[histo.length - 1].j;
  const premier = histo[0].j;
  const diff = (champ) => actuel[champ] - premier[champ];
  const signe = (n) => (n > 0 ? "+" : "") + nombre(n);

  // Changements d'alliance et de pseudo
  const changements = [];
  for (let i = 1; i < histo.length; i++) {
    const avant = histo[i - 1].j, apres = histo[i].j;
    if (avant[J.alliance] !== apres[J.alliance]) {
      changements.push(`${histo[i].jour} : ${avant[J.alliance] || "aucune alliance"} → ${apres[J.alliance] || "aucune alliance"}`);
    }
    if (avant[J.pseudo] !== apres[J.pseudo]) {
      changements.push(`${histo[i].jour} : pseudo ${avant[J.pseudo]} → ${apres[J.pseudo]}`);
    }
  }

  const labels = histo.map((h) => h.jour);
  $("fiche-joueur").innerHTML = `
    <h2>${actuel[J.pseudo]} ${actuel[J.alliance] ? "[" + actuel[J.alliance] + "]" : ""}</h2>
    <p>Coordonnées : ${actuel[J.x]} / ${actuel[J.y]} - suivi depuis le ${histo[0].jour}</p>
    <div class="cartes">
      <div class="carte"><small>Terrain de chasse</small><b>${nombre(actuel[J.terrain])}</b><small>${signe(diff(J.terrain))} depuis le début</small></div>
      <div class="carte"><small>Score fourmilière</small><b>${nombre(actuel[J.bat])}</b><small>${signe(diff(J.bat))}</small></div>
      <div class="carte"><small>Score technologie</small><b>${nombre(actuel[J.tech])}</b><small>${signe(diff(J.tech))}</small></div>
      <div class="carte"><small>Trophées</small><b>${nombre(actuel[J.trophees])}</b><small>${signe(diff(J.trophees))}</small></div>
    </div>
    <h3>Changements d'alliance et de pseudo</h3>
    ${changements.length ? "<ul>" + changements.map((c) => `<li>${c}</li>`).join("") + "</ul>" : "<p>Aucun changement depuis le début du suivi.</p>"}
    ${bloc("g-terrain")}${bloc("g-bat")}${bloc("g-tech")}${bloc("g-troph")}
  `;
  courbe("g-terrain", "Terrain de chasse (cm²)", labels, histo.map((h) => h.j[J.terrain]));
  courbe("g-bat", "Score fourmilière", labels, histo.map((h) => h.j[J.bat]));
  courbe("g-tech", "Score technologie", labels, histo.map((h) => h.j[J.tech]));
  courbe("g-troph", "Trophées", labels, histo.map((h) => h.j[J.trophees]));
}

// ---------- Fiche alliance ----------
function afficherAlliance(tag) {
  const histo = [];
  releves.forEach((r) => {
    const a = r.alliances.find((x) => x[A.tag] === tag);
    if (a) histo.push({ jour: r.jour, a });
  });
  if (!histo.length) return;
  const actuel = histo[histo.length - 1].a;
  const labels = histo.map((h) => h.jour);

  // Membres actuels, triés par terrain de chasse
  const membres = dernier().joueurs
    .filter((j) => j[J.alliance] === tag)
    .sort((a, b) => b[J.terrain] - a[J.terrain]);

  // Arrivées et départs entre deux relevés consécutifs
  const mouvements = [];
  for (let i = 1; i < releves.length; i++) {
    const avant = new Map(releves[i - 1].joueurs.filter((j) => j[J.alliance] === tag).map((j) => [j[J.id], j[J.pseudo]]));
    const apres = new Map(releves[i].joueurs.filter((j) => j[J.alliance] === tag).map((j) => [j[J.id], j[J.pseudo]]));
    apres.forEach((pseudo, id) => { if (!avant.has(id)) mouvements.push(`${releves[i].jour} : ${pseudo} arrive`); });
    avant.forEach((pseudo, id) => { if (!apres.has(id)) mouvements.push(`${releves[i].jour} : ${pseudo} part`); });
  }

  $("fiche-alliance").innerHTML = `
    <h2>[${actuel[A.tag]}] ${actuel[A.nom]}</h2>
    <div class="cartes">
      <div class="carte"><small>Membres</small><b>${actuel[A.membres]}</b></div>
      <div class="carte"><small>Terrain total</small><b>${nombre(actuel[A.terrain])}</b></div>
      <div class="carte"><small>Score fourmilière</small><b>${nombre(actuel[A.bat])}</b></div>
      <div class="carte"><small>Score technologie</small><b>${nombre(actuel[A.tech])}</b></div>
      <div class="carte"><small>Trophées (somme)</small><b>${nombre(actuel[A.trophees])}</b></div>
    </div>
    ${bloc("ga-membres")}${bloc("ga-terrain")}${bloc("ga-bat")}${bloc("ga-tech")}
    <h3>Arrivées et départs</h3>
    ${mouvements.length ? "<ul>" + mouvements.reverse().map((m) => `<li>${m}</li>`).join("") + "</ul>" : "<p>Aucun mouvement depuis le début du suivi.</p>"}
    <h3>Membres actuels</h3>
    <table>
      <tr><th>Pseudo</th><th>Terrain</th><th>Fourmilière</th><th>Technologie</th><th>Trophées</th></tr>
      ${membres.map((j) => `<tr><td>${j[J.pseudo]}</td><td>${nombre(j[J.terrain])}</td><td>${nombre(j[J.bat])}</td><td>${nombre(j[J.tech])}</td><td>${nombre(j[J.trophees])}</td></tr>`).join("")}
    </table>
  `;
  courbe("ga-membres", "Nombre de membres", labels, histo.map((h) => h.a[A.membres]));
  courbe("ga-terrain", "Terrain total (cm²)", labels, histo.map((h) => h.a[A.terrain]));
  courbe("ga-bat", "Score fourmilière total", labels, histo.map((h) => h.a[A.bat]));
  courbe("ga-tech", "Score technologie total", labels, histo.map((h) => h.a[A.tech]));
}

// ---------- Onglets et serveur ----------
function onglet(nom) {
  $("vue-joueur").hidden = nom !== "joueur";
  $("vue-alliance").hidden = nom !== "alliance";
  $("onglet-joueur").classList.toggle("actif", nom === "joueur");
  $("onglet-alliance").classList.toggle("actif", nom === "alliance");
}
$("onglet-joueur").onclick = () => onglet("joueur");
$("onglet-alliance").onclick = () => onglet("alliance");
$("serveur").onchange = (e) => { serveur = e.target.value; charger(); };

charger();
