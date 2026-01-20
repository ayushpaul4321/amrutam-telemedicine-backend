import { Pool, PoolClient } from 'pg';
import { User } from '@amrutam/types';
import { DatabaseError, NotFoundError, ConflictError, uuid } from '@amrutam/utils';
import { UserProfile, CreateUserRequest, UpdateUserProfileRequest, UserSearchQuery } from '../types';

export class UserRepository {
  constructor(private pool: Pool) {}

  async createUser(userData: CreateUserRequest): Promise<User> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Check if user already exists
      const existingUser = await client.query(
        'SELECT id FROM users WHERE email = $1',
        [userData.email]
      );

      if (existingUser.rows.length > 0) {
        throw new ConflictError('User with this email already exists');
      }

      const userId = uuid();
      const now = new Date();

      // Insert user
      const userResult = await client.query(
        `INSERT INTO users (id, email, role, mfa_enabled, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [userId, userData.email, userData.role, false, now, now]
      );

      // Insert user profile if additional data provided
      if (userData.firstName || userData.lastName || userData.phone) {
        await client.query(
          `INSERT INTO user_profiles (user_id, first_name, last_name, phone, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [userId, userData.firstName, userData.lastName, userData.phone, now, now]
        );
      }

      await client.query('COMMIT');

      return {
        id: userResult.rows[0].id,
        email: userResult.rows[0].email,
        role: userResult.rows[0].role,
        mfaEnabled: userResult.rows[0].mfa_enabled,
        createdAt: userResult.rows[0].created_at,
        updatedAt: userResult.rows[0].updated_at
      };
    } catch (error) {
      await client.query('ROLLBACK');
      if (error instanceof ConflictError) {
        throw error;
      }
      throw new DatabaseError('Failed to create user', error as Error);
    } finally {
      client.release();
    }
  }

  async getUserById(userId: string): Promise<User | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM users WHERE id = $1',
        [userId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const user = result.rows[0];
      return {
        id: user.id,
        email: user.email,
        role: user.role,
        mfaEnabled: user.mfa_enabled,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      };
    } catch (error) {
      throw new DatabaseError('Failed to get user', error as Error);
    }
  }

  async getUserByEmail(email: string): Promise<User | null> {
    try {
      const result = await this.pool.query(
        'SELECT * FROM users WHERE email = $1',
        [email]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const user = result.rows[0];
      return {
        id: user.id,
        email: user.email,
        role: user.role,
        mfaEnabled: user.mfa_enabled,
        createdAt: user.created_at,
        updatedAt: user.updated_at
      };
    } catch (error) {
      throw new DatabaseError('Failed to get user by email', error as Error);
    }
  }

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      const result = await this.pool.query(
        `SELECT u.*, up.first_name, up.last_name, up.phone, up.date_of_birth, 
                up.gender, up.address, up.profile_picture
         FROM users u
         LEFT JOIN user_profiles up ON u.id = up.user_id
         WHERE u.id = $1`,
        [userId]
      );

      if (result.rows.length === 0) {
        return null;
      }

      const row = result.rows[0];
      return {
        id: row.id,
        email: row.email,
        role: row.role,
        mfaEnabled: row.mfa_enabled,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        firstName: row.first_name,
        lastName: row.last_name,
        phone: row.phone,
        dateOfBirth: row.date_of_birth,
        gender: row.gender,
        address: row.address,
        profilePicture: row.profile_picture
      };
    } catch (error) {
      throw new DatabaseError('Failed to get user profile', error as Error);
    }
  }

  async updateUserProfile(userId: string, profileData: UpdateUserProfileRequest): Promise<UserProfile> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Update user's updated_at timestamp
      await client.query(
        'UPDATE users SET updated_at = $1 WHERE id = $2',
        [new Date(), userId]
      );

      // Upsert user profile
      const result = await client.query(
        `INSERT INTO user_profiles (user_id, first_name, last_name, phone, date_of_birth, gender, address, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (user_id) DO UPDATE SET
           first_name = COALESCE($2, user_profiles.first_name),
           last_name = COALESCE($3, user_profiles.last_name),
           phone = COALESCE($4, user_profiles.phone),
           date_of_birth = COALESCE($5, user_profiles.date_of_birth),
           gender = COALESCE($6, user_profiles.gender),
           address = COALESCE($7, user_profiles.address),
           updated_at = $8
         RETURNING *`,
        [
          userId,
          profileData.firstName,
          profileData.lastName,
          profileData.phone,
          profileData.dateOfBirth,
          profileData.gender,
          profileData.address ? JSON.stringify(profileData.address) : null,
          new Date()
        ]
      );

      await client.query('COMMIT');

      // Get updated user profile
      const updatedProfile = await this.getUserProfile(userId);
      if (!updatedProfile) {
        throw new NotFoundError('User', userId);
      }

      return updatedProfile;
    } catch (error) {
      await client.query('ROLLBACK');
      throw new DatabaseError('Failed to update user profile', error as Error);
    } finally {
      client.release();
    }
  }

  async searchUsers(query: UserSearchQuery): Promise<{ users: UserProfile[]; total: number }> {
    try {
      const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = query;
      const offset = (page - 1) * limit;

      let whereClause = 'WHERE 1=1';
      const params: any[] = [];
      let paramIndex = 1;

      if (query.role) {
        whereClause += ` AND u.role = $${paramIndex}`;
        params.push(query.role);
        paramIndex++;
      }

      if (query.email) {
        whereClause += ` AND u.email ILIKE $${paramIndex}`;
        params.push(`%${query.email}%`);
        paramIndex++;
      }

      if (query.name) {
        whereClause += ` AND (up.first_name ILIKE $${paramIndex} OR up.last_name ILIKE $${paramIndex})`;
        params.push(`%${query.name}%`);
        paramIndex++;
      }

      // Map sortBy to actual column names
      const sortColumn = sortBy === 'name' ? 'up.first_name' : `u.${sortBy === 'createdAt' ? 'created_at' : sortBy}`;

      const countQuery = `
        SELECT COUNT(*)
        FROM users u
        LEFT JOIN user_profiles up ON u.id = up.user_id
        ${whereClause}
      `;

      const dataQuery = `
        SELECT u.*, up.first_name, up.last_name, up.phone, up.date_of_birth, 
               up.gender, up.address, up.profile_picture
        FROM users u
        LEFT JOIN user_profiles up ON u.id = up.user_id
        ${whereClause}
        ORDER BY ${sortColumn} ${sortOrder.toUpperCase()}
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      params.push(limit, offset);

      const [countResult, dataResult] = await Promise.all([
        this.pool.query(countQuery, params.slice(0, -2)),
        this.pool.query(dataQuery, params)
      ]);

      const users = dataResult.rows.map(row => ({
        id: row.id,
        email: row.email,
        role: row.role,
        mfaEnabled: row.mfa_enabled,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
        firstName: row.first_name,
        lastName: row.last_name,
        phone: row.phone,
        dateOfBirth: row.date_of_birth,
        gender: row.gender,
        address: row.address,
        profilePicture: row.profile_picture
      }));

      return {
        users,
        total: parseInt(countResult.rows[0].count)
      };
    } catch (error) {
      throw new DatabaseError('Failed to search users', error as Error);
    }
  }

  async deleteUser(userId: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      // Check if user exists
      const user = await this.getUserById(userId);
      if (!user) {
        throw new NotFoundError('User', userId);
      }

      // Delete user profile first (due to foreign key constraint)
      await client.query('DELETE FROM user_profiles WHERE user_id = $1', [userId]);
      
      // Delete user
      await client.query('DELETE FROM users WHERE id = $1', [userId]);

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      if (error instanceof NotFoundError) {
        throw error;
      }
      throw new DatabaseError('Failed to delete user', error as Error);
    } finally {
      client.release();
    }
  }
}