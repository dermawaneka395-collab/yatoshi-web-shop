'use client';
// Google Analytics. Hanya dipasang bila admin mengisi ID (G-XXXXXXX) di Panel admin → Situs.
import { useEffect } from 'react';
import { useSitus } from '../lib/situs';

export default function Analitik() {
  const s = useSitus();
  const id = s && s.gaId;
  useEffect(() => {
    if (!id || document.getElementById('ga-script')) return;
    const skrip = document.createElement('script');
    skrip.id = 'ga-script';
    skrip.async = true;
    skrip.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(skrip);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id);
  }, [id]);
  return null;
}
