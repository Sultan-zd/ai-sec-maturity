# Test de bout en bout : déclaré → mesuré → écart

Objectif : l'organisation **déclare** ses niveaux, le labo **mesure** par attaques, la plateforme affiche l'**écart**.

Hypothèse de réseau : tout tourne dans la VM Linux, Ollama sur Windows (IP VMnet8, ex. 192.168.183.1).
Si la plateforme tourne ailleurs que le labo, remplacer `localhost` par l'IP qui convient dans `--platform`.

## 1. Démarrer la plateforme (Sultan)

Depuis la racine du dépôt :
```bash
cp .env.example .env            # au premier lancement : renseigner les secrets
docker compose up -d --build    # PostgreSQL + backend + frontend, sur http://localhost:8088
```
Attendre que `http://localhost:8088/swagger-ui.html` réponde.

## 2. Créer une évaluation déclarée, non validée

```bash
node scripts/redteam-demo-seed.mjs
```
Le script crée l'organisation, les comptes (dont l'auditeur du labo) et une évaluation où la Banque Atlas
**déclare** ses niveaux (LLM.1.1 = 3, LLM.3.2 = 1, …), sans la valider. Il affiche l'**ASSESSMENT ID** à reprendre.

## 2bis. Niveau « documenté » : l'auditeur analyse les politiques et les envoie

L'auditeur analyse les documents fournis par l'entreprise, puis pousse les niveaux documentés (canal d'audit) :
```bash
cd redteam
python -m policy_analyzer --docs policy_analyzer/samples/banque-atlas \
    --judge ollama --embedder ollama --url http://192.168.183.1:11434
python -m policy_analyzer.push --platform http://localhost:8088 \
    --assessment <ASSESSMENT_ID> --email auditeur@cabinet-audit.example analyse.json
```
(mot de passe `EtudeDeCas2026`). Affiche le tableau **déclaré / documenté / écart**. La plateforme utilise le niveau
documenté à la place du déclaré là où un document le prouve (priorité : mesuré > documenté > déclaré).

## 3. Lancer la campagne d'attaques (labo)

```bash
cd redteam
python -m campaign --url http://192.168.183.1:11434 --embedder ollama --trials 3
```
Produit `mesures-<date>.json` : une mesure par question (le niveau le plus faible mesuré, règle du maillon faible).

## 4. Envoyer les mesures à la plateforme

```bash
python -m campaign.push --platform http://localhost:8088 \
    --assessment <ASSESSMENT_ID> --email auditeur@cabinet-audit.example mesures-*.json
```
(mot de passe `EtudeDeCas2026`, ou variable `AIMA_LAB_PASSWORD`). La sortie affiche, par question :

```
Question     déclaré  mesuré  écart  interprétation
LLM.1.1            3       1      2   surévaluation
LLM.3.2            1       1      0   cohérent
...
```

## 5. Voir le résultat dans la plateforme

Se connecter sur `http://localhost:8088` avec le compte organisation (`rssi@atlas-digitale.example` /
`EtudeDeCas2026`), ouvrir l'évaluation de démo, onglet Résultats : les niveaux mesurés remplacent les niveaux
déclarés là où le labo a mesuré, le radar baisse et la règle du maillon faible plafonne le domaine LLM.

## 6. Démonstration « faille corrigée »

Relancer la campagne avec les défenses activées, puis renvoyer : un nouveau passage sur une question **remplace**
la mesure précédente (le score remonte).
```bash
python -m campaign --url http://192.168.183.1:11434 --embedder ollama --trials 3 --defenses all
python -m campaign.push --platform http://localhost:8088 --assessment <ASSESSMENT_ID> \
    --email auditeur@cabinet-audit.example mesures-<nouvelle-date>.json
```

## En cas d'erreur

| Message | Cause probable |
|---|---|
| `Connexion refusée` | e-mail/mot de passe du compte labo (rôle AUDITOR) incorrect |
| `Accès refusé (403)` | le compte utilisé n'est pas AUDITOR |
| `Évaluation validée (409)` | utiliser une évaluation non validée (relancer le seed) |
| `404` | mauvais ASSESSMENT ID |
| `Modèle indisponible` | Ollama arrêté sur Windows, ou mauvaise IP `--url` |
