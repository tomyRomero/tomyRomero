'use client';
import { useEffect, useState } from 'react';
import { useWeather, useUnits, condition, skyOf, WeatherIcon, ocalaNow } from '@/components/mac/weather';
import s from './classic.module.css';

export default function ClassicWeather() {
  const { wx, failed } = useWeather();
  const u = useUnits();
  const [overrideF, setOverrideF] = useState<boolean | null>(null);
  const [dayFallback, setDayFallback] = useState(true);

  useEffect(() => {
    const h = +ocalaNow().slice(11, 13);
    setDayFallback(h >= 7 && h < 19);
  }, []);

  const useF = overrideF ?? u.f;
  const deg = (t: number) => `${Math.round(useF ? t : ((t - 32) * 5) / 9)}°`;
  const day = wx ? wx.now.isDay : dayFallback;
  const cond = wx ? condition(wx.now.code, wx.now.isDay) : null;
  const today = wx?.days[0];
  const label = wx && cond && today
    ? `Weather in Ocala: ${deg(wx.now.temp)}, ${cond.name}. High ${deg(today.hi)}, low ${deg(today.lo)}. Click to switch to ${useF ? 'Celsius' : 'Fahrenheit'}.`
    : 'Weather in Ocala. Click to switch temperature units.';

  return (
    <button
      type="button"
      onClick={() => setOverrideF(!useF)}
      className={`${s.tile} ${s.weather}`}
      aria-label={label}
      style={{ background: skyOf(cond?.kind ?? 'clear', day) }}
    >
      <span className={s.weatherCity} aria-hidden="true">
        Ocala
        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M21 3 3 10.5l7.4 2.1L12.5 20z" /></svg>
      </span>
      <span className={s.weatherTemp} aria-hidden="true">{wx ? deg(wx.now.temp) : '--°'}</span>
      <span className={s.weatherFoot} aria-hidden="true">
        {wx && <WeatherIcon code={wx.now.code} day={wx.now.isDay} size={22} />}
        <span>{cond?.name ?? (failed ? 'Unavailable' : '')}</span>
        {today && <span>H:{deg(today.hi)} L:{deg(today.lo)}</span>}
      </span>
    </button>
  );
}
