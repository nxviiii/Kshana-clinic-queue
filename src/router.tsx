import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from 'react';

export interface RouteState {
  pathname: string;
  search: string;
  params: URLSearchParams;
}

function readLocation(): RouteState {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const search = window.location.search;
  return {
    pathname,
    search,
    params: new URLSearchParams(search),
  };
}

const routeListeners = new Set<() => void>();

function notifyRouteChange() {
  routeListeners.forEach((fn) => fn());
}

export function navigate(to: string, options?: { replace?: boolean }): void {
  if (typeof window === 'undefined') return;
  if (options?.replace) {
    window.history.replaceState({}, '', to);
  } else {
    window.history.pushState({}, '', to);
  }
  window.scrollTo({ top: 0, behavior: 'auto' });
  notifyRouteChange();
}

export function useRoute(): RouteState {
  const [route, setRoute] = useState<RouteState>(() => readLocation());

  useEffect(() => {
    const onChange = () => setRoute(readLocation());
    routeListeners.add(onChange);
    window.addEventListener('popstate', onChange);
    return () => {
      routeListeners.delete(onChange);
      window.removeEventListener('popstate', onChange);
    };
  }, []);

  return route;
}

interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  to: string;
  replace?: boolean;
}

export function Link({ to, replace, onClick, ...rest }: LinkProps) {
  const handleClick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.altKey ||
      e.ctrlKey ||
      e.shiftKey ||
      rest.target === '_blank'
    ) {
      return;
    }
    e.preventDefault();
    navigate(to, { replace });
  };

  return <a href={to} onClick={handleClick} {...rest} />;
}
