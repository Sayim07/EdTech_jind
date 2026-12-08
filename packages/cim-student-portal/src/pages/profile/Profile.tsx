import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserCircle } from 'lucide-react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';

import { CimLoader, Button, Checkbox, Input, Label } from 'cim-atoms';
import { setUserProfileMutation } from '@/hooks/mutations/setUserProfileMutation';
import { useUserProfile } from '@/hooks/useUserProfile';
import { useAuthStore } from '@/store/auth';
import { TARGET_EXAMS } from '@/types/exams';
import { profileSchema } from '@/types/formSchema';

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function Profile() {
  const { user, loading: authLoading } = useAuthStore();
  const { data: profile, isLoading: profileLoading } = useUserProfile();
  const { mutateAsync: saveProfile, isPending } = setUserProfileMutation();

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hydratedUserId = useRef<string | null>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      school: '',
      dateOfBirth: '',
      photoURL: '',
      targetExams: [],
    },
  });

  // Hydrate once per user when profile query settles — avoid resetting on every user object change
  useEffect(() => {
    if (!user || profileLoading) return;
    if (hydratedUserId.current === user.id) return;

    form.reset({
      name: profile?.name || user.name || '',
      school: profile?.school || '',
      dateOfBirth: profile?.dateOfBirth || '',
      photoURL: profile?.photoURL || user.photoURL || '',
      targetExams: profile?.targetExams || [],
    });
    setPreviewUrl(profile?.photoURL || user.photoURL || '');
    setPhotoFile(null);
    hydratedUserId.current = user.id;
  }, [user, profile, profileLoading, form]);

  useEffect(() => {
    if (!user) hydratedUserId.current = null;
  }, [user]);

  useEffect(() => {
    if (!photoFile) return;

    const objectUrl = URL.createObjectURL(photoFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [photoFile]);

  const onSubmit = async (values: ProfileFormValues) => {
    try {
      const result = await saveProfile({
        ...values,
        photoFile,
      });
      setPhotoFile(null);
      if (result.photoURL) {
        setPreviewUrl(result.photoURL);
        form.setValue('photoURL', result.photoURL);
      }
    } catch {
      // Error toast handled by mutation onError
    }
  };

  const onInvalid = (
    formErrors: Record<string, { message?: string } | undefined>,
  ) => {
    const message =
      formErrors.name?.message ||
      formErrors.targetExams?.message ||
      'Please fix the highlighted fields';
    toast.error(String(message));
  };

  if (authLoading) return <CimLoader fullPage />;

  if (!user) {
    return (
      <div className="mt-4 max-w-6xl mx-auto pb-10">
        <h1 className="text-xl font-bold mb-2">Profile</h1>
        <p className="text-sm text-muted-foreground mb-4">
          Sign in to view and edit your profile.
        </p>
        <Button asChild>
          <Link to="/login">Login</Link>
        </Button>
      </div>
    );
  }

  if (profileLoading) return <CimLoader fullPage />;

  return (
    <div className="mt-4 max-w-xl mx-auto pb-10">
      <div className="mb-6">
        <h1 className="text-xl font-bold">Profile</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Update your personal details and target exams
        </p>
      </div>

      <form
        onSubmit={form.handleSubmit(onSubmit, onInvalid)}
        className="space-y-5"
      >
        <div className="flex items-center gap-4">
          <button
            type="button"
            className="relative h-20 w-20 rounded-full overflow-hidden border bg-muted shrink-0"
            onClick={() => fileInputRef.current?.click()}
            aria-label="Change profile picture"
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Profile"
                className="h-full w-full object-cover"
              />
            ) : (
              <UserCircle className="h-full w-full text-muted-foreground p-2" />
            )}
          </button>
          <div>
            <Label>Profile picture</Label>
            <p className="text-xs text-muted-foreground mb-2">
              Click the photo to upload a new image
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose image
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                setPhotoFile(file);
              }}
            />
          </div>
        </div>

        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Input
              {...field}
              id="name"
              label="Name"
              error={fieldState.error?.message}
            />
          )}
        />

        <Controller
          name="school"
          control={form.control}
          render={({ field, fieldState }) => (
            <Input
              {...field}
              value={field.value ?? ''}
              id="school"
              label="School / College"
              error={fieldState.error?.message}
            />
          )}
        />

        <Controller
          name="dateOfBirth"
          control={form.control}
          render={({ field, fieldState }) => (
            <Input
              {...field}
              value={field.value ?? ''}
              id="dateOfBirth"
              type="date"
              label="Date of birth"
              error={fieldState.error?.message}
            />
          )}
        />

        <div>
          <Label className="mb-2 block">Target exams</Label>
          <p className="text-xs text-muted-foreground mb-3">
            Select all exams you are preparing for
          </p>
          <Controller
            name="targetExams"
            control={form.control}
            render={({ field, fieldState }) => (
              <>
                <div className="space-y-2">
                  {TARGET_EXAMS.map((exam) => {
                    const checked = field.value?.includes(exam) ?? false;
                    return (
                      <label
                        key={exam}
                        className="flex items-center gap-2 cursor-pointer"
                      >
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(value) => {
                            const current = field.value ?? [];
                            const next = value
                              ? [...current, exam]
                              : current.filter((item) => item !== exam);
                            field.onChange(next);
                          }}
                        />
                        <span className="text-sm">{exam}</span>
                      </label>
                    );
                  })}
                </div>
                {fieldState.error && (
                  <div className="text-red-500 text-sm mt-1">
                    {fieldState.error.message}
                  </div>
                )}
              </>
            )}
          />
        </div>

        <Button type="submit" disabled={isPending} className="w-full sm:w-auto">
          {isPending ? 'Saving...' : 'Save profile'}
        </Button>
      </form>
    </div>
  );
}
