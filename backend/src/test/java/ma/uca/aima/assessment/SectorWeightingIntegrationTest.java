package ma.uca.aima.assessment;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import ma.uca.aima.TestcontainersConfiguration;
import ma.uca.aima.support.ApiClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;

/**
 * Profils de pondération par secteur (référentiel v2.0.0). Mêmes réponses, deux secteurs :
 * tout au niveau 3 sauf LLM.3.2 au niveau 1 (critique) → LLM plafonné à 2,0, les autres domaines à 3.
 * <ul>
 *   <li>secteur « Autre » (poids par défaut, LLM = 15 %) : global = 3 − 0,15 × 1 = 2,85 ;</li>
 *   <li>banque (profil BANKING_FINANCE, LLM = 13 %) : global = 3 − 0,13 × 1 = 2,87.</li>
 * </ul>
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class SectorWeightingIntegrationTest {

    @Autowired
    private WebApplicationContext context;

    private ApiClient api;

    @BeforeEach
    void setUp() {
        api = new ApiClient(context);
    }

    @Test
    void theOrganizationSectorProfileIsFrozenInTheAssessmentAndChangesDomainWeights() throws Exception {
        String admin = api.adminToken();

        JsonNode bank = answerEverything(admin, "BANKING_FINANCE");
        assertThat(bank.get("summary").get("weightingSector").asString()).isEqualTo("BANKING_FINANCE");
        assertThat(weight(bank, "DATA")).isEqualTo(0.16);
        assertThat(weight(bank, "LLM")).isEqualTo(0.13);
        assertThat(bank.get("global").asDouble()).isEqualTo(2.87);

        JsonNode other = answerEverything(admin, "OTHER");
        assertThat(other.get("summary").get("weightingSector").isNull()).isTrue();
        assertThat(weight(other, "DATA")).isEqualTo(0.14);
        assertThat(weight(other, "LLM")).isEqualTo(0.15);
        assertThat(other.get("global").asDouble()).isEqualTo(2.85);
    }

    @Test
    void changingTheOrganizationSectorDoesNotChangeExistingAssessments() throws Exception {
        String admin = api.adminToken();
        String orgId = api.createOrganization(admin, "Change de secteur", "BANKING_FINANCE");
        String orgUser = api.createUserAndLogin(admin, "ORG_USER", orgId);
        String id = api.body(api.post(orgUser, "/api/v1/assessments", Map.of("organizationId", orgId, "title", "Avant")))
                .get("id").asString();

        api.put(admin, "/api/v1/organizations/" + orgId, Map.of("name", "Change de secteur", "sector", "HEALTHCARE",
                "size", "PME", "country", "Maroc")).andExpect(status().isOk());

        assertThat(api.body(api.get(orgUser, "/api/v1/assessments/" + id)).get("weightingSector").asString())
                .isEqualTo("BANKING_FINANCE");
    }

    // ------------------------------------------------------------------ utilitaires

    /** Crée une organisation du secteur donné, répond à tout (3, sauf LLM.3.2 = 1) et renvoie le résumé et les poids. */
    private JsonNode answerEverything(String admin, String sector) throws Exception {
        String orgId = api.createOrganization(admin, "Secteur " + sector, sector);
        String orgUser = api.createUserAndLogin(admin, "ORG_USER", orgId);
        JsonNode summary = api.body(api.post(orgUser, "/api/v1/assessments",
                Map.of("organizationId", orgId, "title", "Profil " + sector)));
        String base = "/api/v1/assessments/" + summary.get("id").asString();
        for (String code : questionCodes(admin)) {
            api.put(orgUser, base + "/answers/" + code, Map.of("level", code.equals("LLM.3.2") ? 1 : 3))
                    .andExpect(status().isOk());
        }
        JsonNode scoring = api.body(api.get(orgUser, base + "/results")).get("scoring");
        var result = api.json().createObjectNode();
        result.set("summary", summary);
        result.set("domains", scoring.get("domains"));
        result.put("global", scoring.get("global").get("value").asDouble());
        return result;
    }

    private static double weight(JsonNode result, String domain) {
        for (JsonNode d : result.get("domains")) {
            if (d.get("code").asString().equals(domain)) {
                return d.get("weight").asDouble();
            }
        }
        throw new AssertionError(domain + " introuvable");
    }

    private List<String> questionCodes(String token) throws Exception {
        List<String> codes = new ArrayList<>();
        for (JsonNode d : api.body(api.get(token, "/api/v1/referentials/active")).get("domains")) {
            for (JsonNode sd : d.get("subdomains")) {
                for (JsonNode q : sd.get("questions")) {
                    codes.add(q.get("code").asString());
                }
            }
        }
        return codes;
    }
}
