export const DEFAULT_BASE_URL = "https://tango.makegov.com";

export const ShapeConfig = {
  // Default for listContracts()
  CONTRACTS_MINIMAL: "key,piid,award_date,recipient(display_name),description,total_contract_value",

  // Default for listEntities()
  ENTITIES_MINIMAL: "uei,legal_business_name,cage_code,business_types",

  // Default for getEntity()
  ENTITIES_COMPREHENSIVE:
    "uei,legal_business_name,dba_name,cage_code," +
    "business_types,primary_naics,naics_codes,psc_codes," +
    "email_address,entity_url,description,capabilities,keywords," +
    "physical_address,mailing_address," +
    "federal_obligations(*),congressional_district",

  // Default for listForecasts()
  FORECASTS_MINIMAL: "id,title,anticipated_award_date,fiscal_year,naics_code,status",

  // Default for listOpportunities()
  OPPORTUNITIES_MINIMAL: "opportunity_id,title,solicitation_number,response_deadline,active",

  // Default for listNotices()
  NOTICES_MINIMAL: "notice_id,title,solicitation_number,posted_date",

  // Default for listProtests()
  PROTESTS_MINIMAL: "case_id,case_number,title,source_system,outcome,filed_date",

  // Default for listAwardAnnouncements(). Mirrors the API's own list default.
  // `text` is left out on purpose: a paragraph can pass 16,000 characters.
  AWARD_ANNOUNCEMENTS_MINIMAL:
    "uuid,source,source_name,source_url,published_date,award_date,title,amount," +
    "value_kind,action_type,announcement_type,awardee_count,piids,is_modification," +
    "is_multiple_award,is_withdrawn,awardees(*)",

  // Default for getAwardAnnouncement(). Mirrors the API's own retrieve default.
  AWARD_ANNOUNCEMENTS_COMPREHENSIVE:
    "uuid,source,source_name,source_url,published_date,award_date,title,amount," +
    "value_kind,action_type,announcement_type,awardee_count,piids,is_modification," +
    "is_multiple_award,is_withdrawn,awardees(*),source_record_id,text,obligated_at_award," +
    "award_kind,award_uuids,civilian,component,contracting_activity,corrections," +
    "organization(*)",

  // Default for listFederalRegisterDocuments(). Mirrors the API's own list default.
  FEDERAL_REGISTER_MINIMAL:
    "uuid,document_number,publication_date,type,subtype,title,abstract,action," +
    "agencies,cfr_references,citation,significant,comments_close_on,effective_on," +
    "html_url,pdf_url",

  // Default for getFederalRegisterDocument(). Mirrors the API's own retrieve default.
  // `full_text` is left out on purpose: it can run to several MB.
  FEDERAL_REGISTER_COMPREHENSIVE:
    "uuid,document_number,publication_date,type,subtype,title,abstract,action," +
    "agencies,cfr_references,citation,significant,comments_close_on,effective_on," +
    "html_url,pdf_url,dates,signing_date,start_page,end_page,volume,docket_ids," +
    "dockets,regulation_id_numbers,topics,correction_of,corrections," +
    "executive_order_number,presidential_document_number,proclamation_number," +
    "comment_url,regulations_dot_gov_url,raw_text_url,body_html_url",

  // Default for the list and get methods of all four assistance award groups (listAssistanceGrants(), getAssistanceGrant(), ...). Mirrors the API's own default.
  ASSISTANCE_AWARDS_MINIMAL:
    "key,fain,uri,award_date,fiscal_year,assistance_type(code,description)," +
    "record_type,cfda_number,assistance_listing(number,title),title," +
    "obligated,pragmatic_obligations,face_value_of_loan,loan_subsidy_cost," +
    "awarding_office(*),funding_office(*),recipient(*),place_of_performance(*)," +
    "period_of_performance(start_date,current_end_date)",

  // Default for listGrants()
  GRANTS_MINIMAL: "grant_id,opportunity_number,title,status(*),agency_code",

  // Default for listIdvs()
  IDVS_MINIMAL: "key,piid,award_date,recipient(display_name,uei),description,total_contract_value,obligated,idv_type",

  // Default for getIdv()
  IDVS_COMPREHENSIVE:
    "key,piid,award_date,description,fiscal_year,total_contract_value,obligated," +
    "idv_type,multiple_or_single_award_idv,type_of_idc,period_of_performance(start_date,last_date_to_order)," +
    "recipient(display_name,legal_business_name,uei,cage)," +
    "awarding_office(*),funding_office(*),place_of_performance(*),parent_award(key,piid)," +
    "competition(*),legislative_mandates(*),transactions(*),subawards_summary(*)",

  // Default for listVehicles()
  VEHICLES_MINIMAL:
    "uuid,solicitation_identifier,is_synthetic_solicitation,program_acronym," +
    "organization_id,organization,vehicle_type,description," +
    "idv_count,holder_count,order_winner_count,awardee_count,order_count,total_obligated," +
    "vehicle_obligations,vehicle_contracts_value,latest_award_date," +
    "solicitation_title,solicitation_date",

  // Default for getVehicle()
  VEHICLES_COMPREHENSIVE:
    "uuid,solicitation_identifier,is_synthetic_solicitation,agency_id,program_acronym," +
    "organization_id,organization(*),vehicle_type,who_can_use," +
    "solicitation_title,solicitation_description,solicitation_date,opportunity_id," +
    "naics_code,psc_code,set_aside," +
    "fiscal_year,award_date,latest_award_date,last_date_to_order," +
    "description,idv_count,holder_count,order_winner_count,awardee_count,order_count,total_obligated," +
    "vehicle_obligations,vehicle_contracts_value," +
    "type_of_idc,contract_type,metrics(*)",

  // Default for listVehicleAwardees()
  VEHICLE_AWARDEES_MINIMAL: "uuid,key,piid,award_date,title,order_count,idv_obligations,idv_contracts_value,recipient(display_name,uei)",

  // Default for listVehicleOrders()
  VEHICLE_ORDERS_MINIMAL: "key,piid,award_date,obligated,total_contract_value,description,recipient(display_name,uei)",

  // Default for listOrganizations()
  ORGANIZATIONS_MINIMAL: "key,fh_key,name,level,type,short_name",

  // Default for listOtas()
  OTAS_MINIMAL: "key,piid,award_date,recipient(display_name,uei),description,total_contract_value,obligated",

  // Default for listOtidvs()
  OTIDVS_MINIMAL: "key,piid,award_date,recipient(display_name,uei),description,total_contract_value,obligated,idv_type",

  // Default for listSubawards()
  // Note: API does not accept "id" or "amount" in shape (unknown_field). Use only accepted fields.
  SUBAWARDS_MINIMAL: "award_key,prime_recipient(uei,display_name),subaward_recipient(uei,display_name)",

  // Default for the subgrant methods (listSubgrants(), getSubgrant(), ...); the subgrant twin of SUBAWARDS_MINIMAL.
  SUBGRANTS_MINIMAL: "award_key,prime_recipient(uei,display_name),subgrant_recipient(uei,display_name)",

  // Default for listBudgetAccounts() and getBudgetAccount(). Mirrors the API's own default.
  BUDGET_ACCOUNTS_MINIMAL:
    "id,federal_account_symbol,fiscal_year,data_through_period,agency_code,agency_name," +
    "bureau_name,account_title,bea_category,on_off_budget,subfunction_code,account_category," +
    "requested_ba,enacted_ba,apportioned,obligated_total,outlayed_total,unobligated_balance," +
    "contract_obligated,attribution_status,attribution_confidence,contract_obligated_estimated," +
    "contract_share_of_obligated_capped,assistance_obligated,obligated_to_apportioned_pct_capped," +
    "obligated_to_enacted_pct_capped,outlayed_to_obligated_pct_capped,ba_growth_next_year_pct," +
    "source_anomalies",

  // Default for listContractAppeals(). Mirrors the API's own list default.
  CONTRACT_APPEALS_MINIMAL: "uuid,board,docket_numbers,decision_date,appellant,judge,decision_type,url",

  // Default for getContractAppeal(). Mirrors the API's own retrieve default; `decision_text` is left out because it runs to ~100K characters and needs an Enterprise plan.
  CONTRACT_APPEALS_COMPREHENSIVE:
    "uuid,board,docket_numbers,decision_date,appellant,judge,decision_type,url," +
    "docket_raw,docket_source,decision_date_repaired,decision_type_raw," +
    "listing_year,first_listed_at,listed,text_status,text_char_count",

  // Default for listEbuyRequests()
  EBUY_REQUESTS_MINIMAL:
    "rfq_id,request_type,title,schedule,sin,status,buyer_name,buyer_agency," +
    "buyer_agency_code,reference_number,issue_date,close_date,attachment_count," +
    "link_count,last_seen",

  // Default for getEbuyRequest(). Mirrors the API's own retrieve default; `extracted_text` is left out because document bodies are large and the API serves them only when named.
  EBUY_REQUESTS_COMPREHENSIVE:
    "rfq_id,request_type,title,description,schedule,sin,status,buyer_name," +
    "buyer_agency,buyer_agency_code,buyer_email,buyer_user_id,reference_number," +
    "award_method,contract_type,commercial_type,follow_on,source_sought,issue_date," +
    "close_date,cancel_date,last_mod_date,pop_start_date,pop_end_date,oco_name," +
    "oco_title,oco_agency,oco_phone,oco_aac,ocs_name,ocs_title,ocs_agency,ocs_phone," +
    "ocs_aac,amendment_count,mod_version,qa_document_count,attachment_count," +
    "link_count,amendments,line_items,addresses,detail_fetched,first_seen,last_seen," +
    "organization(*)," +
    "attachments(doc_seq_num,doc_name,doc_type,doc_path,is_link,doc_session_date)",

  // Default for listGsaElibraryContracts()
  GSA_ELIBRARY_CONTRACTS_MINIMAL: "uuid,contract_number,schedule,recipient(display_name,uei),idv(key,award_date)",

  // Default for listItdashboardInvestments()
  // Free-tier safe: matches the API's INVESTMENT_LIST_DEFAULT_SHAPE.
  ITDASHBOARD_INVESTMENTS_MINIMAL: "uii,agency_name,bureau_name,investment_title," + "type_of_investment,part_of_it_portfolio,updated_time,url",

  // Default for getItdashboardInvestment()
  // Free-tier safe: matches the API's INVESTMENT_RETRIEVE_DEFAULT_SHAPE.
  ITDASHBOARD_INVESTMENTS_COMPREHENSIVE:
    "uii,agency_code,agency_name,bureau_code,bureau_name," + "investment_title,type_of_investment,part_of_it_portfolio," + "updated_time,url",

  // Default for listDibbsRfqs()
  DIBBS_RFQS_MINIMAL: "uuid,solicitation,nsn,part_number,nomenclature,quantity,issue_date,return_by_date,is_open",

  // Default for listDibbsRfps()
  DIBBS_RFPS_MINIMAL: "uuid,solicitation,nsn,part_number,nomenclature,issued_date,closes_date,is_open",

  // Default for listDibbsAwards(). total_contract_price is the ORDER total
  // repeated per line item — never sum it across rows.
  DIBBS_AWARDS_MINIMAL: "uuid,award_number,solicitation,nsn,part_number,nomenclature," + "awardee_cage,award_date,total_contract_price",

  // Default for listExclusions()
  EXCLUSIONS_MINIMAL:
    "exclusion_key,display_name,entity_name,uei,classification_type,exclusion_type," +
    "excluding_agency_name,activate_date,termination_date,is_currently_excluded",

  // Default for listSbirTopics()
  SBIR_TOPICS_MINIMAL: "topic_id,topic_number,title,agency,activity,year," + "solicitation_number,open_date,close_date,listed_open",

  // Default for listSbirSolicitations()
  SBIR_SOLICITATIONS_MINIMAL:
    "solicitation_id,solicitation_number,title,program,activity," + "cycle_name,solicitation_status,year,start_date,end_date",

  // Default for listSledOpportunities(). `description` is detail-only on the API
  // (median ~550 chars, tail past 120k), so it is not in the list default.
  SLED_OPPORTUNITIES_MINIMAL:
    "opportunity_id,solicitation_number,solicitation_type,title,state," +
    "jurisdiction,agency,status,status_reason,delisted_at,posted_date,response_deadline," +
    "source_url,has_documents,first_seen_at,last_change_seen_at",

  // Default for getSledOpportunity(). `attachments(*)` deliberately does not pull
  // `attachments(extracted_text)`: the body needs a Small plan and the API only
  // resolves it when a caller names the leaf, so putting it in a default shape
  // would make every detail fetch pay for a document nobody asked to read.
  SLED_OPPORTUNITIES_COMPREHENSIVE:
    "opportunity_id,solicitation_number,solicitation_type," +
    "solicitation_type_source,title,description,state,jurisdiction,agency," +
    "status,status_reason,delisted_at,status_computed_at,source_status,source_url," +
    "posted_date,response_deadline,response_deadline_original," +
    "bid_opening_date,bid_opening_raw,category_codes,has_documents," +
    "first_seen_at,last_seen_at,last_change_seen_at," +
    "organization(*),contact(*),meta(*),attachments(*),revisions(*)",

  /** @deprecated The revisions route (`listSledOpportunityRevisions()`) is not shaped, so no method sends this. It will be removed in the next major version. */
  SLED_REVISIONS_MINIMAL: "observed_at,sequence,kind,changed_fields,source_declared",

  // Default for listSledForecasts()
  SLED_FORECASTS_MINIMAL:
    "forecast_id,state,agency,title,estimated_advertisement_date," +
    "estimated_advertisement_raw,procurement_category,procurement_method," +
    "contract_number,incumbent_name,source_url,estimated_value(*)",

  // Default for getSledForecast()
  SLED_FORECASTS_COMPREHENSIVE:
    "forecast_id,state,agency,title,description," +
    "estimated_advertisement_date,estimated_advertisement_raw," +
    "procurement_category,procurement_method,contract_term,contract_number," +
    "incumbent_name,mbe_dbe_goal,delivery_location,source_url,source_status," +
    "has_documents,first_seen_at,last_seen_at," +
    "organization(*),contact(*),estimated_value(*)",
} as const;
