
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';
import { getDatabase, Database } from 'firebase/database';
import { firebaseConfig } from './config';

/**
 * Initializes Firebase services if they haven't been initialized yet.
 * Returns the app, firestore, auth, and database instances.
 */
export function initializeFirebase(): { 
  app: FirebaseApp; 
  firestore: Firestore; 
  auth: Auth;
  database: Database;
} {
  const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
  const firestore = getFirestore(app);
  const auth = getAuth(app);
  const database = getDatabase(app);
  return { app, firestore, auth, database };
}

export * from './provider';
export * from './firestore/use-collection';
export * from './firestore/use-doc';
export * from './auth/use-user';
export * from './database/use-db';
