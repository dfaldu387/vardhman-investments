import "server-only";

import { query } from "@/lib/db";
import type { ClientReport } from "@/types/database";

export interface DocumentRow extends ClientReport {
  client_name: string;
  client_email: string;
  client_can_download: boolean;
}

export async function loadDocumentRows(): Promise<DocumentRow[]> {
  return query<DocumentRow>(
    `SELECT cr.*, p.full_name AS client_name, p.email AS client_email,
            COALESCE(cp.can_download_reports, false) AS client_can_download
     FROM client_reports cr
     JOIN profiles p ON p.id = cr.client_id
     LEFT JOIN client_permissions cp ON cp.client_id = cr.client_id
     ORDER BY cr.financial_year DESC, cr.created_at DESC`,
  );
}
