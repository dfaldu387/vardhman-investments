/**
 * Canonical demo dataset for Vardhman Investment.
 *
 * Single source of truth for both `npm run db:seed` (Supabase Admin API) and
 * `npm run db:seed -- --emit-sql` (portable SQL dump).
 *
 * Every figure here is fabricated for demonstration. Scheme names, registrars
 * and issuers are real market entities; the holdings, folio numbers, PANs and
 * people are not.
 */

export type SeedSource = "CAMS" | "KFintech";

export interface SeedMfHolding {
  source: SeedSource;
  scheme_name: string;
  folio_no: string;
  units: number;
  invested_amount: number;
  current_value: number;
  xirr: number;
}

export interface SeedBondHolding {
  issuer: string;
  coupon_rate: number;
  maturity_date: string;
  invested_amount: number;
  current_value: number;
}

export type SeedReportCategory =
  | "returns"
  | "statement"
  | "capital_gains"
  | "tax_proof"
  | "other";

export interface SeedReport {
  financial_year: string;
  title: string;
  file_url: string;
  category: SeedReportCategory;
}

export interface SeedClient {
  full_name: string;
  email: string;
  phone: string;
  pan_masked: string;
  permissions: {
    view_mutual_funds: boolean;
    view_bonds: boolean;
    can_download_reports: boolean;
  };
  mf: SeedMfHolding[];
  bonds: SeedBondHolding[];
  reports: SeedReport[];
}

export const SEED_ADMIN = {
  full_name: "Dhruv Vardhman",
  email: "admin@vardhmaninvestment.in",
  phone: "+91 98200 41177",
  pan_masked: "AFKPV****C",
};

/** Category is inferred from the document title unless stated explicitly. */
function categoryOf(title: string): SeedReportCategory {
  const name = title.toLowerCase();
  if (name.includes("income tax return") || name.includes("itr")) return "returns";
  if (name.includes("capital gain")) return "capital_gains";
  if (name.includes("tax proof") || name.includes("elss")) return "tax_proof";
  if (name.includes("statement") || name.includes("review")) return "statement";
  return "other";
}

const report = (
  fy: string,
  title: string,
  slug: string,
  category?: SeedReportCategory,
): SeedReport => ({
  financial_year: fy,
  title,
  file_url: `reports/${slug}.pdf`,
  category: category ?? categoryOf(title),
});

