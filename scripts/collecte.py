"""Télécharge les exports publics de Fourmizzz et ajoute un relevé du jour.

Utilise uniquement l'API officielle (https://sX.fourmizzz.fr/api/exports/).
Une seule récupération par serveur et par exécution.
"""
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

SERVEURS = [2, 5]
DOSSIER = Path(__file__).resolve().parent.parent / "data"


def telecharger(url):
    requete = urllib.request.Request(
        url, headers={"User-Agent": "fourmizzz-stats (outil communautaire)"}
    )
    with urllib.request.urlopen(requete, timeout=60) as reponse:
        return json.load(reponse)


def collecter(serveur):
    base = f"https://s{serveur}.fourmizzz.fr/api/exports"
    versions = telecharger(base + "/")
    if not versions.get("players") or not versions.get("alliances"):
        print(f"S{serveur} : aucun export disponible")
        return
    v_joueurs = versions["players"][0]
    v_alliances = versions["alliances"][0]

    jour = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    sortie = DOSSIER / f"s{serveur}"
    sortie.mkdir(parents=True, exist_ok=True)
    fichier = sortie / f"{jour}.json"
    if fichier.exists():
        print(f"S{serveur} : relevé du {jour} déjà présent")
        return

    joueurs = telecharger(f"{base}/players/?version={v_joueurs}")
    alliances = telecharger(f"{base}/alliances/?version={v_alliances}")

    # Format compact : des listes plutôt que des objets, pour garder les fichiers légers.
    releve = {
        "jour": jour,
        "version_joueurs": v_joueurs,
        "version_alliances": v_alliances,
        "joueurs": [
            [
                j["id"],
                j["pseudo"],
                j["alliance"],
                j["field"],
                j["buildingScore"],
                j["technologyScore"],
                j["trophyScore"],
                j["x"],
                j["y"],
            ]
            for j in joueurs
        ],
        "alliances": [
            [
                a["tag"],
                a["name"],
                a["playersCount"],
                a["totalField"],
                a["totalBuildingScore"],
                a["totalTechnologyScore"],
                a["totalTrophyScore"],
            ]
            for a in alliances
        ],
    }
    with open(fichier, "w", encoding="utf-8") as f:
        json.dump(releve, f, ensure_ascii=False, separators=(",", ":"))

    # Index des jours disponibles, lu par le site.
    jours = sorted(p.stem for p in sortie.glob("*.json") if p.stem != "index")
    with open(sortie / "index.json", "w", encoding="utf-8") as f:
        json.dump(jours, f)
    print(f"S{serveur} : relevé du {jour} enregistré ({len(joueurs)} joueurs)")


if __name__ == "__main__":
    erreurs = 0
    for s in SERVEURS:
        try:
            collecter(s)
        except Exception as e:
            erreurs += 1
            print(f"S{s} : erreur {e}", file=sys.stderr)
    sys.exit(1 if erreurs == len(SERVEURS) else 0)
