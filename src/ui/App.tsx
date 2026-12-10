import { useCategories } from '../app/useCategories';
import { useSettings } from '../app/useSettings';
import { SetupScreen } from './SetupScreen';
import { Shell } from './Shell';

export function App() {
  const categories = useCategories();
  const settings = useSettings();
  if (!categories || !settings) return null;
  return settings.setupDone ? <Shell categories={categories} /> : <SetupScreen categories={categories} />;
}
