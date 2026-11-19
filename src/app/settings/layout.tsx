import * as React from 'react';

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full pb-12">
      {children}
    </div>
  );
}
