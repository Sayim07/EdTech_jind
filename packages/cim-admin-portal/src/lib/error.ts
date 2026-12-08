import { toast } from 'sonner';

export const handleError = (err: Error | unknown) => {
  // @ts-ignore
  const errorMessage = err?.message || 'Some error occured';
  toast.error(errorMessage);
};

export const handleSuccess = (message: string) => {
  toast.success(`Successfully ${message}`);
};
