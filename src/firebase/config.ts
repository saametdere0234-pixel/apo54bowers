import { initializeApp, getApps, getApp } from "firebase/app";
import { getDatabase } from "firebase/database";

// Ekran görüntünden eksik kısımları tamamlayarak oluşturduğum config objesi
export const firebaseConfig = {
  apiKey: "AIzaSyBdJKsiBeJcADg_xbZ9KpRBLGMGfYEPnvI",
  authDomain: "studio-3262291216-4a495.firebaseapp.com",
  databaseURL: "https://studio-3262291216-4a495-default-rtdb.firebaseio.com",
  projectId: "studio-3262291216-4a495",
  storageBucket: "studio-3262291216-4a495.firebasestorage.app",
  messagingSenderId: "587821173783",
  appId: "1:587821173783:web:9eda17f364240ae0976052"
};

// Next.js'in hızlı yenileme (Fast Refresh) yaparken çakışmasını önleyen güvenli başlatma
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Oyun içi anlık veri işlemleri için database'i export ediyoruz
const database = getDatabase(app);

export { app, database };
