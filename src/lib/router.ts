import { useEffect, useState } from 'react';

export const PUBLIC_SITE_URL =
  'https://ais-pre-krhqf3ie4pd2fbx3kcx2vj-854485484463.asia-northeast1.run.app';

export type AppRoute = 'home' | 'privacy' | 'terms' | 'not-found';

export interface RouteMeta {
  route: AppRoute;
  title: string;
  description: string;
  path: string;
}

export function normalizePathname(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0] || '/';
  if (clean.length > 1 && clean.endsWith('/')) {
    return clean.slice(0, -1);
  }
  return clean;
}

export function resolveRouteMeta(pathname: string): RouteMeta {
  const clean = normalizePathname(pathname);
  if (clean === '/' || clean === '') {
    return {
      route: 'home',
      path: '/',
      title: 'Unprocrastinate — stop scrolling. start doing.',
      description:
        'stop scrolling. start doing. a neo-brutalist to-do list, habit tracker, exam planner, focus timer, and AI sidekick for college students.',
    };
  }
  if (clean === '/privacy') {
    return {
      route: 'privacy',
      path: '/privacy',
      title: 'Privacy Policy — Unprocrastinate',
      description:
        'Read how Unprocrastinate collects, stores, and protects your tasks, habits, events, AI requests, and Google Workspace connections.',
    };
  }
  if (clean === '/terms') {
    return {
      route: 'terms',
      path: '/terms',
      title: 'Terms & Conditions — Unprocrastinate',
      description:
        'Read the terms and conditions for using Unprocrastinate, including content ownership, acceptable use, and AI disclaimers.',
    };
  }
  return {
    route: 'not-found',
    path: clean,
    title: 'Page Not Found — Unprocrastinate',
    description: 'That page could not be found on Unprocrastinate.',
  };
}

function setMetaContent(selector: string, content: string): void {
  const el = document.querySelector<HTMLMetaElement>(selector);
  if (el) el.content = content;
}

export function applyRouteMeta(pathname: string): RouteMeta {
  const meta = resolveRouteMeta(pathname);
  if (typeof document === 'undefined') return meta;

  document.title = meta.title;
  setMetaContent('meta[name="description"]', meta.description);
  setMetaContent('meta[property="og:title"]', meta.title);
  setMetaContent('meta[property="og:description"]', meta.description);
  setMetaContent('meta[property="og:url"]', `${PUBLIC_SITE_URL}${meta.path}`);
  setMetaContent('meta[name="twitter:title"]', meta.title);
  setMetaContent('meta[name="twitter:description"]', meta.description);

  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (canonical) {
    canonical.href = `${PUBLIC_SITE_URL}${meta.path}`;
  }
  return meta;
}

export function navigate(path: string): void {
  if (typeof window === 'undefined') return;
  const target = normalizePathname(path);
  const current = normalizePathname(window.location.pathname);
  if (target !== current) {
    window.history.pushState({}, '', target);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
}

export function usePathname(): string {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePathname(window.location.pathname) : '/'
  );

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePathname(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return pathname;
}
