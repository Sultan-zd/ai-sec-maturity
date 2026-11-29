-- =====================================================================
-- V5 — Profils de pondération par secteur (référentiel v2.0.0)
-- Un profil redonne un poids à chaque domaine pour un secteur (ex. une banque
-- pèse davantage les données). Le profil retenu est figé dans l'évaluation à sa
-- création : changer le secteur de l'organisation plus tard ne modifie pas
-- les scores des évaluations existantes (comparabilité dans le temps).
-- =====================================================================

CREATE TABLE ref_sector_profile (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    referential_id  BIGINT        NOT NULL REFERENCES ref_referential (id) ON DELETE CASCADE,
    sector          VARCHAR(30)   NOT NULL,
    rationale       VARCHAR(1000) NOT NULL,
    CONSTRAINT uk_sector_profile UNIQUE (referential_id, sector)
);

CREATE TABLE ref_sector_profile_weight (
    profile_id      BIGINT        NOT NULL REFERENCES ref_sector_profile (id) ON DELETE CASCADE,
    domain_code     VARCHAR(20)   NOT NULL,
    weight          NUMERIC(4, 3) NOT NULL CHECK (weight > 0 AND weight <= 1),
    PRIMARY KEY (profile_id, domain_code)
);

-- Secteur dont le profil de poids s'applique à l'évaluation (NULL = poids par défaut du référentiel).
-- Les évaluations existantes gardent NULL : leurs scores ne changent pas.
ALTER TABLE assessment ADD COLUMN weighting_sector VARCHAR(30);
