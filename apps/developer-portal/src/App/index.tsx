import { Provider } from 'react-redux';
import DeveloperPortalPage from '../pages/DeveloperPortalPage';
import { store } from '../store';

/**
 * Root of the remote: what the shell renders for `developerPortal/DeveloperPortalPage`.
 * The Provider sits here, inside the remote, so the host needs to know nothing about Redux.
 */
export default function App() {
  return (
    <Provider store={store}>
      <DeveloperPortalPage />
    </Provider>
  );
}
