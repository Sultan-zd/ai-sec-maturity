"""Analyse des politiques client (niveau « documenté » avec preuve citée).

Moteur partagé : construit sur ragcore, à intégrer dans la plateforme par Mohamed (étape 5).
"""
from .analyzer import (ExtractiveJudge, Finding, OllamaJudge, analyze, index_documents, load_questions,
                       quote_is_in, to_markdown, to_platform)

__all__ = ["ExtractiveJudge", "Finding", "OllamaJudge", "analyze", "index_documents", "load_questions",
           "quote_is_in", "to_markdown", "to_platform"]
