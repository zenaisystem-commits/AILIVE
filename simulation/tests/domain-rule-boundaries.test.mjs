import test from 'node:test';
import assert from 'node:assert/strict';
// Compatibility imports must reference the very same canonical function/object,
// never a second implementation. Each row is a stable domain boundary.
const owners = [
  ["capabilities", "domain-action-rules", ["previewRegisteredEffects"]],
  ["capabilities", "domain-action-history", ["recentActionExecutions"]],
  ["capabilities", "domain-action-state", ["activeExecutions", "runningAction"]],
  ["city-construction", "city-build-identity", ["cityBuildProposal", "parseCityBuildProposal"]],
  ["domain-construction", "domain-construction-worker-policy", ["constructionOnDuty", "constructionBlock"]],
  ["domain-contacts", "domain-contact-activity", ["contactBusy"]],
  ["domain-cottage", "domain-cottage-state", ["COTTAGE_START_CENTS", "cottageMember", "cottageHouse", "cottageEscrow"]],
  ["domain-furnishings", "domain-furnishing-finance", ["furnishingSpent", "communityReserve", "earnedAllowance"]],
  ["domain-garden", "domain-garden-state", ["GARDEN_EXPORT_UNIT_CENTS_V1", "gardenExportedUnits", "gardenExportIncome", "gardenJobs", "gardenActorJob", "gardenPlotJob"]],
  ["domain-household", "domain-market-supply-rules", ["MARKET_CYCLE_MINUTES", "MARKET_DAILY_OUTPUT"]],
  ["domain-household", "domain-household-rules", ["UNIT_PRICES_CENTS", "DELIVERY_MINUTES", "activeDeliveryDelay"]],
  ["domain-life", "domain-food-relief", ["FOOD_RELIEF"]],
  ["domain-life", "domain-life-needs", ["HUNGER_POINT_MINUTES", "lifeHunger"]],
  ["domain-livelihood", "domain-workplace-state", ["COMMISSION_COUNT", "WORKSTATIONS", "workDeskForRevision", "atSharedComputer", "atPhysicalDesk"]],
  ["domain-local-market", "domain-market-opening", ["openBuildingMarket"]],
  ["domain-local-space", "local-space-path", ["localPath"]],
  ["domain-local-space", "local-space-geometry", ["directSight"]],
  ["domain-maintenance", "domain-tool-state", ["TOOL_CATALOG", "toolCapacity", "EQUIPMENT_MAX", "toolSpent", "toolBusy", "toolReserved", "supplyBasketWear", "toolTradeNet", "activeToolContract", "activeToolService", "toolServiceNet", "toolServiceEscrow", "toolTradeLocked", "equipmentState", "registerMaintenanceDoor", "doorCanClose", "doorWear", "equipmentAvailable", "equipmentWear", "applyToolWear", "furnishingHammer"]],
  ["domain-memory", "domain-effective-profile", ["effectiveDomainProfile"]],
  ["domain-visits", "domain-visit-versions", ["hasWorkTasks", "hasWorkChoice", "hasMeasuredRest", "hasWorkFairness", "hasSingleFairRelease", "hasTemporalConsistencyV8", "hasIndividualBehaviorV9"]],
  ["domain-water", "domain-water-rules", ["WATER_CATCHMENT_SUMMARY", "waterFlow"]],
  ["domain-water", "domain-water-state", ["workingOnWaterCatchment", "waterStationPresent"]],
  ["domain-workshop", "domain-workshop-state", ["workshopOnDuty"]],
  ["domain-world-interactions", "domain-object-completion", ["recordWorldObjectCompletion"]],
  ["scheduler", "travel-routing", ["route", "travelMinutes"]],
  ["social-opportunity", "social-opportunity-kinds", ["opportunityKinds"]],
];
for (const [owner, primitive, names] of owners) {
  test(`${owner} delegates ${names.join(', ')} to ${primitive}`, async () => {
    const legacy = await import(`../dist/core/${owner}.js`);
    const canonical = await import(`../dist/core/${primitive}.js`);
    for (const name of names) {
      assert.ok(Object.hasOwn(canonical,name), `missing canonical export: ${name}`);
      assert.strictEqual(legacy[name], canonical[name], `duplicate rule: ${name}`);
    }
  });
}
