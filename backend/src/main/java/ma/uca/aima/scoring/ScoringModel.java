package ma.uca.aima.scoring;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import ma.uca.aima.referential.model.Effort;

/**
 * Vue « calcul » du référentiel : uniquement ce dont le moteur de scoring a besoin.
 * Objet immuable, indépendant de JPA — il peut donc être mis en cache et testé facilement.
 */
public record ScoringModel(Long referentialId, int defaultTargetLevel, List<LevelSpec> levels,
                           List<CapRule> caps, List<DomainSpec> domains,
                           Map<String, Map<String, BigDecimal>> sectorWeights) {

    /** Modèle sans profil sectoriel (référentiel v1, tests). */
    public ScoringModel(Long referentialId, int defaultTargetLevel, List<LevelSpec> levels,
                        List<CapRule> caps, List<DomainSpec> domains) {
        this(referentialId, defaultTargetLevel, levels, caps, domains, Map.of());
    }

    /** Le référentiel propose-t-il un profil de poids pour ce secteur ? */
    public boolean hasProfile(String sector) {
        return sector != null && sectorWeights.containsKey(sector);
    }

    /**
     * Même modèle avec les poids des domaines du profil sectoriel (ex. une banque : DATA 16 % au lieu de 14 %).
     * Sans profil pour ce secteur (ou {@code sector == null}), le modèle est renvoyé tel quel.
     */
    public ScoringModel forSector(String sector) {
        if (!hasProfile(sector)) {
            return this;
        }
        Map<String, BigDecimal> weights = sectorWeights.get(sector);
        List<DomainSpec> weighted = domains.stream()
                .map(d -> new DomainSpec(d.code(), d.name(), weights.getOrDefault(d.code(), d.weight()), d.subdomains()))
                .toList();
        return new ScoringModel(referentialId, defaultTargetLevel, levels, caps, weighted, sectorWeights);
    }

    public record LevelSpec(int level, String name, BigDecimal minScore) {
    }

    /** Règle du maillon faible : question de criticité X au niveau Y → domaine plafonné à Z. */
    public record CapRule(int criticality, int answerLevel, BigDecimal domainCap) {
    }

    public record DomainSpec(String code, String name, BigDecimal weight, List<SubdomainSpec> subdomains) {
    }

    public record SubdomainSpec(String code, String name, BigDecimal weight, List<QuestionSpec> questions) {
    }

    /**
     * @param recommendations recommandations indexées par niveau : l'élément i permet de passer
     *                        du niveau i+1 au niveau i+2 (4 éléments).
     */
    public record QuestionSpec(String code, String text, int criticality, int weight, Effort effort,
                               List<String> recommendations) {
    }

    public int totalQuestions() {
        return domains.stream()
                .flatMap(d -> d.subdomains().stream())
                .mapToInt(sd -> sd.questions().size())
                .sum();
    }
}
