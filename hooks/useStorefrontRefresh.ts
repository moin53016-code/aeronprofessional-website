'use client';

import {
  useEffect,
  useRef,
  useTransition,
} from 'react';

import {
  useRouter,
} from 'next/navigation';

// ==========================================
// REFRESH CONFIGURATION
// ==========================================

const REFRESH_INTERVAL = 120_000;

// ==========================================
// OPTIMIZED STOREFRONT REFRESH
// ==========================================

export function useStorefrontRefresh() {
  const router = useRouter();

  const lastRefreshAt = useRef(0);

  const [isPending, startTransition] =
    useTransition();

  useEffect(() => {
    if (lastRefreshAt.current === 0) {
      lastRefreshAt.current = Date.now();
    }

    let timer: number | undefined;

    // CLEAR EXISTING TIMER

    function clearTimer() {
      if (timer !== undefined) {
        window.clearTimeout(timer);
        timer = undefined;
      }
    }

    // CHECK WHETHER REFRESH IS ALLOWED

    function canRefresh() {
      return (
        document.visibilityState === 'visible' &&
        navigator.onLine &&
        !isPending
      );
    }

    // SCHEDULE NEXT REFRESH

    function scheduleRefresh() {
      clearTimer();

      // SUSPEND WHILE HIDDEN, OFFLINE
      // OR AN EXISTING REFRESH IS PENDING

      if (!canRefresh()) {
        return;
      }

      const elapsed =
        Date.now() - lastRefreshAt.current;

      const remaining = Math.max(
        0,
        REFRESH_INTERVAL - elapsed
      );

      timer = window.setTimeout(
        refresh,
        remaining
      );
    }

    // REFRESH PUBLIC WEBSITE

    function refresh() {
      clearTimer();

      if (!canRefresh()) {
        return;
      }

      const now = Date.now();

      if (
        now - lastRefreshAt.current <
        REFRESH_INTERVAL
      ) {
        scheduleRefresh();
        return;
      }

      // PREVENT REPEATED REFRESH REQUESTS

      lastRefreshAt.current = now;

      // KEEP EXISTING CLIENT UI STATE

      startTransition(() => {
        router.refresh();
      });

      scheduleRefresh();
    }

    // HANDLE PAGE VISIBILITY AND CONNECTION

    function handlePageStateChange() {
      scheduleRefresh();
    }

    // START INITIAL REFRESH TIMER

    scheduleRefresh();

    // REFRESH WHEN USER RETURNS
    // ONLY IF THE MINIMUM GAP HAS PASSED

    window.addEventListener(
      'focus',
      handlePageStateChange
    );

    document.addEventListener(
      'visibilitychange',
      handlePageStateChange
    );

    // HANDLE INTERNET CONNECTION CHANGES

    window.addEventListener(
      'online',
      handlePageStateChange
    );

    window.addEventListener(
      'offline',
      handlePageStateChange
    );

    // HANDLE BACK-FORWARD CACHE RESTORATION

    window.addEventListener(
      'pageshow',
      handlePageStateChange
    );

    // CLEANUP

    return () => {
      clearTimer();

      window.removeEventListener(
        'focus',
        handlePageStateChange
      );

      document.removeEventListener(
        'visibilitychange',
        handlePageStateChange
      );

      window.removeEventListener(
        'online',
        handlePageStateChange
      );

      window.removeEventListener(
        'offline',
        handlePageStateChange
      );

      window.removeEventListener(
        'pageshow',
        handlePageStateChange
      );
    };

  }, [
    router,
    isPending,
    startTransition,
  ]);
}