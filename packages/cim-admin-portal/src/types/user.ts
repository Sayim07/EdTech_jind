export interface User {
  id: string;
  name?: string;
  email: string;
  role: string;
  areas?: string[] | null;
  photoURL?: string;
  school?: string;
  dateOfBirth?: string;
  targetExams?: string[];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  photoURL?: string;
  school?: string;
  dateOfBirth?: string;
  targetExams: string[];
  updatedAt?: number;
  createdAt?: number;
}
