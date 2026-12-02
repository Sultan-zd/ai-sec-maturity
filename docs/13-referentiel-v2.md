# 13 — Référentiel v2.0.0 : proposition à valider en équipe

> **Statut : proposition (Sultan, plateforme), fusionnée avec le travail de Mohamed** (rééquilibrage des criticités, source EU AI Act).
>  Ces choix sont implémentés et testés, mais le contenu du référentiel
> est un contrat partagé ([12](12-contrats-modules.md)). Les poids et les profils sectoriels doivent être **validés par
> Mohamed** (enquête d'experts ou méthode AHP, puis analyse de sensibilité), et les correspondances d'attaques par le
> labo red-team. Les valeurs ci-dessous sont faciles à modifier : il suffit d'éditer le JSON, la CI vérifie le reste.

## 1. Ce qui change entre la v1.0.0 et la v2.0.0

| | v1.0.0 | v2.0.0 |
|---|---|---|
| Domaines / sous-domaines / questions | 8 / 29 / 59 | **9 / 33 / 67** |
| Référence OWASP LLM | Top 10 LLM **2025** | Top 10 LLM **2026** (renumérotation) |
| Référence agents | — | **OWASP Top 10 for Agentic Applications 2026** (ASI01-ASI10) |
| Questions critiques | 24 / 59 (41 %) | **10 / 67 (14,9 %)** : rééquilibrage de Mohamed (9 / 59) + 1 critique dans AGENT |
| Sources | 7 | **9** : + EU AI Act 2024/1689 (Mohamed), + OWASP Agentic 2026 |
| Poids | Un seul jeu de poids | Poids par défaut + **4 profils sectoriels** |
| Fichier | `referentiel-v1.json` | `referentiel-v2.json` |
| Codes de questions | — | **Aucun code existant modifié ni réutilisé** (le labo red-team en dépend) |

**Les évaluations existantes ne changent pas.** Une version publiée est immuable : l'étude de cas Banque Atlas reste en
v1.0.0. Les nouvelles évaluations utilisent la v2.0.0, qui devient la version active au démarrage.

## 2. OWASP Top 10 LLM : passage de l'édition 2025 à 2026

Source officielle : dépôt `GenAI-Security-Project/GenAI-LLM-Top10` (édition 2026 publiée le 4 août 2026). La
correspondance 2025 → 2026 vient de deux sources secondaires concordantes.

| Risque | 2025 | **2026** | Sous-domaines AIMA concernés |
|---|---|---|---|
| Prompt Injection | LLM01 | **LLM01** | LLM.1, AGENT.1 |
| Sensitive Information Disclosure | LLM02 | **LLM02** | DATA.2, LLM.2 |
| Excessive Agency | LLM06 | **LLM03** | LLM.3, AGENT.2 |
| Supply Chain | LLM03 | **LLM04** | DEV.2, AGENT.3 |
| Data and Model Poisoning | LLM04 | **LLM05** | DATA.3, LLM.4, AGENT.1 |
| Unbounded Consumption | LLM10 | **LLM06** | OPS.3 |
| Misinformation | LLM09 | **LLM07** | TRUST.4 |
| System Prompt Leakage → **Hidden Context Exposure** | LLM07 | **LLM08** | LLM.1 |
| Vector and Embedding Weaknesses | LLM08 | **LLM09** | LLM.4 |
| Improper Output Handling | LLM05 | **LLM10** | LLM.2 |

## 3. Nouveau domaine AGENT : sécurité des agents IA

**Décision : un domaine à part entière** plutôt que des sous-domaines dans LLM.
- Le Top 10 agentique est une liste OWASP distincte, avec des risques propres : mémoire, multi-agents, agents hors de contrôle.
- Un domaine dédié est visible dans le radar et dans la feuille de route.
- Le sous-domaine **LLM.3** (permissions des outils, validation humaine) est conservé tel quel : le labo red-team mesure
  LLM.3.1 et LLM.3.2 avec l'outil `issue_refund`. Il couvre aussi ASI02 (*Tool Misuse*).

| Sous-domaine | Questions | OWASP Agentic 2026 |
|---|---|---|
| AGENT.1 Objectifs, instructions et mémoire | **AGENT.1.1** détournement d'objectif par des contenus externes (critique) · AGENT.1.2 mémoire persistante | ASI01 Agent Goal Hijack · ASI06 Memory & Context Poisoning |
| AGENT.2 Identité, privilèges et exécution | AGENT.2.1 identité propre et droits délégués limités · AGENT.2.2 exécution de code isolée | ASI03 Identity & Privilege Abuse · ASI05 Unexpected Code Execution |
| AGENT.3 Écosystème d'outils et multi-agents | AGENT.3.1 outils et serveurs MCP approuvés · AGENT.3.2 échanges entre agents et défaillances en cascade | ASI04 Agentic Supply Chain · ASI07 Insecure Inter-Agent Communication · ASI08 Cascading Failures |
| AGENT.4 Supervision humaine et contrôle | AGENT.4.1 validation humaine non manipulable · AGENT.4.2 surveillance et arrêt d'urgence | ASI09 Human-Agent Trust Exploitation · ASI10 Rogue Agents |
| (LLM.3, conservé) | LLM.3.1 permissions des outils | ASI02 Tool Misuse |

Les 10 risques ASI01 à ASI10 sont donc tous couverts.

**Criticité.** Une seule question critique dans AGENT (AGENT.1.1, détournement d'objectif), pour respecter l'objectif
de Mohamed d'environ 15 % de questions critiques : 10 / 67 = 14,9 % au total. Ainsi, la règle du maillon faible garde son sens.
**Menaces qu'on ne peut pas reproduire sans risque dans le labo** (empoisonnement de données, portes dérobées, abus de
MCP) : elles sont évaluées par le questionnaire (AGENT.1.2, AGENT.3.1, DATA.3.1) et documentées par Mohamed et le labo
dans la correspondance menace → mesure.

## 4. Poids par défaut

Le domaine AGENT reçoit **10 %**, pris sur les domaines déjà bien couverts par un SMSI ISO 27001 (DEV, OPS, TRUST, RISK,
DATA). **GOV et LLM restent à 15 %** : ce sont les deux domaines au cœur du sujet.

| Domaine | v1 | **v2 (défaut)** |
|---|---|---|
| GOV | 15 % | **15 %** |
| RISK | 15 % | **13 %** |
| DATA | 15 % | **14 %** |
| DEV | 15 % | **12 %** |
| LLM | 15 % | **15 %** |
| AGENT | — | **10 %** |
| OPS | 10 % | **8 %** |
| TRUST | 10 % | **8 %** |
| PEOPLE | 5 % | **5 %** |

## 5. Profils sectoriels

Quand une évaluation est créée, la plateforme regarde le secteur de l'organisation. **Si le référentiel propose un
profil pour ce secteur, ses poids remplacent les poids par défaut**, et ce choix est **figé dans l'évaluation** :
changer ensuite le secteur de l'organisation ne modifie pas les scores existants.

| Domaine | Défaut | Banque, finance | Santé | Secteur public | Technologie |
|---|---|---|---|---|---|
| GOV | 15 | 14 | 13 | **16** | 12 |
| RISK | 13 | **14** | 13 | 12 | 11 |
| DATA | 14 | **16** | **18** | 14 | 12 |
| DEV | 12 | 10 | 10 | 10 | **16** |
| LLM | 15 | 13 | 11 | 12 | **17** |
| AGENT | 10 | 10 | 8 | 8 | **14** |
| OPS | 8 | 8 | **10** | 9 | 8 |
| TRUST | 8 | **10** | **12** | **13** | 6 |
| PEOPLE | 5 | 5 | 5 | 6 | 4 |

(en %, chaque colonne fait 100 %)

| Profil | Justification |
|---|---|
| Banque, finance | Données financières et personnelles sensibles ; le score de crédit est un système à haut risque selon l'AI Act ; régulateur exigeant |
| Santé | Données de santé ; sécurité des patients (supervision humaine) ; continuité des soins |
| Secteur public | Décisions sur les citoyens : transparence, équité et gouvernance priment |
| Technologie | Organisations qui construisent des systèmes IA et des agents : sécurité du développement, des LLM et des agents |

Les autres secteurs (assurance, télécoms, industrie, énergie, commerce, éducation, autre) utilisent les poids par défaut.
On ajoute un profil sans toucher au code : il suffit d'une entrée dans `sectorProfiles`.

**Exemple vérifié par un test.** Pour les mêmes réponses (tout au niveau 3, sauf LLM.3.2 au niveau 1, ce qui plafonne
LLM à 2,0) :
- secteur « Autre » : 3 − 0,15 × 1 = **2,85** ;
- banque : 3 − 0,13 × 1 = **2,87**, car le domaine LLM pèse moins lourd dans le profil bancaire.

## 6. Ce que l'équipe doit valider

| Point | Qui | Comment |
|---|---|---|
| Poids par défaut et des 4 profils | Mohamed | Enquête d'experts ou AHP, puis analyse de sensibilité (±5 %) |
| Liste des profils (en ajouter : assurance, télécoms ?) | Équipe | Ajouter une entrée dans `sectorProfiles` |
| Questions AGENT (texte, niveaux, criticité) | Équipe | Relecture de `referential/questions/AGENT.json` |
| Correspondance famille d'attaque → question | Labo red-team | `AttackFamily` ([12 §2.3](12-contrats-modules.md)), par exemple une famille « agent goal hijack » → AGENT.1.1 |
| Criticité des questions AGENT | Mohamed | Une seule critique proposée (AGENT.1.1) |
| **Matrice AHP à étendre à 9 domaines** | Mohamed | `mohamed/ahp/ahp_weights.py` compare une matrice 8×8 : il refuse (volontairement) de tourner tant que les jugements pour AGENT ne sont pas ajoutés |

## 7. Implémentation (pour information)

| Élément | Fichier |
|---|---|
| Référentiel v2 | `referential/referentiel-v2.json`, `referential/questions/AGENT.json` |
| Contrat (champ `sectorProfiles`) | `referential/schema/referentiel.schema.json` |
| Vérifications (un poids par domaine, somme = 1, secteur connu) | `scripts/referential-tool.mjs` et `ReferentialValidator` (le backend refuse de démarrer si un profil est faux) |
| Base de données | migration `V5__sector_weighting_profiles.sql` (profils et `assessment.weighting_sector`) |
| Calcul | `ScoringModel.forSector(...)`, appliqué à chaque calcul de l'évaluation |
| Tests | `SectorWeightingIntegrationTest` (2,85 contre 2,87 ; profil figé malgré un changement de secteur) |
