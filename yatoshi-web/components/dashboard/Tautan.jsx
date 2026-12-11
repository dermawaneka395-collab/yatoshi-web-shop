'use client';
// Tautan yang aman untuk URL dari API: rute internal lewat next/link,
// URL lama prototipe dipetakan ke rute Next.js, sisanya anchor biasa.
import Link from 'next/link';
import { petaTautan } from './fungsi.js';

export default function Tautan({ href, children, ...sisa }) {
  const tujuan = petaTautan(href);
  if (tujuan.startsWith('/')) {
    return <Link href={tujuan} {...sisa}>{children}</Link>;
  }
  return <a href={tujuan} {...sisa}>{children}</a>;
}
