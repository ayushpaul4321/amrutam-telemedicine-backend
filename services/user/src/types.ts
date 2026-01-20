import { User, Doctor } from '@amrutam/types';

// Extended user profile interface
export interface UserProfile extends User {
  firstName?: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: Date;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  profilePicture?: string;
}

// Extended doctor profile interface
export interface DoctorProfile extends Doctor {
  firstName: string;
  lastName: string;
  phone: string;
  profilePicture?: string;
  bio?: string;
  education: Education[];
  certifications: Certification[];
  languages: string[];
  availableHours?: {
    dayOfWeek: number; // 0-6 (Sunday-Saturday)
    startTime: string; // HH:MM format
    endTime: string;   // HH:MM format
  }[];
  rating?: number;
  totalConsultations?: number;
}

export interface Education {
  id: string;
  degree: string;
  institution: string;
  year: number;
  verified: boolean;
}

export interface Certification {
  id: string;
  name: string;
  issuingOrganization: string;
  issueDate: Date;
  expiryDate?: Date;
  verified: boolean;
  documentUrl?: string;
}

// Request/Response interfaces
export interface CreateUserRequest {
  email: string;
  password: string;
  role: User['role'];
  firstName?: string;
  lastName?: string;
  phone?: string;
}

export interface UpdateUserProfileRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: Date;
  gender?: 'MALE' | 'FEMALE' | 'OTHER';
  address?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
}

export interface CreateDoctorProfileRequest {
  userId: string;
  firstName: string;
  lastName: string;
  phone: string;
  specialization: string;
  licenseId: string;
  consultationFee: number;
  experience: number;
  bio?: string;
  education: Omit<Education, 'id' | 'verified'>[];
  certifications: Omit<Certification, 'id' | 'verified'>[];
  languages: string[];
}

export interface UpdateDoctorProfileRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  specialization?: string;
  consultationFee?: number;
  experience?: number;
  bio?: string;
  languages?: string[];
}

export interface DoctorSearchQuery {
  specialization?: string;
  minExperience?: number;
  maxConsultationFee?: number;
  languages?: string[];
  rating?: number;
  location?: {
    city?: string;
    state?: string;
  };
  page?: number;
  limit?: number;
  sortBy?: 'rating' | 'experience' | 'consultationFee' | 'name';
  sortOrder?: 'asc' | 'desc';
}

export interface UserSearchQuery {
  role?: User['role'];
  email?: string;
  name?: string;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'email' | 'name';
  sortOrder?: 'asc' | 'desc';
}

// Specialization constants
export const MEDICAL_SPECIALIZATIONS = [
  'General Medicine',
  'Cardiology',
  'Dermatology',
  'Endocrinology',
  'Gastroenterology',
  'Neurology',
  'Oncology',
  'Orthopedics',
  'Pediatrics',
  'Psychiatry',
  'Pulmonology',
  'Radiology',
  'Urology',
  'Gynecology',
  'Ophthalmology',
  'ENT',
  'Anesthesiology',
  'Emergency Medicine',
  'Family Medicine',
  'Internal Medicine'
] as const;

export type MedicalSpecialization = typeof MEDICAL_SPECIALIZATIONS[number];

// Language constants
export const SUPPORTED_LANGUAGES = [
  'English',
  'Hindi',
  'Bengali',
  'Telugu',
  'Marathi',
  'Tamil',
  'Gujarati',
  'Urdu',
  'Kannada',
  'Odia',
  'Malayalam',
  'Punjabi',
  'Assamese'
] as const;

export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];