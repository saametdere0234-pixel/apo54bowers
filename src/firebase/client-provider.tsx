
'use client';

import React, { useMemo } from 'react';
import { initializeFirebase, FirebaseProvider } from './index';
import { FirebaseErrorListener } from '@/components/FirebaseErrorListener';

export function FirebaseClientProvider({ children }: { children: React.ReactNode }) {
  const { app, firestore, auth, database } = useMemo(() => initializeFirebase(), []);

  return (
    <FirebaseProvider app={app} firestore={firestore} auth={auth} database={database}>
      <FirebaseErrorListener />
      {children}
    </FirebaseProvider>
  );
}
