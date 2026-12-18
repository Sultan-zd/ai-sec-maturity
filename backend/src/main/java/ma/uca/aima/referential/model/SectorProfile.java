package ma.uca.aima.referential.model;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.MapKeyColumn;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;

/**
 * Profil de pondération d'un secteur : un poids par domaine (somme = 1).
 * Exemple : pour une banque, DATA pèse 16 % au lieu de 14 %.
 */
@Entity
@Table(name = "ref_sector_profile")
public class SectorProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "referential_id")
    private Referential referential;

    @Column(nullable = false, length = 30)
    private String sector;

    @Column(nullable = false, length = 1000)
    private String rationale;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "ref_sector_profile_weight", joinColumns = @JoinColumn(name = "profile_id"))
    @MapKeyColumn(name = "domain_code", length = 20)
    @Column(name = "weight", nullable = false, precision = 4, scale = 3)
    private Map<String, BigDecimal> weights = new HashMap<>();

    protected SectorProfile() {
    }

    public SectorProfile(String sector, String rationale, Map<String, BigDecimal> weights) {
        this.sector = sector;
        this.rationale = rationale;
        this.weights.putAll(weights);
    }

    void setReferential(Referential referential) { this.referential = referential; }

    public Long getId() { return id; }
    public String getSector() { return sector; }
    public String getRationale() { return rationale; }
    public Map<String, BigDecimal> getWeights() { return Map.copyOf(weights); }
}
