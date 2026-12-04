import { useEffect } from 'react';
import { useAssetStore } from '@/store/useAssetStore';
import { useMaintenanceStore } from '@/store/useMaintenanceStore';
import { syncSystemAlerts } from '@/utils/systemAlerts';

export interface UseAutomatedAlertsOptions {
  enabled?: boolean;
  intervalMs?: number;
}

/**
 * @description: React hook to automatically scan assets inventory and maintenance tickets for alerts
 * @param {UseAutomatedAlertsOptions} [options={}] - Options to enable/disable automated scanning and interval check
 * @returns {void}
 */
export function useAutomatedAlerts(options: UseAutomatedAlertsOptions = {}): void {
  const { enabled = true, intervalMs } = options;
  const assets = useAssetStore((state) => state.assets);
  const tickets = useMaintenanceStore((state) => state.tickets);

  useEffect(() => {
    if (!enabled) return;
    syncSystemAlerts({ assets, tickets, recordUndo: false });

    if (intervalMs && intervalMs > 0) {
      const intervalId = setInterval(() => {
        const currentAssets = useAssetStore.getState().assets;
        const currentTickets = useMaintenanceStore.getState().tickets;
        syncSystemAlerts({ assets: currentAssets, tickets: currentTickets, recordUndo: false });
      }, intervalMs);

      return () => clearInterval(intervalId);
    }
  }, [assets, tickets, enabled, intervalMs]);
}

export default useAutomatedAlerts;
