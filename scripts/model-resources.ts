// Which contract resources each typed model stands for. It imports nothing, so the overlay generator can read it without loading the schema registry it generates for.

/**
 * Each typed resource: its model interface, the registry entry the client parses it with, and every contract resource whose rows it types.
 * A model that types rows from more than one route lists each route's resource; their shape trees can differ slightly. A route the contract publishes no shape tree for (an unshaped sub-route, eBuy rows) lists none, and is checked against the registry only.
 * `observed` names the routes contracts/observed_types.json records an unshaped model's rows under.
 */
export const MODEL_RESOURCES: ReadonlyArray<{ model: string; registry: string; resources: readonly string[]; observed?: readonly string[] }> = [
  { model: "Agency", registry: "Agency", resources: ["agencies"] },
  {
    model: "AssistanceAward",
    registry: "AssistanceAward",
    resources: ["assistance/grants", "assistance/loans", "assistance/direct_payments", "assistance/other"],
  },
  { model: "AssistanceListing", registry: "AssistanceListing", resources: ["assistance_listings"] },
  { model: "AwardAnnouncement", registry: "AwardAnnouncement", resources: ["news/award_announcements"] },
  { model: "BudgetAccount", registry: "BudgetAccount", resources: ["budget/accounts"] },
  { model: "BusinessType", registry: "BusinessType", resources: ["business_types"] },
  { model: "ContractAppealRecord", registry: "ContractAppeal", resources: ["contract_appeals"] },
  {
    model: "Contract",
    registry: "Contract",
    resources: ["contracts", "idvs_awards", "vehicles_orders", "entities_contracts", "agencies_contracts_awarding", "agencies_contracts_funding"],
  },
  { model: "Department", registry: "Department", resources: ["departments"] },
  { model: "DibbsAward", registry: "DibbsAward", resources: ["dibbs/awards"] },
  { model: "DibbsRfp", registry: "DibbsRfp", resources: ["dibbs/rfps"] },
  { model: "DibbsRfq", registry: "DibbsRfq", resources: ["dibbs/rfqs"] },
  { model: "EbuyRequestRecord", registry: "EbuyRequest", resources: ["ebuy/requests"] },
  { model: "Entity", registry: "Entity", resources: ["entities"] },
  { model: "Exclusion", registry: "Exclusion", resources: ["exclusions"] },
  { model: "FederalRegisterDocument", registry: "FederalRegisterDocument", resources: ["federal_register"] },
  { model: "Forecast", registry: "Forecast", resources: ["forecasts"] },
  { model: "Grant", registry: "Grant", resources: ["grants"] },
  { model: "GsaElibraryContract", registry: "GsaElibraryContract", resources: ["gsa_elibrary_contracts"] },
  { model: "IDV", registry: "IDV", resources: ["idvs", "idvs_idvs", "entities_idvs"] },
  { model: "ITDashboardInvestment", registry: "ITDashboardInvestment", resources: ["itdashboard"] },
  { model: "Lcat", registry: "Lcat", resources: ["entities_lcats", "idvs_lcats"] },
  { model: "MasSin", registry: "MasSin", resources: ["mas_sins"] },
  { model: "Naics", registry: "Naics", resources: ["naics"] },
  { model: "Notice", registry: "Notice", resources: ["notices"] },
  { model: "OTA", registry: "OTA", resources: ["otas", "entities_otas", "otidvs_awards"] },
  { model: "OTIDV", registry: "OTIDV", resources: ["otidvs", "entities_otidvs"] },
  { model: "Office", registry: "Office", resources: ["offices"] },
  { model: "Opportunity", registry: "Opportunity", resources: ["opportunities"] },
  { model: "Organization", registry: "Organization", resources: ["organizations"] },
  { model: "ProtestRecord", registry: "Protest", resources: ["protests"] },
  { model: "Psc", registry: "PSC", resources: ["psc"] },
  { model: "SbirSolicitation", registry: "SbirSolicitation", resources: ["sbir/solicitations"] },
  { model: "SbirTopic", registry: "SbirTopic", resources: ["sbir/topics"] },
  { model: "SledForecast", registry: "SledForecast", resources: ["sled/forecasts"] },
  { model: "SledOpportunity", registry: "SledOpportunity", resources: ["sled/opportunities"] },
  { model: "Subaward", registry: "Subaward", resources: ["subawards", "contracts_subawards", "entities_subawards"] },
  {
    model: "Subgrant",
    registry: "Subgrant",
    resources: ["assistance/subgrants", "assistance_direct_payments_subgrants", "entities_subgrants"],
  },
  { model: "Vehicle", registry: "Vehicle", resources: ["vehicles"] },
  {
    model: "AssistanceTransaction",
    registry: "AssistanceTransaction",
    resources: [],
    observed: [
      "assistance-grants_transactions",
      "assistance-loans_transactions",
      "assistance-direct_payments_transactions",
      "assistance-other_transactions",
    ],
  },
  {
    model: "AssistanceAwardListing",
    registry: "AssistanceAwardListing",
    resources: [],
    observed: ["assistance-grants_listings", "assistance-loans_listings", "assistance-direct_payments_listings", "assistance-other_listings"],
  },
  { model: "SledOpportunityRevision", registry: "SledOpportunityRevision", resources: [], observed: ["sled-opportunities_revisions"] },
  { model: "EbuyOpportunityRecord", registry: "EbuyOpportunity", resources: [] },
];
