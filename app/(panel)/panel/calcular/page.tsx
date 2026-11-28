import { Suspense } from 'react';
import { Calculadora } from '@/components/panel/Calculadora.tsx';

export default function Page() {
  return <Suspense><Calculadora /></Suspense>;
}
