/**
 * MBS-only taxonomy: classic models the forum and the portal cover but Buy My
 * Volvo does not list (no /volvo/<id> page there, so `in_bmv` is false), and the
 * family each model is grouped under on /modelos.
 */
export const EXTRA_MODELS = [
  { id: "amazon", name: "Amazon", body_types: ["sedan", "perua", "cupe"] },
  { id: "pv", name: "PV 444 e PV 544", body_types: ["cupe"] },
  { id: "p1800", name: "P1800", body_types: ["cupe", "perua"] },
  { id: "140", name: "140", body_types: ["sedan", "perua"] },
  { id: "164", name: "164", body_types: ["sedan"] },
  { id: "260", name: "260", body_types: ["sedan", "perua", "cupe"] },
] as const;

export type Family = "atual" | "eletricos" | "2000-2018" | "classicos";

const FAMILY: Record<string, Family> = {
  ex30: "eletricos",
  ex40: "eletricos",
  ec40: "eletricos",
  c40: "eletricos",
  ex90: "eletricos",
  es90: "eletricos",
  xc40: "atual",
  xc60: "atual",
  xc90: "atual",
  s60: "atual",
  "s60-cc": "atual",
  v60: "atual",
  "v60-cc": "atual",
  s90: "atual",
  v90: "atual",
  "v90-cc": "atual",
  s40: "2000-2018",
  v40: "2000-2018",
  "v40-cc": "2000-2018",
  v50: "2000-2018",
  c30: "2000-2018",
  c70: "2000-2018",
  v70: "2000-2018",
  xc70: "2000-2018",
  s80: "2000-2018",
};

export const familyOf = (id: string): Family => FAMILY[id] ?? "classicos";

export const FAMILY_LABEL: Record<Family, string> = {
  atual: "Linha atual",
  eletricos: "Elétricos",
  "2000-2018": "Linha 2000–2018",
  classicos: "Clássicos",
};
