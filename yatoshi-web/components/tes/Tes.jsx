'use client';
import { useEffect, useState } from 'react';
export default function Tes() {
  const [n, setN] = useState(0);
  useEffect(() => { document.documentElement.dataset.hidup = 'ya'; }, []);
  return <button id="tes-btn" onClick={() => setN(n + 1)}>klik {n}</button>;
}
