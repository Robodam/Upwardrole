"use client";

import * as React from "react";

interface SeasonalState {
  active: boolean;
  showHat: boolean;
  showSnowfall: boolean;
  userDisabled: boolean;
  callActive: boolean;
  toggleUserDisabled: () => void;
}

const SeasonalContext = React.createContext<SeasonalState>({
  active: false,
  showHat: false,
  showSnowfall: false,
  userDisabled: false,
  callActive: false,
  toggleUserDisabled: () => undefined,
});

export function useSeasonal() {
  return React.useContext(SeasonalContext);
}

const SNOWFLAKES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 5.7 + 3) % 98}%`,
  size: i % 3 === 0 ? 5 : 3.5,
  delay: `${(i * 0.9) % 10}s`,
  duration: `${10 + (i % 6) * 2.5}s`,
  opacity: 0.25 + (i % 3) * 0.12,
}));

export function SeasonalProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = React.useState({
    active: false,
    showHat: false,
    showSnowfall: false,
  });
  const [userDisabled, setUserDisabled] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [tabHidden, setTabHidden] = React.useState(false);
  const [callActive, setCallActive] = React.useState(false);

  React.useEffect(() => {
    try {
      setUserDisabled(window.localStorage.getItem("upwardrole-seasonal-off") === "1");
    } catch {
      // Ignore
    }

    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (mq) {
      setReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
  }, []);

  React.useEffect(() => {
    function onVis() {
      setTabHidden(document.hidden);
    }
    function onCall(e: Event) {
      setCallActive(Boolean((e as CustomEvent<{ active?: boolean }>).detail?.active));
    }
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("upwardrole:call-active", onCall);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("upwardrole:call-active", onCall);
    };
  }, []);

  React.useEffect(() => {
    fetch("/api/v1/seasonal")
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        const c = json?.data?.christmas;
        if (c) {
          setConfig({
            active: Boolean(c.active),
            showHat: Boolean(c.showHat),
            showSnowfall: Boolean(c.showSnowfall),
          });
        }
      })
      .catch(() => null);
  }, []);

  const toggleUserDisabled = React.useCallback(() => {
    setUserDisabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("upwardrole-seasonal-off", next ? "1" : "0");
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const effectiveHat = config.active && config.showHat && !userDisabled;
  const effectiveSnow =
    config.active && config.showSnowfall && !userDisabled && !reducedMotion && !tabHidden && !callActive;

  // Swap browser tab favicon between original and integrated Christmas-hat SVG
  React.useEffect(() => {
    const targetHref = effectiveHat ? "/favicon-christmas.svg?v=2026" : "/favicon.svg";
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"][type="image/svg+xml"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      link.type = "image/svg+xml";
      document.head.appendChild(link);
    }
    if (link.getAttribute("href") !== targetHref) {
      link.setAttribute("href", targetHref);
    }
  }, [effectiveHat]);

  return (
    <SeasonalContext.Provider
      value={{
        active: config.active,
        showHat: effectiveHat,
        showSnowfall: effectiveSnow,
        userDisabled,
        callActive,
        toggleUserDisabled,
      }}
    >
      {effectiveSnow && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[5] overflow-hidden"
        >
          <style>{`
            @keyframes ur-snowfall {
              0% { transform: translate3d(0, -10vh, 0); }
              100% { transform: translate3d(18px, 108vh, 0); }
            }
          `}</style>
          {SNOWFLAKES.map((f) => (
            <span
              key={f.id}
              style={{
                left: f.left,
                width: `${f.size}px`,
                height: `${f.size}px`,
                opacity: f.opacity,
                animation: `ur-snowfall ${f.duration} linear ${f.delay} infinite`,
              }}
              className="absolute -top-4 rounded-full bg-white shadow-[0_0_4px_rgba(255,255,255,0.85)] dark:bg-sky-100"
            />
          ))}
        </div>
      )}
      {children}
    </SeasonalContext.Provider>
  );
}
