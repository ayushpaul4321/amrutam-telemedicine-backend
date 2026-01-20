import { Pool, PoolClient } from 'pg';
import { Doctor } from '@amrutam/types';
import { DatabaseError, NotFoundError, ConflictError, uuid } from '@amrutam/utils';
import { 
  DoctorProfile, 
  CreateDoctorProfileRequest, 
  UpdateDoctorProfileRequest, 
  DoctorSearchQuery,
  Education,
  Certification
} from '../types';

export class DoctorRepository {
  constructor(private pool: Pool) {}

  async createDoctorProfile(doctorData: CreateDoctorProfileRequest): Promise<DoctorProfile> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Check if doctor profile already exists for this user
      const existingDoctor = await client.query(
        'SELECT user_id FROM doctors WHERE user_id = $1',
        [doctorData.userId]
      );

      if (existingDoctor.rows.length > 0) {
        throw new ConflictError('Doctor profile already exists for this user');
      }

      // Check if license ID is already in use
      const existingLicense = await client.query(
        'SELECT user_id FROM doctors WHERE license_id = $1',
        [doctorData.licenseId]
      );

      if (existingLicense.rows.length > 0) {
        throw new ConflictError('License ID is already in use');
      }

      const now = new Date();

      // Insert doctor record
      await client.query(
        `INSERT INTO doctors (user_id, specialization, license_id, verification_status, 
                             consultation_fee, experience, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          doctorData.userId,
          doctorData.specialization,
          doctorData.licenseId,
          'PENDING',
          doctorData.consultationFee,
          doctorData.experience,
          now,
          now
        ]
      );

      // Insert doctor profile
      await client.query(
        `INSERT INTO doctor_profiles (user_id, first_name, last_name, phone, bio, 
                                     languages, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          doctorData.userId,
          doctorData.firstName,
          doctorData.lastName,
          doctorData.phone,
          doctorData.bio,
          JSON.stringify(doctorData.languages),
          now,
          now
        ]
      );

