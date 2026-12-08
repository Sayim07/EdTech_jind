import { deleteObject, getBytes, getDownloadURL, ref, storage, uploadBytes } from 'cim-cloud';

export async function getStorage() {
  return { storage, ref, uploadBytes, getDownloadURL, getBytes, deleteObject };
}
