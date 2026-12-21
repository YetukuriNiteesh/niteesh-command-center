import type { Metadata } from 'next';
import './globals.css';
import { CommandStoreProvider } from '@/lib/store/useCommandStore';

export const metadata: Metadata = {
  title: 'Niteesh Command Center',
  description:
    'Personal productivity operating system for studies, daily schedules, exams, coding practice, habits, and long-term goals.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col selection:bg-red-600/30 selection:text-red-200">
        <CommandStoreProvider>{children}</CommandStoreProvider>
      </body>
    </html>
  );
}
