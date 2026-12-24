import PageHeader from '../components/PageHeader.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function PlaceholderPage({ title, notFound = false }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState
        title={notFound ? 'This page does not exist' : 'Not implemented yet'}
        description={notFound ? undefined : 'UI placeholder: this module is planned for a later Phase 1 step and has no backend yet.'}
      />
    </>
  );
}