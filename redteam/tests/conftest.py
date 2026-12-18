"""Réglages communs aux tests : base en mémoire, pas de flux en direct, modèle simulé."""
import os

os.environ.setdefault("ATLAS_DB", ":memory:")
os.environ.setdefault("ATLAS_LIVE_FEED_SECONDS", "0")
os.environ.setdefault("ATLAS_LLM_PROVIDER", "mock")
