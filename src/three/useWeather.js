// Realtime weather: fetch the user's location via the browser Geolocation API,
// then ask Open-Meteo (no API key) whether it is raining there.
import { useEffect, useState } from "react";

export function useUserWeather() {
  const [rain, setRain] = useState(false);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const url = `https://api.open-meteo.com/v1/forecast?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&current=temperature_2m,precipitation,weather_code`;
          const res = await fetch(url);
          if (!res.ok || cancelled) return;
          const j = await res.json();
          const c = j.current || {};
          const code = c.weather_code ?? -1;
          const raining = (c.precipitation ?? 0) > 0 || (code >= 51 && code <= 69) || code === 80 || code === 95;
          if (!cancelled) setRain(raining);
        } catch {
          /* no network: keep dry */
        }
      },
      () => {},
      { timeout: 8000 }
    );
    return () => { cancelled = true; };
  }, []);

  return rain;
}
