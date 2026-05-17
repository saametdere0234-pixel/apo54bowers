
/**
 * Legacy entry point for Firebase instances.
 * Preferred usage is via hooks: useFirestore(), useAuth() from `@/firebase`.
 */
import { initializeFirebase } from '@/firebase';

const { firestore, auth } = initializeFirebase();

// Exported for backward compatibility with components using the legacy 'db' import
export const db = firestore;
export { auth };
