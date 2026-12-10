import { useCategories } from '../app/useCategories';
import { useSettings } from '../app/useSettings';
import { ErrorBoundary } from './ErrorBoundary';
import { SetupScreen } from './SetupScreen';
import { Shell } from './Shell';

function Routes() {
  const categories = useCategories();
  const settings = useSettings();
  if (!categories || !settings) return null;
  return settings.setupDone ? <Shell categories={categories} settings={settings} /> : <SetupScreen categories={categories} settings={settings} />;
}

export function App() {
  return (
    <ErrorBoundary>
      <Routes />
    </ErrorBoundary>
  );
}
