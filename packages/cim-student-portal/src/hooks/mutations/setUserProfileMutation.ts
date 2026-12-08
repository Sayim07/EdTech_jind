import { getDb } from '@/backend/db';
import { getStorage } from '@/backend/storage';
import { getAuthClient } from '@/backend/auth';
import { fileToCompressedDataUrl } from '@/helpers/imageHelpers';
import { handleError, handleSuccess } from '@/lib/error';
import { useAuthStore } from '@/store/auth';
import { useMutation, useQueryClient } from '@tanstack/react-query';

export interface ProfileFormValues {
  name: string;
  school?: string;
  dateOfBirth?: string;
  photoURL?: string;
  targetExams: string[];
}

export interface SetUserProfileInput extends ProfileFormValues {
  photoFile?: File | null;
}

function contentTypeForFile(file: File) {
  if (file.type && file.type.startsWith('image/')) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  return 'image/jpeg';
}

async function uploadProfilePhotoToStorage(file: File) {
  const { auth } = await getAuthClient();
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be logged in to upload a photo');
  }

  await currentUser.getIdToken(true);

  const { storage, ref, uploadBytes, getDownloadURL } = await getStorage();
  const extension =
    file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') ||
    'jpg';
  const path = `profiles/${currentUser.uid}/avatar.${extension}`;
  const storageRef = ref(storage, path);

  await uploadBytes(storageRef, file, {
    contentType: contentTypeForFile(file),
    cacheControl: 'public,max-age=3600',
  });

  const url = await getDownloadURL(storageRef);
  return `${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`;
}

async function resolvePhotoURL(file: File): Promise<string> {
  try {
    return await uploadProfilePhotoToStorage(file);
  } catch {
    // Storage rules/billing/App Check can block uploads; fall back to Firestore-safe data URL
    return fileToCompressedDataUrl(file);
  }
}

export function setUserProfileMutation() {
  const queryClient = useQueryClient();
  const updateUser = useAuthStore((state) => state.updateUser);

  return useMutation({
    mutationKey: ['set_user_profile'],
    mutationFn: async (data: SetUserProfileInput) => {
      const user = useAuthStore.getState().user;
      if (!user) throw new Error('You must be logged in to update your profile');

      let photoURL = data.photoURL ?? '';

      if (data.photoFile) {
        photoURL = await resolvePhotoURL(data.photoFile);
      }

      const { database, doc, setDoc, getDoc } = await getDb();
      const userDoc = doc(database, 'users', user.id);
      const existing = await getDoc(userDoc);
      const now = Date.now();

      const payload = {
        name: data.name,
        school: data.school ?? '',
        dateOfBirth: data.dateOfBirth ?? '',
        photoURL,
        targetExams: data.targetExams,
        email: user.email,
        updatedAt: now,
        ...(existing.exists() ? {} : { createdAt: now }),
      };

      await setDoc(userDoc, payload, { merge: true });

      return { ...payload, id: user.id };
    },
    onSuccess: (result) => {
      updateUser({ name: result.name, photoURL: result.photoURL });
      queryClient.invalidateQueries({ queryKey: ['user_profile', result.id] });
      handleSuccess('updated profile');
    },
    onError: (err) => {
      handleError(err);
    },
  });
}
