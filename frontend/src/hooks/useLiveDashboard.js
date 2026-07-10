import { useState, useEffect, useCallback } from 'react';
import api from '../api/axios';

export function useLiveDashboard(pollInterval = 10000) {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await api.get('/stats/live/');
      setStats(res.data);
      setLastUpdated(new Date());
    } catch (e) {
      console.error('Live stats error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, pollInterval);

    // Also listen on WebSocket for immediate updates
    let ws;
    try {
      ws = new WebSocket('ws://127.0.0.1:8000/ws/tickets/');
      ws.onmessage = () => fetchStats(); // Refetch on any ticket update
    } catch (_) {}

    return () => {
      clearInterval(interval);
      ws?.close();
    };
  }, [fetchStats, pollInterval]);

  return { stats, loading, lastUpdated, refresh: fetchStats };
}