import { EmptyState } from '../components/EmptyState';
import { usePageTitle } from './usePageTitle';

export default function NotFound() {
  usePageTitle('Page not found');
  return <EmptyState page title="Page not found" text="This page doesn't exist." actionLabel="Back to the dashboard" to="/" />;
}
