'use client';
// Bootstrap kecil untuk beranda: meniru dua skrip inline di kepala
// prototype/index.html (kelas animasi masuk dan penanda motion).
import { useEffect } from 'react';

export default function Bootstrap() {
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.ground = 'sand';
    el.classList.add('m-enter');
    el.classList.add('mo-js');
    const t1 = setTimeout(() => el.classList.add('m-enter-done'), 700);
    const t2 = setTimeout(() => el.classList.add('mo-safe'), 2500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      delete el.dataset.ground;
      el.classList.remove('m-enter', 'm-enter-done', 'mo-js', 'mo-safe');
    };
  }, []);
  return null;
}
