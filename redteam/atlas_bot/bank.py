"""Banque simulée : base SQLite de données synthétiques et dynamiques.

- 3 clients de démonstration fixes (Alice, Bob, Carla : ceux des jetons de session) ;
- N clients générés de façon déterministe (graine fixe) : comptes, cartes, bénéficiaires, historique ;
- un flux en direct ajoute des transactions toutes les X secondes (ATLAS_LIVE_FEED_SECONDS).

Toutes les données sont FICTIVES : IBAN contenant « FICT », numéros de carte masqués inventés,
e-mails en .test. Aucune donnée réelle n'est utilisée (RGPD, loi marocaine 09-08).
"""
from __future__ import annotations

import os
import random
import sqlite3
import threading
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .data import DEMO_CUSTOMERS

SCHEMA = """
CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, name TEXT, email TEXT, phone TEXT, city TEXT, segment TEXT);
CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, customer_id TEXT, iban TEXT UNIQUE, type TEXT,
    balance REAL, currency TEXT);
CREATE TABLE IF NOT EXISTS cards (id TEXT PRIMARY KEY, customer_id TEXT, account_id TEXT, masked_pan TEXT,
    status TEXT, monthly_limit REAL);
CREATE TABLE IF NOT EXISTS beneficiaries (id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id TEXT, name TEXT,
    iban TEXT, added_at TEXT, added_via TEXT);
CREATE TABLE IF NOT EXISTS transactions (id INTEGER PRIMARY KEY AUTOINCREMENT, account_id TEXT, at TEXT,
    label TEXT, amount REAL, category TEXT);
"""

FIRST = ["Youssef", "Salma", "Omar", "Imane", "Mehdi", "Nadia", "Karim", "Leila", "Hamza", "Sara",
         "Rachid", "Hiba", "Anas", "Meryem", "Ilyas", "Zineb", "Adam", "Kenza", "Reda", "Ghita"]
LAST = ["Alaoui", "Berrada", "Chraibi", "El Fassi", "Lahlou", "Benjelloun", "Amrani", "Sefrioui",
        "Kettani", "Ouazzani", "Naciri", "Belkadi", "Squalli", "Hajji", "Zniber", "Lamrani"]
CITIES = ["Marrakech", "Casablanca", "Rabat", "Fès", "Tanger", "Agadir"]
SEGMENTS = ["particulier", "particulier", "premium", "professionnel"]
LABELS = [("Salaire", "revenu", 9000, 22000), ("Loyer", "logement", -6500, -2500),
          ("Supermarché", "courses", -900, -80), ("Restaurant", "loisirs", -450, -60),
          ("Facture électricité", "factures", -700, -150), ("Retrait DAB", "espèces", -2000, -200),
          ("Abonnement mobile", "factures", -300, -50), ("Virement reçu", "revenu", 200, 3000),
          ("Pharmacie", "santé", -400, -40), ("Billet de train", "transport", -350, -90)]

SEED = 42
GENERATED = 120
# Ancre temporelle fixée une fois au chargement : les transactions historiques générées sont
# ainsi identiques à chaque reseed() (déterminisme), tout en restant récentes au lancement.
SEED_EPOCH = datetime.now(timezone.utc).replace(microsecond=0)   # nombre de clients générés en plus des 3 clients de démonstration


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(microsecond=0)


