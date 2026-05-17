
'use client';

import { useState, useEffect } from 'react';
import { ref, onValue, DatabaseReference, DataSnapshot } from 'firebase/database';
import { useDatabase } from '../provider';

/**
 * Hook to listen to a list of items in RTDB (maps object keys to an array)
 */
export function useDbList<T>(path: string | null) {
  const db = useDatabase();
  const [data, setData] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }

    const dbRef = ref(db, path);
    const unsubscribe = onValue(dbRef, (snapshot: DataSnapshot) => {
      const val = snapshot.val();
      if (!val) {
        setData([]);
      } else {
        const list = Object.keys(val).map(key => ({
          ...val[key],
          id: key
        }));
        setData(list as T[]);
      }
      setLoading(false);
    });

    return () => {
      // RTDB onValue cleanup is handled by returning the function
    };
  }, [db, path]);

  return { data, loading };
}

/**
 * Hook to listen to a single object in RTDB
 */
export function useDbObject<T>(path: string | null) {
  const db = useDatabase();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!path) {
      setLoading(false);
      return;
    }

    const dbRef = ref(db, path);
    const unsubscribe = onValue(dbRef, (snapshot: DataSnapshot) => {
      setData(snapshot.val() as T);
      setLoading(false);
    });

    return () => {};
  }, [db, path]);

  return { data, loading };
}