      // Insert education records
      for (const edu of doctorData.education) {
        const eduId = uuid();
        await client.query(
          `INSERT INTO doctor_education (id, user_id, degree, institution, year, verified, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [eduId, doctorData.userId, edu.degree, edu.institution, edu.year, false, now]
        );
      }

      // Insert certification records
      if (doctorData.certifications) {
        for (const cert of doctorData.certifications) {
          const certId = uuid();
          await client.query(
            `INSERT INTO doctor_certifications (id, user_id, name, issuing_organization, 
                                               issue_date, expiry_date, verified, created_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              certId,
              doctorData.userId,
              cert.name,
              cert.issuingOrganization,
              cert.issueDate,
              cert.expiryDate,
              false,
              now
            ]
          );
        }
      }

      await client.query('COMMIT');

      // Return the created doctor profile
      const profile = await this.getDoctorProfile(doctorData.userId);
      if (!profile) {
        throw new DatabaseError('Failed to retrieve created doctor profile');
      }

      return profile;
    } catch (error) {
      await client.query('ROLLBACK');
      if (error instanceof ConflictError) {
        throw error;
      }
      throw new DatabaseError('Failed to create doctor profile', error as Error);
    } finally {
      client.release();
    }
  }

  async getDoctorProfile(userId: string): Promise<DoctorProfile | null> {
    try {
      const result = await this.pool.query(
        `SELECT d.*, dp.first_name, dp.last_name, dp.phone, dp.bio, dp.languages,
                dp.profile_picture, dp.available_hours, dp.rating, dp.total_consultations
         FROM doctors d
         LEFT JOIN doctor_profiles dp ON d.user_id = dp.user_id
         WHERE d.user_id = $1`,
        [userId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];

      // Get education records
      const educationResult = await this.pool.query(
        'SELECT * FROM doctor_education WHERE user_id = $1 ORDER BY year DESC',
        [userId]
      );

      // Get certification records
      const certificationResult = await this.pool.query(
        'SELECT * FROM doctor_certifications WHERE user_id = $1 ORDER BY issue_date DESC',
        [userId]
      );

      const education: Education[] = educationResult.rows.map(edu => ({
        id: edu.id,
        degree: edu.degree,
        institution: edu.institution,
        year: edu.year,
        verified: edu.verified
      }));

      const certifications: Certification[] = certificationResult.rows.map(cert => ({
        id: cert.id,
        name: cert.name,
        issuingOrganization: cert.issuing_organization,
        issueDate: cert.issue_date,
        expiryDate: cert.expiry_date,
        verified: cert.verified,
        documentUrl: cert.document_url
      }));

      return {
        userId: row.user_id,
        specialization: row.specialization,
        licenseId: row.license_id,
        verificationStatus: row.verification_status,
        consultationFee: row.consultation_fee,
        experience: row.experience,
        firstName: row.first_name,
        lastName: row.last_name,
        phone: row.phone,
        profilePicture: row.profile_picture,
        bio: row.bio,
        education,
        certifications,
        languages: row.languages ? JSON.parse(row.languages) : [],
        availableHours: row.available_hours ? JSON.parse(row.available_hours) : [],
        rating: row.rating,
        totalConsultations: row.total_consultations
      };
    } catch (error) {
      throw new DatabaseError('Failed to get doctor profile', error as Error);
    }
  }

  async updateDoctorProfile(userId: string, profileData: UpdateDoctorProfileRequest): Promise<DoctorProfile> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const now = new Date();

      // Update doctor record
      const doctorUpdateFields: string[] = [];
      const doctorParams: any[] = [userId];
      let paramIndex = 2;

      if (profileData.specialization !== undefined) {
        doctorUpdateFields.push(`specialization = $${paramIndex}`);
        doctorParams.push(profileData.specialization);
        paramIndex++;
      }

      if (profileData.consultationFee !== undefined) {
        doctorUpdateFields.push(`consultation_fee = $${paramIndex}`);
        doctorParams.push(profileData.consultationFee);
        paramIndex++;
      }

      if (profileData.experience !== undefined) {
        doctorUpdateFields.push(`experience = $${paramIndex}`);
        doctorParams.push(profileData.experience);
        paramIndex++;
      }

      if (doctorUpdateFields.length > 0) {
        doctorUpdateFields.push(`updated_at = $${paramIndex}`);
        doctorParams.push(now);

        await client.query(
          `UPDATE doctors SET ${doctorUpdateFields.join(', ')} WHERE user_id = $1`,
          doctorParams
        );
      }

      // Update doctor profile
      const profileUpdateFields: string[] = [];
      const profileParams: any[] = [userId];
      paramIndex = 2;

      if (profileData.firstName !== undefined) {
        profileUpdateFields.push(`first_name = $${paramIndex}`);
        profileParams.push(profileData.firstName);
        paramIndex++;
      }

      if (profileData.lastName !== undefined) {
        profileUpdateFields.push(`last_name = $${paramIndex}`);
        profileParams.push(profileData.lastName);
        paramIndex++;
      }

      if (profileData.phone !== undefined) {
        profileUpdateFields.push(`phone = $${paramIndex}`);
        profileParams.push(profileData.phone);
        paramIndex++;
      }

      if (profileData.bio !== undefined) {
        profileUpdateFields.push(`bio = $${paramIndex}`);
        profileParams.push(profileData.bio);
        paramIndex++;
      }

      if (profileData.languages !== undefined) {
        profileUpdateFields.push(`languages = $${paramIndex}`);
        profileParams.push(JSON.stringify(profileData.languages));
        paramIndex++;
      }

      if (profileUpdateFields.length > 0) {
        profileUpdateFields.push(`updated_at = $${paramIndex}`);
        profileParams.push(now);

        await client.query(
          `UPDATE doctor_profiles SET ${profileUpdateFields.join(', ')} WHERE user_id = $1`,
          profileParams
        );
      }

      await client.query('COMMIT');

      // Return updated profile
      const updatedProfile = await this.getDoctorProfile(userId);
      if (!updatedProfile) {
        throw new NotFoundError('Doctor', userId);
      }

      return updatedProfile;
    } catch (error) {
      await client.query('ROLLBACK');
      throw new DatabaseError('Failed to update doctor profile', error as Error);
    } finally {
      client.release();
    }
  }

  async searchDoctors(query: DoctorSearchQuery): Promise<{ doctors: DoctorProfile[]; total: number }> {
    try {
      const { page = 1, limit = 20, sortBy = 'rating', sortOrder = 'desc' } = query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE d.verification_status = \'VERIFIED\'';
      const params: any[] = [];
      let paramIndex = 1;

      if (query.specialization) {
        whereClause += ` AND d.specialization = $${paramIndex}`;
        params.push(query.specialization);
        paramIndex++;
      }

      if (query.minExperience !== undefined) {
        whereClause += ` AND d.experience >= $${paramIndex}`;
        params.push(query.minExperience);
        paramIndex++;
      }

      if (query.maxConsultationFee !== undefined) {
        whereClause += ` AND d.consultation_fee <= $${paramIndex}`;
        params.push(query.maxConsultationFee);
        paramIndex++;
      }

      if (query.languages && query.languages.length > 0) {
        whereClause += ` AND dp.languages::jsonb ?| $${paramIndex}`;
        params.push(query.languages);
        paramIndex++;
      }

      if (query.rating !== undefined) {
        whereClause += ` AND dp.rating >= $${paramIndex}`;
        params.push(query.rating);
        paramIndex++;
      }

      // Map sortBy to actual column names
      let sortColumn: string;
      switch (sortBy) {
        case 'rating':
          sortColumn = 'dp.rating';
          break;
        case 'experience':
          sortColumn = 'd.experience';
          break;
        case 'consultationFee':
          sortColumn = 'd.consultation_fee';
          break;
        case 'name':
          sortColumn = 'dp.first_name';
          break;
        default:
          sortColumn = 'dp.rating';
      }

      const countQuery = `
        SELECT COUNT(*)
        FROM doctors d
        LEFT JOIN doctor_profiles dp ON d.user_id = dp.user_id
        ${whereClause}
      `;

      const dataQuery = `
        SELECT d.*, dp.first_name, dp.last_name, dp.phone, dp.bio, dp.languages,
               dp.profile_picture, dp.available_hours, dp.rating, dp.total_consultations
        FROM doctors d
        LEFT JOIN doctor_profiles dp ON d.user_id = dp.user_id
        ${whereClause}
        ORDER BY ${sortColumn} ${sortOrder.toUpperCase()}, dp.first_name ASC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      params.push(limit, offset);

      const [countResult, dataResult] = await Promise.all([
        this.pool.query(countQuery, params.slice(0, -2)),
        this.pool.query(dataQuery, params)
      ]);

      const doctors: DoctorProfile[] = [];

      for (const row of dataResult.rows) {
        // Get education and certifications for each doctor
        const [educationResult, certificationResult] = await Promise.all([
          this.pool.query(
            'SELECT * FROM doctor_education WHERE user_id = $1 ORDER BY year DESC',
            [row.user_id]
          ),
          this.pool.query(
            'SELECT * FROM doctor_certifications WHERE user_id = $1 ORDER BY issue_date DESC',
            [row.user_id]
          )
        ]);

        const education: Education[] = educationResult.rows.map(edu => ({
          id: edu.id,
          degree: edu.degree,
          institution: edu.institution,
          year: edu.year,
          verified: edu.verified
        }));

        const certifications: Certification[] = certificationResult.rows.map(cert => ({
          id: cert.id,
          name: cert.name,
          issuingOrganization: cert.issuing_organization,
          issueDate: cert.issue_date,
          expiryDate: cert.expiry_date,
          verified: cert.verified,
          documentUrl: cert.document_url
        }));

        doctors.push({
          userId: row.user_id,
          specialization: row.specialization,
          licenseId: row.license_id,
          verificationStatus: row.verification_status,
          consultationFee: row.consultation_fee,
          experience: row.experience,
          firstName: row.first_name,
          lastName: row.last_name,
          phone: row.phone,
          profilePicture: row.profile_picture,
          bio: row.bio,
          education,
          certifications,
          languages: row.languages ? JSON.parse(row.languages) : [],
          availableHours: row.available_hours ? JSON.parse(row.available_hours) : [],
          rating: row.rating,
          totalConsultations: row.total_consultations
        });
      }

      return {
        doctors,
        total: parseInt(countResult.rows[0].count)
      };
    } catch (error) {
      throw new DatabaseError('Failed to search doctors', error as Error);
    }
  }

  async updateDoctorVerificationStatus(
    userId: string, 
    status: 'PENDING' | 'VERIFIED' | 'REJECTED',
    notes?: string
  ): Promise<void> {
    try {
      await this.pool.query(
        `UPDATE doctors 
         SET verification_status = $1, verification_notes = $2, updated_at = $3 
         WHERE user_id = $4`,
        [status, notes, new Date(), userId]
      );
    } catch (error) {
      throw new DatabaseError('Failed to update doctor verification status', error as Error);
    }
  }

  async getDoctorsBySpecialization(specialization: string): Promise<DoctorProfile[]> {
    try {
      const result = await this.pool.query(
        `SELECT d.*, dp.first_name, dp.last_name, dp.phone, dp.bio, dp.languages,
                dp.profile_picture, dp.available_hours, dp.rating, dp.total_consultations
         FROM doctors d
         LEFT JOIN doctor_profiles dp ON d.user_id = dp.user_id
         WHERE d.specialization = $1 AND d.verification_status = 'VERIFIED'
         ORDER BY dp.rating DESC, dp.first_name ASC`,
        [specialization]
      );

      const doctors: DoctorProfile[] = [];

      for (const row of result.rows) {
        const [educationResult, certificationResult] = await Promise.all([
          this.pool.query(
            'SELECT * FROM doctor_education WHERE user_id = $1 ORDER BY year DESC',
            [row.user_id]
          ),
          this.pool.query(
            'SELECT * FROM doctor_certifications WHERE user_id = $1 ORDER BY issue_date DESC',
            [row.user_id]
          )
        ]);

        const education: Education[] = educationResult.rows.map(edu => ({
          id: edu.id,
          degree: edu.degree,
          institution: edu.institution,
          year: edu.year,
          verified: edu.verified
        }));

        const certifications: Certification[] = certificationResult.rows.map(cert => ({
          id: cert.id,
          name: cert.name,
          issuingOrganization: cert.issuing_organization,
          issueDate: cert.issue_date,
          expiryDate: cert.expiry_date,
          verified: cert.verified,
          documentUrl: cert.document_url
        }));

        doctors.push({
          userId: row.user_id,
          specialization: row.specialization,
          licenseId: row.license_id,
          verificationStatus: row.verification_status,
          consultationFee: row.consultation_fee,
          experience: row.experience,
          firstName: row.first_name,
          lastName: row.last_name,
          phone: row.phone,
          profilePicture: row.profile_picture,
          bio: row.bio,
          education,
          certifications,
          languages: row.languages ? JSON.parse(row.languages) : [],
          availableHours: row.available_hours ? JSON.parse(row.available_hours) : [],
          rating: row.rating,
          totalConsultations: row.total_consultations
        });
      }

      return doctors;
    } catch (error) {
      throw new DatabaseError('Failed to get doctors by specialization', error as Error);
    }
  }
}