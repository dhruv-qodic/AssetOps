import { useEffect } from 'react';
import AppRoutes from './routes/AppRoutes';
import { Toaster } from '@/components/ui/sonner';
import { useThemeStore } from '@/store/useThemeStore';
import { useSessionTimeout } from '@/hooks/useSessionTimeout';
import { useAutomatedAlerts } from '@/hooks/useAutomatedAlerts';

/**
 * @description: Root application component initializing themes, session timeouts, background alerts, and router
 * @returns {JSX.Element} Application root element
 */
function App() {
  const initializeTheme = useThemeStore((state) => state.initializeTheme);
  useSessionTimeout({ enableCountdown: false });
  useAutomatedAlerts();

  useEffect(() => {
    initializeTheme();
  }, [initializeTheme]);

  return (
    <>
      <AppRoutes />
      <Toaster />
    </>
  );
}

export default App;
