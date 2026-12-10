import { auth } from './firebase.js';
import { setPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
// Keep the user signed in across tabs and browser restarts on this device.
export const ready = setPersistence(auth, browserLocalPersistence);
export const service = {
  observe: callback => onAuthStateChanged(auth, callback),
  login: (email, password) => signInWithEmailAndPassword(auth, email, password),
  async reset(email) {
    try { await sendPasswordResetEmail(auth, email); }
    catch (error) { if (!['auth/user-not-found', 'auth/invalid-email'].includes(error.code)) throw error; }
  },
  logout: () => signOut(auth)
};
