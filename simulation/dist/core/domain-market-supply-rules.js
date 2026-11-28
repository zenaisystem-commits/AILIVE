// A small, explicitly modelled off-site production cycle. It creates an offer
// at the external market, never food at the house; purchases still cost money.
export const MARKET_CYCLE_MINUTES = 1440;
export const MARKET_DAILY_OUTPUT = Object.freeze({ bread: 12, apple: 12 });
