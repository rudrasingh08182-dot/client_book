import { useCallback, useEffect, useState } from "react";

import { clientService } from "../services/clientService";
import type { Client } from "../types/client";

/**
 * Loads the logged-in executive's leads from Supabase.
 *  - clients : current list
 *  - loading : true until the first load finishes
 *  - error   : load error message (empty when fine)
 *  - refresh : reload the list
 *  - act     : run a change (create/update/archive/...), then reload.
 *              Shows an alert on failure and returns true/false.
 */
export function useClients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setError("");
      setClients(await clientService.getAll());
    } catch (e: any) {
      setError(e?.message || "Could not load your clients.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const act = useCallback(
    async (fn: () => Promise<unknown>) => {
      try {
        await fn();
        await refresh();
        return true;
      } catch (e: any) {
        alert(e?.message || "Something went wrong. Please try again.");
        return false;
      }
    },
    [refresh]
  );

  return { clients, loading, error, refresh, act };
}