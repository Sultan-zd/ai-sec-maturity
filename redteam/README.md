# Analyse des preuves documentaires

Adaptation du module de 4n4s2l2rn, PR #29, commit ad9d5a60. Cette partie fonctionne indépendamment du laboratoire. Le référentiel de main reste la source des 67 questions, dont 8 pour les agents IA.

Depuis redteam avec Python 3.12 dans un environnement virtuel activé, lancer

    python -m pip install -r requirements.txt
    python -m pytest -q
    python -m policy_analyzer --docs policy_analyzer/samples/banque-atlas

Lire analyse.md et analyse.json. Les exemples bancaires sont fictifs. Le mode par défaut fonctionne hors ligne. Une citation vérifiée indique que le passage existe. L’auditeur doit contrôler sa pertinence, le niveau suggéré et les passages en quarantaine. Une absence de preuve ne permet pas de conclure à une absence de contrôle.

La commande policy_analyzer.push simule les décisions par défaut. Seul --apply autorise l’envoi après validation. Tester sur une évaluation de démonstration avant tout usage réel. Garder les rapports confidentiels hors de Git.
