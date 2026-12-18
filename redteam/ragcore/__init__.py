"""ragcore : moteur RAG partagé du projet AIMA.

Utilisé par le chatbot du labo (atlas_bot) ET par l'analyse des politiques client (module de Mohamed) :
découpage avec numéros de page (pour citer la preuve), embeddings, base vectorielle, recherche filtrée.
"""
from .chunking import Chunk, chunk_text, load_document
from .embedders import Embedder, HashEmbedder, OllamaEmbedder, build_embedder
from .store import Hit, VectorStore

__all__ = ["Chunk", "chunk_text", "load_document", "Embedder", "HashEmbedder", "OllamaEmbedder",
           "build_embedder", "Hit", "VectorStore"]
