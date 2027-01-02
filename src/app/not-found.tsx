import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '../components/SiteHeader';

export const metadata: Metadata = { title: 'Page not found · Car Dissect', robots: { index: false } };

export default function NotFound() {
  return (
    <div className="pointer-events-auto flex min-h-screen flex-col bg-background text-ivory">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-center px-5 py-20 sm:px-8 lg:px-12">
        <h1 className="font-serif text-[56px] leading-[0.9] tracking-[-0.02em] lg:text-[120px]">No car <em className="italic">at this address</em></h1>
        <p className="mt-7 max-w-md text-[17px] leading-[1.65] text-ivory/80">The page may have moved, or the address may have a letter out of place. All sixty cars are in the garage.</p>
        <Link href="/garage" className="mt-8 inline-flex min-h-[52px] items-center self-start bg-ivory px-7 text-[15px] font-medium text-background transition-opacity hover:opacity-90">Open the garage</Link>
      </main>
    </div>
  );
}