export const SEED_CLIENTS: SeedClient[] = [
  // ---------------------------------------------------------------------- 1
  {
    full_name: "Arjun Mehta",
    email: "arjun.mehta@example.in",
    phone: "+91 98201 34567",
    pan_masked: "AKRPM****J",
    permissions: {
      view_mutual_funds: true,
      view_bonds: true,
      can_download_reports: true,
    },
    mf: [
      {
        source: "CAMS",
        scheme_name: "HDFC Flexi Cap Fund — Direct Growth",
        folio_no: "91042318 / 47",
        units: 12486.512,
        invested_amount: 3200000,
        current_value: 5184300,
        xirr: 18.42,
      },
      {
        source: "CAMS",
        scheme_name: "ICICI Prudential Bluechip Fund — Direct Growth",
        folio_no: "20417755 / 12",
        units: 28904.118,
        invested_amount: 2400000,
        current_value: 3268750,
        xirr: 15.11,
      },
      {
        source: "CAMS",
        scheme_name: "HDFC Balanced Advantage Fund — Direct Growth",
        folio_no: "91042318 / 48",
        units: 18233.07,
        invested_amount: 1500000,
        current_value: 1894220,
        xirr: 12.28,
      },
      {
        source: "KFintech",
        scheme_name: "Axis Bluechip Fund — Direct Growth",
        folio_no: "4815162342",
        units: 41208.774,
        invested_amount: 1800000,
        current_value: 2246900,
        xirr: 11.74,
      },
      {
        source: "KFintech",
        scheme_name: "Mirae Asset Large Cap Fund — Direct Growth",
        folio_no: "4815162343",
        units: 16740.221,
        invested_amount: 1250000,
        current_value: 1718460,
        xirr: 13.96,
      },
    ],
    bonds: [
      {
        issuer: "REC Limited — Series 2031",
        coupon_rate: 7.68,
        maturity_date: "2031-07-15",
        invested_amount: 2000000,
        current_value: 2184000,
      },
      {
        issuer: "National Highways Authority of India — Tax-Free 2029",
        coupon_rate: 8.3,
        maturity_date: "2029-01-25",
        invested_amount: 1500000,
        current_value: 1702500,
      },
      {
        issuer: "HDFC Bank Ltd — NCD 2028",
        coupon_rate: 7.95,
        maturity_date: "2028-11-30",
        invested_amount: 1000000,
        current_value: 1063000,
      },
    ],
    reports: [
      report("FY 2025-26", "Portfolio Performance Review — H1", "arjun-mehta-fy2526-h1"),
      report("FY 2024-25", "Annual Portfolio Statement", "arjun-mehta-fy2425-annual"),
      report("FY 2024-25", "Income Tax Return — ITR-2 Acknowledgement", "arjun-mehta-fy2425-itr"),
      report("FY 2024-25", "Capital Gains Statement", "arjun-mehta-fy2425-capgains"),
      report("FY 2023-24", "Annual Portfolio Statement", "arjun-mehta-fy2324-annual"),
    ],
  },

  // ---------------------------------------------------------------------- 2
  {
    full_name: "Priya Ramesh Iyer",
    email: "priya.iyer@example.in",
    phone: "+91 99402 88120",
    pan_masked: "BQTPI****L",
    permissions: {
      view_mutual_funds: true,
      view_bonds: false,
      can_download_reports: true,
    },
    mf: [
      {
        source: "KFintech",
        scheme_name: "Nippon India Small Cap Fund — Direct Growth",
        folio_no: "7723109845",
        units: 9412.336,
        invested_amount: 1100000,
        current_value: 2358900,
        xirr: 26.84,
      },
      {
        source: "KFintech",
        scheme_name: "Mirae Asset ELSS Tax Saver Fund — Direct Growth",
        folio_no: "7723109846",
        units: 22105.44,
        invested_amount: 750000,
        current_value: 1062430,
        xirr: 16.52,
      },
      {
        source: "KFintech",
        scheme_name: "UTI Nifty 50 Index Fund — Direct Growth",
        folio_no: "7723109847",
        units: 31880.902,
        invested_amount: 900000,
        current_value: 1148760,
        xirr: 13.05,
      },
      {
        source: "CAMS",
        scheme_name: "SBI Small Cap Fund — Regular Growth",
        folio_no: "18844021 / 03",
        units: 6204.771,
        invested_amount: 600000,
        current_value: 1128400,
        xirr: 22.17,
      },
      {
        source: "CAMS",
        scheme_name: "Kotak Emerging Equity Fund — Direct Growth",
        folio_no: "33091478 / 21",
        units: 11320.65,
        invested_amount: 800000,
        current_value: 1246200,
        xirr: 17.63,
      },
    ],
    bonds: [
      {
        issuer: "Muthoot Finance Ltd — NCD Series XXIV",
        coupon_rate: 9.25,
        maturity_date: "2027-04-18",
        invested_amount: 800000,
        current_value: 846400,
      },
      {
        issuer: "Indian Railway Finance Corporation — Series 2032",
        coupon_rate: 7.19,
        maturity_date: "2032-03-09",
        invested_amount: 500000,
        current_value: 528500,
      },
    ],
    reports: [
      report("FY 2025-26", "Portfolio Performance Review — H1", "priya-iyer-fy2526-h1"),
      report("FY 2024-25", "Annual Portfolio Statement", "priya-iyer-fy2425-annual"),
      report("FY 2024-25", "Income Tax Return — ITR-2 Acknowledgement", "priya-iyer-fy2425-itr"),
      report("FY 2024-25", "ELSS Tax Proof Summary", "priya-iyer-fy2425-elss"),
    ],
  },

  // ---------------------------------------------------------------------- 3
  {
    full_name: "Rohit Deshpande",
    email: "rohit.deshpande@example.in",
    phone: "+91 90280 71234",
    pan_masked: "CLMPD****H",
    permissions: {
      view_mutual_funds: false,
      view_bonds: true,
      can_download_reports: true,
    },
    mf: [
      {
        source: "CAMS",
        scheme_name: "Aditya Birla Sun Life Frontline Equity Fund — Direct Growth",
        folio_no: "50218903 / 07",
        units: 14208.93,
        invested_amount: 1400000,
        current_value: 1812400,
        xirr: 12.94,
      },
      {
        source: "CAMS",
        scheme_name: "DSP Midcap Fund — Regular Growth",
        folio_no: "50218903 / 08",
        units: 10904.117,
        invested_amount: 950000,
        current_value: 1304700,
        xirr: 15.38,
      },
      {
        source: "KFintech",
        scheme_name: "Motilal Oswal Midcap Fund — Regular Growth",
        folio_no: "6610422107",
        units: 13740.885,
        invested_amount: 1000000,
        current_value: 1687300,
        xirr: 21.06,
      },
    ],
    bonds: [
      {
        issuer: "Power Finance Corporation — Series 2030",
        coupon_rate: 7.55,
        maturity_date: "2030-09-22",
        invested_amount: 2500000,
        current_value: 2672500,
      },
      {
        issuer: "Shriram Finance Ltd — NCD 2028",
        coupon_rate: 9.05,
        maturity_date: "2028-06-14",
        invested_amount: 1500000,
        current_value: 1608000,
      },
      {
        issuer: "NABARD — Bhavishya Nirman Bond 2033",
        coupon_rate: 7.4,
        maturity_date: "2033-02-01",
        invested_amount: 1200000,
        current_value: 1256400,
      },
      {
        issuer: "Tata Capital Financial Services — NCD 2027",
        coupon_rate: 8.15,
        maturity_date: "2027-12-05",
        invested_amount: 900000,
        current_value: 948600,
      },
    ],
    reports: [
      report("FY 2025-26", "Fixed Income Review — H1", "rohit-deshpande-fy2526-h1"),
      report("FY 2024-25", "Annual Portfolio Statement", "rohit-deshpande-fy2425-annual"),
      report("FY 2024-25", "Income Tax Return — ITR-2 Acknowledgement", "rohit-deshpande-fy2425-itr"),
    ],
  },

  // ---------------------------------------------------------------------- 4
  {
    full_name: "Ananya Krishnan",
    email: "ananya.krishnan@example.in",
    phone: "+91 80885 46610",
    pan_masked: "DRSPK****M",
    permissions: {
      view_mutual_funds: true,
      view_bonds: true,
      can_download_reports: false,
    },
    mf: [
      {
        source: "KFintech",
        scheme_name: "Canara Robeco Emerging Equities — Direct Growth",
        folio_no: "9012773401",
        units: 8904.221,
        invested_amount: 1600000,
        current_value: 2104800,
        xirr: 14.27,
      },
      {
        source: "KFintech",
        scheme_name: "Quant Active Fund — Direct Growth",
        folio_no: "9012773402",
        units: 4120.117,
        invested_amount: 1200000,
        current_value: 1897600,
        xirr: 19.84,
      },
      {
        source: "CAMS",
        scheme_name: "ICICI Prudential Corporate Bond Fund — Direct Growth",
        folio_no: "71204488 / 15",
        units: 52119.884,
        invested_amount: 2000000,
        current_value: 2298000,
        xirr: 7.62,
      },
      {
        source: "CAMS",
        scheme_name: "Tata Digital India Fund — Direct Growth",
        folio_no: "71204488 / 16",
        units: 19844.502,
        invested_amount: 850000,
        current_value: 742300,
        xirr: -4.18,
      },
    ],
    bonds: [
      {
        issuer: "Bajaj Finance Ltd — NCD 2030",
        coupon_rate: 7.85,
        maturity_date: "2030-05-28",
        invested_amount: 1800000,
        current_value: 1910700,
      },
      {
        issuer: "L&T Finance Ltd — NCD 2029",
        coupon_rate: 8.45,
        maturity_date: "2029-08-12",
        invested_amount: 1100000,
        current_value: 1172600,
      },
    ],
    reports: [
      report("FY 2025-26", "Portfolio Performance Review — H1", "ananya-krishnan-fy2526-h1"),
      report("FY 2024-25", "Annual Portfolio Statement", "ananya-krishnan-fy2425-annual"),
      report("FY 2024-25", "Income Tax Return — ITR-2 Acknowledgement", "ananya-krishnan-fy2425-itr"),
      report("FY 2023-24", "Annual Portfolio Statement", "ananya-krishnan-fy2324-annual"),
    ],
  },

  // ---------------------------------------------------------------------- 5
  {
    full_name: "Vikram Singh Rathore",
    email: "vikram.rathore@example.in",
    phone: "+91 94140 22908",
    pan_masked: "EWQPR****B",
    permissions: {
      view_mutual_funds: true,
      view_bonds: true,
      can_download_reports: true,
    },
    mf: [
      {
        source: "CAMS",
        scheme_name: "Franklin India Prima Fund — Regular Growth",
        folio_no: "44012890 / 02",
        units: 7204.338,
        invested_amount: 1050000,
        current_value: 1402900,
        xirr: 14.88,
      },
      {
        source: "CAMS",
        scheme_name: "HDFC Flexi Cap Fund — Direct Growth",
        folio_no: "44012890 / 03",
        units: 5118.776,
        invested_amount: 1300000,
        current_value: 2124700,
        xirr: 18.02,
      },
      {
        source: "KFintech",
        scheme_name: "Invesco India Contra Fund — Regular Growth",
        folio_no: "5504118822",
        units: 15880.19,
        invested_amount: 1150000,
        current_value: 1488300,
        xirr: 13.41,
      },
      {
        source: "KFintech",
        scheme_name: "Nippon India Small Cap Fund — Direct Growth",
        folio_no: "5504118823",
        units: 3904.552,
        invested_amount: 700000,
        current_value: 1478200,
        xirr: 25.73,
      },
    ],
    bonds: [
      {
        issuer: "REC Limited — Series 2031",
        coupon_rate: 7.68,
        maturity_date: "2031-07-15",
        invested_amount: 3000000,
        current_value: 3276000,
      },
      {
        issuer: "Indian Railway Finance Corporation — Series 2032",
        coupon_rate: 7.19,
        maturity_date: "2032-03-09",
        invested_amount: 2200000,
        current_value: 2325400,
      },
    ],
    reports: [
      report("FY 2025-26", "Portfolio Performance Review — H1", "vikram-rathore-fy2526-h1"),
      report("FY 2024-25", "Annual Portfolio Statement", "vikram-rathore-fy2425-annual"),
      report("FY 2024-25", "Income Tax Return — ITR-2 Acknowledgement", "vikram-rathore-fy2425-itr"),
      report("FY 2024-25", "Capital Gains Statement", "vikram-rathore-fy2425-capgains"),
    ],
  },

  // ---------------------------------------------------------------------- 6
  {
    full_name: "Meera Subramanian",
    email: "meera.subramanian@example.in",
    phone: "+91 98840 37725",
    pan_masked: "FGHPS****K",
    permissions: {
      view_mutual_funds: true,
      view_bonds: true,
      can_download_reports: true,
    },
    mf: [
      {
        source: "CAMS",
        scheme_name: "Kotak Emerging Equity Fund — Direct Growth",
        folio_no: "60778123 / 09",
        units: 4820.118,
        invested_amount: 450000,
        current_value: 612800,
        xirr: 16.09,
      },
      {
        source: "KFintech",
        scheme_name: "UTI Nifty 50 Index Fund — Direct Growth",
        folio_no: "3390114477",
        units: 9120.44,
        invested_amount: 300000,
        current_value: 386400,
        xirr: 12.74,
      },
    ],
    bonds: [
      {
        issuer: "NABARD — Bhavishya Nirman Bond 2033",
        coupon_rate: 7.4,
        maturity_date: "2033-02-01",
        invested_amount: 600000,
        current_value: 628200,
      },
    ],
    reports: [
      report("FY 2025-26", "Portfolio Performance Review — H1", "meera-subramanian-fy2526-h1"),
      report("FY 2024-25", "Annual Portfolio Statement", "meera-subramanian-fy2425-annual"),
      report("FY 2024-25", "Income Tax Return — ITR-2 Acknowledgement", "meera-subramanian-fy2425-itr"),
    ],
  },
];
