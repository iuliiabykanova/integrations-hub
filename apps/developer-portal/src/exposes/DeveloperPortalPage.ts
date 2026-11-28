// Entry point exposed to hosts as `developerPortal/DeveloperPortalPage`.
//
// Hosts get a plain React component and nothing else: the Redux store, its slices and
// react-redux stay inside this remote (see App).

// Register the portal texts in whichever i18next instance is running.
import '../i18n/resources';

export { default } from '../App';
