import Joi from 'joi';
import { MEDICAL_SPECIALIZATIONS, SUPPORTED_LANGUAGES } from './types';

// User validation schemas
export const createUserSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().min(8).required(),
  role: Joi.string().valid('PATIENT', 'DOCTOR', 'ADMIN').required(),
  firstName: Joi.string().min(2).max(50).optional(),
  lastName: Joi.string().min(2).max(50).optional(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional()
});

export const updateUserProfileSchema = Joi.object({
  firstName: Joi.string().min(2).max(50).optional(),
  lastName: Joi.string().min(2).max(50).optional(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
  dateOfBirth: Joi.date().max('now').optional(),
  gender: Joi.string().valid('MALE', 'FEMALE', 'OTHER').optional(),
  address: Joi.object({
    street: Joi.string().required(),
    city: Joi.string().required(),
    state: Joi.string().required(),
    zipCode: Joi.string().required(),
    country: Joi.string().required()
  }).optional()
});

// Doctor validation schemas
export const createDoctorProfileSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  firstName: Joi.string().min(2).max(50).required(),
  lastName: Joi.string().min(2).max(50).required(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).required(),
  specialization: Joi.string().valid(...MEDICAL_SPECIALIZATIONS).required(),
  licenseId: Joi.string().min(5).max(50).required(),
  consultationFee: Joi.number().min(0).max(10000).required(),
  experience: Joi.number().min(0).max(50).required(),
  bio: Joi.string().max(1000).optional(),
  education: Joi.array().items(
    Joi.object({
      degree: Joi.string().required(),
      institution: Joi.string().required(),
      year: Joi.number().min(1950).max(new Date().getFullYear()).required()
    })
  ).min(1).required(),
  certifications: Joi.array().items(
    Joi.object({
      name: Joi.string().required(),
      issuingOrganization: Joi.string().required(),
      issueDate: Joi.date().required(),
      expiryDate: Joi.date().greater(Joi.ref('issueDate')).optional()
    })
  ).optional(),
  languages: Joi.array().items(
    Joi.string().valid(...SUPPORTED_LANGUAGES)
  ).min(1).required()
});

export const updateDoctorProfileSchema = Joi.object({
  firstName: Joi.string().min(2).max(50).optional(),
  lastName: Joi.string().min(2).max(50).optional(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{1,14}$/).optional(),
  specialization: Joi.string().valid(...MEDICAL_SPECIALIZATIONS).optional(),
  consultationFee: Joi.number().min(0).max(10000).optional(),
  experience: Joi.number().min(0).max(50).optional(),
  bio: Joi.string().max(1000).optional(),
  languages: Joi.array().items(
    Joi.string().valid(...SUPPORTED_LANGUAGES)
  ).min(1).optional()
});

// Search validation schemas
export const doctorSearchSchema = Joi.object({
  specialization: Joi.string().valid(...MEDICAL_SPECIALIZATIONS).optional(),
  minExperience: Joi.number().min(0).optional(),
  maxConsultationFee: Joi.number().min(0).optional(),
  languages: Joi.array().items(
    Joi.string().valid(...SUPPORTED_LANGUAGES)
  ).optional(),
  rating: Joi.number().min(0).max(5).optional(),
  location: Joi.object({
    city: Joi.string().optional(),
    state: Joi.string().optional()
  }).optional(),
  page: Joi.number().min(1).default(1),
  limit: Joi.number().min(1).max(100).default(20),
  sortBy: Joi.string().valid('rating', 'experience', 'consultationFee', 'name').default('rating'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc')
});

export const userSearchSchema = Joi.object({
  role: Joi.string().valid('PATIENT', 'DOCTOR', 'ADMIN').optional(),
  email: Joi.string().email().optional(),
  name: Joi.string().optional(),
  page: Joi.number().min(1).default(1),
  limit: Joi.number().min(1).max(100).default(20),
  sortBy: Joi.string().valid('createdAt', 'email', 'name').default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc')
});

// License validation schema
export const licenseVerificationSchema = Joi.object({
  licenseId: Joi.string().required(),
  verificationStatus: Joi.string().valid('PENDING', 'VERIFIED', 'REJECTED').required(),
  verificationNotes: Joi.string().max(500).optional()
});

// UUID validation
export const uuidSchema = Joi.string().uuid().required();