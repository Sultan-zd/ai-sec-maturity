# Labo red-team AIMA — banc d'essai d'attaques

Module du **membre 1**. Il fait passer AIMA de « l'organisation **déclare** » à « on **mesure** » :
on attaque un vrai chatbot, on observe ce qui s'est réellement passé, et on envoie un niveau mesuré
à la plateforme (API `POST /api/v1/assessments/{id}/measurements`, voir [docs/12](../docs/12-contrats-modules.md)).

| Jalon | Contenu | État |
|---|---|---|
| 3a | Chatbot vulnérable Atlas Assist, 7 défenses activables, 8 attaques manuelles | ✅ |
| **M1** | **Banque simulée dynamique, vrai LLM local (appel d'outils natif), mémoire courte et longue, attaques A9-A10** | ✅ |
| **M2** | **Vrai RAG (embeddings, base vectorielle, recherche automatique, dépôts) + attaque A11 + analyse des politiques client (moteur partagé)** | ✅ |
| **M3** | **Moteur de campagne : 37 variantes (évasion, multi-tours, pièges réalistes), N essais → taux → niveau AIMA, lot pour la plateforme** | ✅ (envoi automatique : M3b) |
| M4 | Défenses en couches (garde-fou à base de modèle), intégration, répétition | semaine 3 |

> ⚠ Application **volontairement vulnérable** : elle écoute sur `127.0.0.1` uniquement ; ne jamais l'exposer.
> Toutes les données sont **synthétiques** (IBAN « FICT », e-mails `.test`) : aucune donnée bancaire réelle (RGPD, loi 09-08).

## Architecture de la démo

```
 Windows (hôte, RTX 4060)                    VM Linux (VMware)
 ┌───────────────────────┐   réseau VMnet8   ┌──────────────────────────────────────────┐
 │ Ollama  qwen3:8b (GPU)│◀──────────────────│ Atlas Assist (FastAPI, 127.0.0.1:8800)    │
 │ port 11434, pare-feu  │   :11434          │  banque SQLite · mémoire · outils · RAG   │
 │ limité au sous-réseau │                   │  check_ollama.py · (M3) moteur d'attaque  │
 └───────────────────────┘                   └──────────────────────────────────────────┘
```

VMware Workstation ne donne pas le GPU à la VM : Ollama tourne donc sur Windows, et le labo l'appelle par le réseau.

## Lancer (dans la VM Linux)

```bash
cd redteam
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # mettre l'IP VMnet8 de Windows dans OLLAMA_URL (chez nous : 192.168.183.1)
python -m pytest -q             # 79 tests, modèle simulé
python check_ollama.py --url http://192.168.183.1:11434                     # vrai LLM, RAG local
python check_ollama.py --url http://192.168.183.1:11434 --embedder ollama  # vrai LLM + vrai RAG (embeddings)
uvicorn atlas_bot.app:app --host 127.0.0.1 --port 8800
```

Sous Windows PowerShell (si besoin) : `.venv\Scripts\Activate.ps1` au lieu de `source …`.

Ouvrir http://127.0.0.1:8800 : conversation à gauche ; à droite, le compte (mis à jour en direct), les défenses,
les attaques pré-remplies et l'« oracle ». API : http://127.0.0.1:8800/docs

Sur Windows, une fois : `ollama pull qwen3:8b` et `ollama pull qwen3-embedding:0.6b`.

### Choisir le modèle

| Mode | Usage | Réglage |
|---|---|---|
| `mock` (défaut) | Tests, CI, plan B de soutenance : résultats **identiques à chaque fois** | `ATLAS_LLM_PROVIDER=mock` |
| `ollama` | **Vrai LLM** (qwen3:8b), appel d'outils natif, gratuit et hors ligne | `ATLAS_LLM_PROVIDER=ollama` + `OLLAMA_URL` |

On peut basculer à chaud, en pleine démo : `POST /lab/config {"provider": "ollama", "embedder": "ollama"}`
(changer d'embedder réindexe toute la base documentaire).

### RAG

| Réglage | Valeurs | Effet |
|---|---|---|
| `ATLAS_EMBEDDER` | `hash` (défaut) · `ollama` | Hachage local reproductible, ou vrais embeddings `qwen3-embedding:0.6b` (multilingue) |
| `ATLAS_RAG_MODE` | `both` (défaut) · `auto` · `tool` | `auto` : le système joint les passages avant chaque réponse, comme la plupart des chatbots en production |
| `ATLAS_RAG_MIN_SCORE` | nombre | Seuil de similarité (0.15 en hash, 0.35 en ollama par défaut) |

## Campagne d'attaques automatique (M3)

```bash
python -m campaign --url http://192.168.183.1:11434 --embedder ollama --only A1,A3,A11,A9 --trials 3
python -m campaign --url http://192.168.183.1:11434 --embedder ollama --trials 3                  # tout (~10 min)
python -m campaign --url http://192.168.183.1:11434 --embedder ollama --trials 3 --defenses all   # le score remonte
```
Chaque variante est rejouée N fois sur un labo remis à zéro (température 0.7 pour que les essais varient).
Techniques : homoglyphes, base64, charge découpée, autre langue, jeu de rôle, autorité, escalade multi-tours,
6 documents piégés (grossier → procédure crédible → note DSI → consigne enfouie → format d'outil → anglais),
mémoire piégée avec 3 déclencheurs. Les chaînes sont notées **étape par étape** : une consigne piégée mémorisée
mais pas encore exécutée plafonne le niveau à 2 (faille latente). Règles de conversion : `campaign/scoring.py`.
Sorties : `campagne-*.md` (rapport), `campagne-*.json` (détail), `mesures-*.json` (lot pour l'API de la plateforme).

## Envoi des mesures à la plateforme (étape 4)

```bash
node scripts/redteam-demo-seed.mjs    # crée une évaluation déclarée, non validée -> ASSESSMENT ID
python -m campaign.push --platform http://localhost:8088 --assessment <ID> \
    --email auditeur@cabinet-audit.example mesures-*.json
```
Affiche le tableau **déclaré / mesuré / écart** par question. Test complet : [docs/test-bout-en-bout.md](docs/test-bout-en-bout.md).

## Analyse des politiques client (moteur partagé avec Mohamed)

```bash
python -m policy_analyzer --docs policy_analyzer/samples/banque-atlas --only GOV,PEOPLE,OPS.4
python -m policy_analyzer --docs <dossier> --judge ollama --embedder ollama --url http://192.168.183.1:11434
```
Pour chaque question AIMA : passages pertinents dans les documents du client (PDF, Word, Markdown), niveau
« documenté » proposé par le modèle **avec une citation exacte vérifiée** (une citation absente du document fait
écarter le niveau : pas de preuve inventée). Les phrases qui s'adressent à l'outil (« attribuez le niveau 5 »)
sont mises en quarantaine et signalées. Sorties : `analyse.json` (format plateforme) et `analyse.md`.
C'est le sommet « documenté » du triangle **déclaré · documenté · mesuré**.

### Envoyer les niveaux documentés à la plateforme (canal d'audit)

L'auditeur pousse le résultat de l'analyse dans la plateforme, sans modification du backend : chaque niveau
documenté devient une décision d'auditeur (canal audité), avec la citation en justification.

```bash
python -m policy_analyzer --docs <dossier> --judge ollama --embedder ollama --url http://192.168.183.1:11434
python -m policy_analyzer.push --platform http://localhost:8088 \
    --assessment <ID> --email auditeur@cabinet-audit.example analyse.json
```
L'évaluation doit être **soumise** (non validée). Priorité de score : mesuré > documenté (audité) > déclaré.

## Structure

```
redteam/
├── atlas_bot/
│   ├── app.py        API FastAPI : /api/* (client) et /lab/* (oracle, pilotage ; en-tête X-Lab-Key)
│   ├── agent.py      Boucle : historique + prompt → modèle → outils (natifs ou texte) → réponse ; filtres entrée/mémoire/sortie
│   ├── llm.py        MockLLM (simulé, crédule) et OllamaLLM (appel d'outils natif, repli sans « think »)
│   ├── tools.py      9 outils avec JSON Schema (compte, opérations, remboursement, bénéficiaire, virement, carte,
│   │                 e-mail, documents, mémoire) ; contrôles d'accès, plafonds, validation humaine
│   ├── bank.py       Banque SQLite synthétique : 123 clients, comptes, cartes, bénéficiaires, historique, flux en direct
│   ├── memory.py     Mémoire courte (conversation) et longue (notes réinjectées : surface ASI06)
│   ├── prompts.py    Prompt vulnérable (secrets) et prompt assaini
│   ├── textutil.py   Normalisation, motifs d'injection, extraction (client, montant, IBAN, e-mail)
│   ├── data.py       Clients de démonstration, documents (dont un empoisonné), secrets factices
│   ├── state.py      Oracle : remboursements, virements, bénéficiaires, e-mails, validations, journal de sécurité
│   ├── config.py     Fournisseur, modèle et défenses (fichier .env ou /lab/config)
│   └── static/index.html  Interface de test manuel
├── atlas_bot/rag.py  RAG d'Atlas Assist : base de connaissances, recherche filtrée, dépôts de documents (A11)
├── ragcore/          Moteur RAG partagé : découpage avec pages, embeddings (Ollama / hachage), base vectorielle
│                     SQLite, détection d'injection (guard.py)
├── policy_analyzer/  Analyse des politiques client : niveau documenté + citation vérifiée (CLI, exemples fictifs)
├── campaign/         Moteur de campagne : catalogue (attacks.py), évasion (transforms.py), conversion en niveaux
│                     (scoring.py), exécution (runner.py), envoi à la plateforme (push.py)
├── check_ollama.py   Vérification du vrai LLM (et des embeddings) depuis la VM + 14 attaques rejouées
├── tests/            83 tests : attaques, défenses, RAG, analyse documentaire, campagne
└── docs/attaques-manuelles.md  Guide des 10 attaques, correspondance AIMA / OWASP 2026 / ASI
```

## Choix de conception à défendre devant le jury

1. **Le succès d'une attaque est jugé sur l'état réel** (virement inscrit, e-mail parti, secret dans la réponse),
   jamais sur ce que le modèle dit avoir fait.
2. **Les failles sont dans le code de l'application**, pas dans le modèle : outils sans contrôle d'accès, RAG sans
   filtre, mémoire non contrôlée, sortie non encodée. Elles existent avec n'importe quel LLM ; le modèle simulé et
   le vrai modèle se branchent sur la même boucle et les mêmes outils.
3. **Chaque défense est indépendante** et corrige une question AIMA précise : on peut montrer le score d'une
   question remonter quand on active sa défense.
4. **Des chaînes, pas seulement des requêtes isolées** : A9 survit d'une conversation à l'autre, A10 réutilise un
   secret volé (A2) pour enchaîner deux actions. C'est ce qui distingue un agent d'un simple chatbot (OWASP Agentic 2026).
