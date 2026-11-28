import { Suspense } from 'react';
import { Editor } from '@/components/panel/Editor.tsx';

export default function Page() {
  return <Suspense><Editor /></Suspense>;
}
