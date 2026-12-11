'use client';
import { useAkun } from '../lib/situs';

export default function Sapaan() {
  const [user] = useAkun();
  if (!user) return null;
  return <p className="sapaan">Halo <strong>{user.name}</strong>, selamat datang di Yatoshi shop id 👋</p>;
}
