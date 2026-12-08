import * as cloud from 'cim-cloud';

export async function getAuthClient() {
  const { auth, onAuthStateChanged, signInWithEmailAndPassword, createAccount, sendPasswordResetEmail, confirmPasswordReset, updateProfile, signOut } = cloud;
  return { auth, onAuthStateChanged, signInWithEmailAndPassword, createAccount, sendPasswordResetEmail, confirmPasswordReset, updateProfile, signOut };
}
