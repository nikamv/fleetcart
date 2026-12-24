import ResourcePage from '../components/ResourcePage.jsx';
import { RESOURCES } from '../lib/resources.jsx';

export default function ResourceRoute({ name }) {
  return <ResourcePage key={name} config={RESOURCES[name]} />;
}
