import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import { v4 as uuidv4 } from 'uuid';
import { DatabaseConnection } from '@amrutam/utils';
import { User, JwtPayload } from '@amrutam/types';
import { ValidationHelper, trackBusinessMetric, trackDatabaseOperation, createSpan } from '@amrutam/utils';
import {
  AuthRequest,
  RegisterRequest,
  AuthResponse,
  TokenPair,
  UserWithPassword,
  AuthConfig,
  MfaSetupResponse,
  MfaVerifyRequest
} from './types';

export class AuthService {
  private db: DatabaseConnection;
  private config: AuthConfig;

  constructor(db: DatabaseConnection, config: AuthConfig) {
    this.db = db;
    this.config = config;
  }

  /**
   * Register a new user with encrypted password storage
   * Validates: Requirements 1.1
   */
  async register(request: RegisterRequest): Promise<AuthResponse> {
    return createSpan('auth.register', async (span) => {
      span.setAttributes({
        'user.email': request.email,
        'user.role': request.role
      });

      // Validate input
      const validation = ValidationHelper.validateUserRegistration(request);
      if (validation.error) {
        trackBusinessMetric('registration_failed', 'auth-service');
        throw new Error(`Validation failed: ${validation.error}`);
      }

      // Check if user already exists
      const existingUser = await trackDatabaseOperation(
        'SELECT',
        'users',
        'auth-service',
        () => this.findUserByEmail(request.email)
      );
      
      if (existingUser) {
        trackBusinessMetric('registration_failed', 'auth-service');
        throw new Error('User already exists with this email');
      }

      // Hash password with bcrypt
      const passwordHash = await bcrypt.hash(request.password, this.config.bcryptRounds);
      
      // Create user record
      const userId = uuidv4();
      const now = new Date();
      
      const user: UserWithPassword = {
        id: userId,
        email: request.email,
        role: request.role,
        mfaEnabled: request.role === 'DOCTOR', // MFA required for doctors
        passwordHash,
        firstName: request.firstName,
        lastName: request.lastName,
        createdAt: now,
        updatedAt: now
      };

      // Insert user into database
      await trackDatabaseOperation(
        'INSERT',
        'users',
        'auth-service',
        () => this.db.transaction(async (client) => {
          const insertUserQuery = `
            INSERT INTO users (id, email, role, mfa_enabled, password_hash, first_name, last_name, created_at, updated_at)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
          `;
          
          await client.query(insertUserQuery, [
            user.id,
            user.email,
            user.role,
            user.mfaEnabled,
            user.passwordHash,
            user.firstName,
            user.lastName,
            user.createdAt,
            user.updatedAt
          ]);

          // If doctor, set up MFA
          if (user.role === 'DOCTOR') {
            const mfaSetup = await this.setupMfa(user.id);
            user.mfaSecret = mfaSetup.secret;
            user.mfaBackupCodes = mfaSetup.backupCodes;

            // Update user with MFA secret
            const updateMfaQuery = `
              UPDATE users SET mfa_secret = $1, mfa_backup_codes = $2 WHERE id = $3
            `;
            await client.query(updateMfaQuery, [
              mfaSetup.secret,
              JSON.stringify(mfaSetup.backupCodes),
              user.id
            ]);
          }
        })
      );

      // Generate tokens
      const tokens = await this.generateTokens(user);

      // Track successful registration
      trackBusinessMetric('registration_success', 'auth-service');

      // Prepare response
      const response: AuthResponse = {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          mfaEnabled: user.mfaEnabled,
          createdAt: user.createdAt
        },
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken
      };

      // Include MFA setup for doctors
      if (user.role === 'DOCTOR' && user.mfaSecret) {
        const qrCode = await this.generateMfaQrCode(user.email, user.mfaSecret);
        response.mfaRequired = true;
        response.mfaSecret = user.mfaSecret;
        response.mfaQrCode = qrCode;
      }

      return response;
    });
  }

  /**
   * Authenticate user with OAuth2/JWT tokens
   * Validates: Requirements 1.2
   */
  async login(request: AuthRequest): Promise<AuthResponse> {
    return createSpan('auth.login', async (span) => {
      span.setAttributes({
        'user.email': request.email
      });

      // Find user by email
      const user = await trackDatabaseOperation(
        'SELECT',
        'users',
        'auth-service',
        () => this.findUserByEmail(request.email)
      );
      
      if (!user) {
        trackBusinessMetric('auth_failed', 'auth-service');
        throw new Error('Invalid credentials');
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(request.password, user.passwordHash);
      if (!isPasswordValid) {
        trackBusinessMetric('auth_failed', 'auth-service');
        throw new Error('Invalid credentials');
      }

      // Check if MFA is required for doctors
      if (user.role === 'DOCTOR' && user.mfaEnabled) {
        trackBusinessMetric('mfa_required', 'auth-service');
        return {
          user: {
            id: user.id,
            email: user.email,
            role: user.role,
            mfaEnabled: user.mfaEnabled,
            createdAt: user.createdAt
          },
          accessToken: '',
          refreshToken: '',
          mfaRequired: true
        };
      }

      // Generate tokens
      const tokens = await this.generateTokens(user);
      
      trackBusinessMetric('auth_success', 'auth-service');

      return {
        user: {
          id: user.id,
          email: user.email,
          role: user.role,
          mfaEnabled: user.mfaEnabled,
          createdAt: user.createdAt
        },
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken
      };
    });
  }

  /**
   * Verify MFA token for doctors
   * Validates: Requirements 1.3
   */
  async verifyMfa(request: MfaVerifyRequest): Promise<TokenPair> {
    const user = await this.findUserById(request.userId);
    if (!user) {
      throw new Error('User not found');
    }

    if (!user.mfaEnabled || !user.mfaSecret) {
      throw new Error('MFA not enabled for this user');
    }

    // Verify TOTP token
    const verified = speakeasy.totp.verify({
      secret: user.mfaSecret,
      encoding: 'base32',
      token: request.token,
      window: 2 // Allow 2 time steps of variance
    });

    if (!verified) {
      // Check backup codes
      if (user.mfaBackupCodes && user.mfaBackupCodes.includes(request.token)) {
        // Remove used backup code
        const updatedBackupCodes = user.mfaBackupCodes.filter(code => code !== request.token);
        await this.updateUserMfaBackupCodes(user.id, updatedBackupCodes);
      } else {
        throw new Error('Invalid MFA token');
      }
    }

    // Generate tokens
    return await this.generateTokens(user);
  }

  /**
   * Refresh JWT tokens
   * Validates: Requirements 1.2
   */
  async refreshTokens(refreshToken: string): Promise<TokenPair> {
    try {
      const decoded = jwt.verify(refreshToken, this.config.jwtRefreshSecret) as JwtPayload;
      const user = await this.findUserById(decoded.userId);
      
      if (!user) {
        throw new Error('User not found');
      }

      return await this.generateTokens(user);
    } catch (error) {
      throw new Error('Invalid refresh token');
    }
  }

  /**
   * Validate JWT token
   * Validates: Requirements 1.4
   */
  async validateToken(token: string): Promise<JwtPayload> {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret) as JwtPayload;
      
      // Verify user still exists
      const user = await this.findUserById(decoded.userId);
      if (!user) {
        throw new Error('User not found');
      }

      return decoded;
    } catch (error) {
      throw new Error('Invalid token');
    }
  }

  /**
   * Setup MFA for a user
   */
  private async setupMfa(userId: string): Promise<MfaSetupResponse> {
    const secret = speakeasy.generateSecret({
      name: `Amrutam Telemedicine (${userId})`,
      issuer: this.config.mfaIssuer,
      length: 32
    });

    const qrCode = await QRCode.toDataURL(secret.otpauth_url!);
    
    // Generate backup codes
    const backupCodes = Array.from({ length: 10 }, () => 
      Math.random().toString(36).substring(2, 10).toUpperCase()
    );

    return {
      secret: secret.base32,
      qrCode,
      backupCodes
    };
  }

  /**
   * Generate MFA QR code
   */
  private async generateMfaQrCode(email: string, secret: string): Promise<string> {
    const otpauth = speakeasy.otpauthURL({
      secret,
      label: email,
      issuer: this.config.mfaIssuer,
      encoding: 'base32'
    });

    return await QRCode.toDataURL(otpauth);
  }

  /**
   * Generate JWT token pair
   */
  private async generateTokens(user: UserWithPassword): Promise<TokenPair> {
    const payload = {
      userId: user.id,
      email: user.email,
      role: user.role
    };

    const accessToken = jwt.sign(payload, this.config.jwtSecret, {
      expiresIn: this.config.accessTokenExpiry
    } as jwt.SignOptions);

    const refreshToken = jwt.sign(
      { userId: user.id },
      this.config.jwtRefreshSecret,
      { expiresIn: this.config.refreshTokenExpiry } as jwt.SignOptions
    );

    return { accessToken, refreshToken };
  }

  /**
   * Find user by email
   */
  private async findUserByEmail(email: string): Promise<UserWithPassword | null> {
    const query = `
      SELECT id, email, role, mfa_enabled, password_hash, mfa_secret, mfa_backup_codes, 
             first_name, last_name, created_at, updated_at
      FROM users WHERE email = $1
    `;
    
    const result = await this.db.query(query, [email]);
    
    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      email: row.email,
      role: row.role,
      mfaEnabled: row.mfa_enabled,
      passwordHash: row.password_hash,
      mfaSecret: row.mfa_secret,
      mfaBackupCodes: row.mfa_backup_codes ? JSON.parse(row.mfa_backup_codes) : undefined,
      firstName: row.first_name,
      lastName: row.last_name,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  /**
   * Find user by ID
   */
  private async findUserById(id: string): Promise<UserWithPassword | null> {
    const query = `
      SELECT id, email, role, mfa_enabled, password_hash, mfa_secret, mfa_backup_codes,
             first_name, last_name, created_at, updated_at
      FROM users WHERE id = $1
    `;
    
    const result = await this.db.query(query, [id]);
    
    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return {
      id: row.id,
      email: row.email,
      role: row.role,
      mfaEnabled: row.mfa_enabled,
      passwordHash: row.password_hash,
      mfaSecret: row.mfa_secret,
      mfaBackupCodes: row.mfa_backup_codes ? JSON.parse(row.mfa_backup_codes) : undefined,
      firstName: row.first_name,
      lastName: row.last_name,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  /**
   * Update user MFA backup codes
   */
  private async updateUserMfaBackupCodes(userId: string, backupCodes: string[]): Promise<void> {
    const query = `UPDATE users SET mfa_backup_codes = $1 WHERE id = $2`;
    await this.db.query(query, [JSON.stringify(backupCodes), userId]);
  }

  /**
   * Parse expiry string to seconds
   */
  private parseExpiry(expiry: string): number {
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) {
      throw new Error('Invalid expiry format');
    }

    const value = parseInt(match[1]);
    const unit = match[2];

    switch (unit) {
      case 's': return value;
      case 'm': return value * 60;
      case 'h': return value * 60 * 60;
      case 'd': return value * 60 * 60 * 24;
      default: throw new Error('Invalid expiry unit');
    }
  }
}