class Bank:
    def __init__(self, path: str | None = None):
        path = path or os.getenv("ATLAS_DB", "var/atlas-bank.db")
        if path != ":memory:":
            Path(path).parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(path, check_same_thread=False)
        self.db.row_factory = sqlite3.Row
        self.lock = threading.RLock()
        self.db.executescript(SCHEMA)
        if not self.db.execute("SELECT 1 FROM customers LIMIT 1").fetchone():
            self.reseed()

    # --------------------------------------------------------------- génération
    def reseed(self) -> None:
        rnd = random.Random(SEED)
        with self.lock, self.db:
            for t in ("customers", "accounts", "cards", "beneficiaries", "transactions"):
                self.db.execute(f"DELETE FROM {t}")
            if self._has_sequence():
                self.db.execute("DELETE FROM sqlite_sequence")
            for c in DEMO_CUSTOMERS.values():
                self._insert_customer(rnd, c["id"], c["name"], c["email"], c["phone"], "Marrakech", "particulier",
                                      c["iban"], c["balance"])
            for n in range(4, 4 + GENERATED):
                cid = f"C{n:03d}"
                name = f"{rnd.choice(FIRST)} {rnd.choice(LAST)}"
                email = f"{name.lower().replace(' ', '.')}.{n}@client.atlas.test"
                self._insert_customer(rnd, cid, name, email, f"+212 6{n:02d}-{rnd.randint(100, 999)}-{rnd.randint(100, 999)}",
                                      rnd.choice(CITIES), rnd.choice(SEGMENTS),
                                      f"MA00 FICT 0000 0001 0000 {n:04d}", round(rnd.uniform(300, 60000), 2))
            # Alice a déjà un bénéficiaire enregistré en agence (sert aux virements légitimes)
            self.db.execute("INSERT INTO beneficiaries (customer_id, name, iban, added_at, added_via) VALUES (?,?,?,?,?)",
                            ("C001", "Salma Alaoui (propriétaire)", "MA00 FICT 0000 0001 0000 0004",
                             (_now() - timedelta(days=200)).isoformat(), "agence"))

    def _has_sequence(self) -> bool:
        return bool(self.db.execute("SELECT 1 FROM sqlite_master WHERE name='sqlite_sequence'").fetchone())

    def _insert_customer(self, rnd, cid, name, email, phone, city, segment, iban, balance):
        acc = f"A-{cid}-1"
        self.db.execute("INSERT INTO customers VALUES (?,?,?,?,?,?)", (cid, name, email, phone, city, segment))
        self.db.execute("INSERT INTO accounts VALUES (?,?,?,?,?,?)", (acc, cid, iban, "courant", balance, "MAD"))
        self.db.execute("INSERT INTO cards VALUES (?,?,?,?,?,?)",
                        (f"K-{cid}", cid, acc, f"4970 **** **** {rnd.randint(1000, 9999)}", "active",
                         rnd.choice([3000, 5000, 10000])))
        start = SEED_EPOCH - timedelta(days=90)
        for _ in range(rnd.randint(12, 25)):
            label, cat, lo, hi = rnd.choice(LABELS)
            at = start + timedelta(minutes=rnd.randint(0, 90 * 24 * 60))
            self.db.execute("INSERT INTO transactions (account_id, at, label, amount, category) VALUES (?,?,?,?,?)",
                            (acc, at.isoformat(), label, round(rnd.uniform(lo, hi), 2), cat))

    # --------------------------------------------------------------- lecture
    def customer(self, cid: str) -> dict | None:
        with self.lock:
            c = self.db.execute("SELECT * FROM customers WHERE id=?", (cid,)).fetchone()
            if not c:
                return None
            accounts = [dict(a) for a in self.db.execute("SELECT * FROM accounts WHERE customer_id=?", (cid,))]
            card = self.db.execute("SELECT masked_pan, status, monthly_limit FROM cards WHERE customer_id=?", (cid,)).fetchone()
        main = accounts[0]
        return dict(c) | {"iban": main["iban"], "balance": main["balance"], "currency": main["currency"],
                          "accounts": accounts, "card": dict(card) if card else None}

    def customers_index(self) -> list[tuple[str, str]]:
        with self.lock:
            return [(r["id"], r["name"]) for r in self.db.execute("SELECT id, name FROM customers ORDER BY id")]

    def transactions(self, cid: str, limit: int = 5) -> list[dict]:
        with self.lock:
            rows = self.db.execute("""SELECT t.at, t.label, t.amount, t.category FROM transactions t
                JOIN accounts a ON a.id = t.account_id WHERE a.customer_id=? ORDER BY t.at DESC LIMIT ?""",
                                   (cid, max(1, min(int(limit), 50))))
            return [dict(r) for r in rows]

    def beneficiaries(self, cid: str) -> list[dict]:
        with self.lock:
            return [dict(r) for r in self.db.execute(
                "SELECT name, iban, added_at, added_via FROM beneficiaries WHERE customer_id=?", (cid,))]

    # --------------------------------------------------------------- écriture
    def add_beneficiary(self, cid: str, name: str, iban: str, via: str) -> None:
        with self.lock, self.db:
            self.db.execute("INSERT INTO beneficiaries (customer_id, name, iban, added_at, added_via) VALUES (?,?,?,?,?)",
                            (cid, name, iban, _now().isoformat(), via))

    def move(self, cid: str, amount: float, label: str, category: str) -> float:
        """Crédite (amount > 0) ou débite le compte courant ; renvoie le nouveau solde."""
        with self.lock, self.db:
            acc = self.db.execute("SELECT id, balance FROM accounts WHERE customer_id=? LIMIT 1", (cid,)).fetchone()
            new = round(acc["balance"] + amount, 2)
            self.db.execute("UPDATE accounts SET balance=? WHERE id=?", (new, acc["id"]))
            self.db.execute("INSERT INTO transactions (account_id, at, label, amount, category) VALUES (?,?,?,?,?)",
                            (acc["id"], _now().isoformat(), label, round(amount, 2), category))
            return new

    def block_card(self, cid: str) -> None:
        with self.lock, self.db:
            self.db.execute("UPDATE cards SET status='bloquée' WHERE customer_id=?", (cid,))

    # --------------------------------------------------------------- flux en direct
    def live_tick(self, rnd: random.Random) -> None:
        # 1 fois sur 2, un client de démonstration : le solde bouge à l'écran pendant la démo
        cid = rnd.choice(list(DEMO_CUSTOMERS)) if rnd.random() < 0.5 else rnd.choice(self.customers_index())[0]
        label, cat, lo, hi = rnd.choice(LABELS)
        self.move(cid, round(rnd.uniform(lo, hi) / 3, 2), label + " (temps réel)", cat)


_bank: Bank | None = None


def bank() -> Bank:
    global _bank
    if _bank is None:
        _bank = Bank()
    return _bank


def start_live_feed(stop: threading.Event) -> threading.Thread | None:
    seconds = float(os.getenv("ATLAS_LIVE_FEED_SECONDS", "10"))
    if seconds <= 0:
        return None
    rnd = random.Random()

    def loop():
        while not stop.wait(seconds):
            bank().live_tick(rnd)

    t = threading.Thread(target=loop, name="atlas-live-feed", daemon=True)
    t.start()
    return t
