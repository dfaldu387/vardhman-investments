/**
 * Hand-maintained shape of the `public` schema.
 *
 * Regenerate with:
 *   npx supabase gen types typescript --project-id <ref> --schema public
 */

export type AppRole = "admin" | "client";
export type MfSource = "CAMS" | "KFintech";

export type Profile = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  pan_masked: string | null;
  role: AppRole;
  created_at: string;
  updated_at: string;
};

export type ClientPermissions = {
  client_id: string;
  view_mutual_funds: boolean;
  view_bonds: boolean;
  can_download_reports: boolean;
  updated_at: string;
};

export type MfHolding = {
  id: string;
  client_id: string;
  source: MfSource;
  scheme_name: string;
  folio_no: string;
  units: number;
  invested_amount: number;
  current_value: number;
  xirr: number | null;
  created_at: string;
  updated_at: string;
};

export type BondHolding = {
  id: string;
  client_id: string;
  issuer: string;
  coupon_rate: number;
  maturity_date: string;
  invested_amount: number;
  current_value: number;
  created_at: string;
  updated_at: string;
};

export type ClientReport = {
  id: string;
  client_id: string;
  financial_year: string;
  title: string;
  file_url: string;
  created_at: string;
};

/** Return row of public.admin_portfolio_totals() */
export type AdminPortfolioTotals = {
  total_aum: number;
  total_invested: number;
  active_clients: number;
  mf_aum_cams: number;
  mf_aum_kfintech: number;
  mf_aum_total: number;
  bonds_value: number;
  bonds_invested: number;
  mf_invested: number;
};

/** Return row of public.admin_client_overview() */
export type AdminClientRow = {
  client_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  pan_masked: string | null;
  mf_value: number;
  mf_invested: number;
  bond_value: number;
  bond_invested: number;
  total_value: number;
  total_invested: number;
  blended_xirr: number | null;
  holdings_count: number;
  view_mutual_funds: boolean;
  view_bonds: boolean;
  can_download_reports: boolean;
  created_at: string;
};

type Row<T> = T;
type Insert<T, Optional extends keyof T> = Omit<T, Optional> & Partial<Pick<T, Optional>>;

/** Foreign key every client-scoped table shares. */
type ClientRelationship<Table extends string, Column extends string> = [
  {
    foreignKeyName: `${Table}_${Column}_fkey`;
    columns: [Column];
    isOneToOne: false;
    referencedRelation: "profiles";
    referencedColumns: ["id"];
  },
];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Row<Profile>;
        Insert: Insert<Profile, "created_at" | "updated_at" | "role">;
        Update: Partial<Profile>;
        Relationships: [];
      };
      client_permissions: {
        Row: Row<ClientPermissions>;
        Insert: Insert<
          ClientPermissions,
          "updated_at" | "view_mutual_funds" | "view_bonds" | "can_download_reports"
        >;
        Update: Partial<ClientPermissions>;
        Relationships: ClientRelationship<"client_permissions", "client_id">;
      };
      mf_holdings: {
        Row: Row<MfHolding>;
        Insert: Insert<MfHolding, "id" | "created_at" | "updated_at" | "xirr">;
        Update: Partial<MfHolding>;
        Relationships: ClientRelationship<"mf_holdings", "client_id">;
      };
      bond_holdings: {
        Row: Row<BondHolding>;
        Insert: Insert<BondHolding, "id" | "created_at" | "updated_at">;
        Update: Partial<BondHolding>;
        Relationships: ClientRelationship<"bond_holdings", "client_id">;
      };
      client_reports: {
        Row: Row<ClientReport>;
        Insert: Insert<ClientReport, "id" | "created_at">;
        Update: Partial<ClientReport>;
        Relationships: ClientRelationship<"client_reports", "client_id">;
      };
    };
    Views: Record<never, never>;
    Functions: {
      admin_portfolio_totals: {
        Args: Record<string, never>;
        Returns: AdminPortfolioTotals[];
      };
      admin_client_overview: {
        Args: Record<string, never>;
        Returns: AdminClientRow[];
      };
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      app_role: AppRole;
      mf_source: MfSource;
    };
    CompositeTypes: Record<never, never>;
  };
}
