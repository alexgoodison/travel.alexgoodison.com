export const airlines = {
  AegeanAirlines: "Aegean Airlines",
  AerLingus: "Aer Lingus",
  BritishAirways: "British Airways",
  Delta: "Delta",
  EasyJet: "EasyJet",
  Emirates: "Emirates",
  Eurowings: "Eurowings",
  KLM: "KLM",
  Lufthansa: "Lufthansa",
  Norwegian: "Norwegian",
  Qantas: "Qantas",
  Ryanair: "Ryanair",
  SAS: "SAS",
  UnitedAirlines: "United Airlines",
  Vueling: "Vueling",
  WizzAir: "Wizz Air",
} as const;

export type Airline = (typeof airlines)[keyof typeof airlines];
