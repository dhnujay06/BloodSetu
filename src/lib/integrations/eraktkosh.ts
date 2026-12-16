/**
 * Authorized External Registry Integration Adapter (e.g. e-RaktKosh / NBTC)
 *
 * COMPLIANCE NOTICE:
 * - BloodSetu NEVER scrapes restricted government portals.
 * - Integration runs ONLY when official API access, authorization, and
 *   ERAKTKOSH_API_ENABLED=true + ERAKTKOSH_API_BASE_URL + ERAKTKOSH_API_KEY are configured.
 */

export interface ExternalBloodCentreRecord {
  externalFacilityId: string;
  centreName: string;
  state: string;
  district: string;
  lastSyncedAt: string;
  sourceName: "e-RaktKosh (Authorized API)";
}

export interface ExternalSyncStatus {
  enabled: boolean;
  configured: boolean;
  source: string;
  message: string;
  records: ExternalBloodCentreRecord[];
}

export async function fetchAuthorizedExternalRegistryPreview(params: {
  state?: string;
  district?: string;
}): Promise<ExternalSyncStatus> {
  const enabled = process.env.ERAKTKOSH_API_ENABLED === "true";
  const baseUrl = process.env.ERAKTKOSH_API_BASE_URL;
  const apiKey = process.env.ERAKTKOSH_API_KEY;

  if (!enabled || !baseUrl || !apiKey) {
    return {
      enabled: false,
      configured: false,
      source: "e-RaktKosh / Authorized State Blood Transfusion Registry",
      message:
        "External government registry sync is disabled until official API credentials (ERAKTKOSH_API_ENABLED, ERAKTKOSH_API_BASE_URL, ERAKTKOSH_API_KEY) and data-sharing permissions are configured.",
      records: [],
    };
  }

  try {
    const query = new URLSearchParams();
    if (params.state) query.set("state", params.state);
    if (params.district) query.set("district", params.district);

    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/centres?${query.toString()}`, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return {
        enabled: true,
        configured: true,
        source: "e-RaktKosh (Authorized API)",
        message: `Authorized API returned HTTP ${response.status}.`,
        records: [],
      };
    }

    const json = (await response.json()) as { data?: ExternalBloodCentreRecord[] };
    return {
      enabled: true,
      configured: true,
      source: "e-RaktKosh (Authorized API)",
      message: "Synchronized via official authorized API.",
      records: Array.isArray(json.data) ? json.data : [],
    };
  } catch (error) {
    return {
      enabled: true,
      configured: true,
      source: "e-RaktKosh (Authorized API)",
      message: `Connection failed: ${error instanceof Error ? error.message : "Unknown error"}`,
      records: [],
    };
  }
}
