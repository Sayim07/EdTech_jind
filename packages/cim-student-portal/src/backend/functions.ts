import { functions, httpsCallable } from 'cim-cloud';

export async function getFunctions() {
  return { functions, httpsCallable };
}
