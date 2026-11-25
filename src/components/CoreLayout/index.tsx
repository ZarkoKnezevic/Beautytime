import { DataContextProvider } from '@/components/DataContext';
import PageHydrated from '@/components/PageHydrated';
import type { StoryblokLink } from '@/types';

interface ICoreLayoutProps {
  children: React.ReactNode;
  allResolvedLinks?: StoryblokLink[];
}

/**
 * Per-page wrapper that exposes the story's resolved link tree to client
 * components via DataContext, and tells Reveal when the page has hydrated.
 */
export default function CoreLayout({ children, allResolvedLinks = [] }: ICoreLayoutProps) {
  return (
    <DataContextProvider allResolvedLinks={allResolvedLinks}>
      {children}
      <PageHydrated />
    </DataContextProvider>
  );
}
