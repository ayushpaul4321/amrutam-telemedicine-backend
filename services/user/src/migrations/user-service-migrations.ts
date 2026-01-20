import { Migration } from '@amrutam/utils';
import { PoolClient } from 'pg';

// Migration 008: Create user_profiles table (separate from users for extended profile data)
export const migration008: Migration = {
  id: '008',
  name: 'create_user_profiles_table',
  up: async (client: PoolClient) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_profiles (
        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        first_name VARCHAR(100),
        last_name VARCHAR(100),
        phone VARCHAR(20),
        date_of_birth DATE,
        gender VARCHAR(10) CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
        address JSONB,
        profile_picture VARCHAR(500),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

    // Create indexes
    await client.query('CREATE INDEX IF NOT EXISTS idx_user_profiles_name ON user_profiles(first_name, last_name);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_user_profiles_phone ON user_profiles(phone);');
  },
  down: async (client: PoolClient) => {
    await client.query('DROP TABLE IF EXISTS user_profiles CASCADE;');
  },
};

// Migration 009: Create doctor_profiles table (extended doctor information)
export const migration009: Migration = {
  id: '009',
  name: 'create_doctor_profiles_table',
  up: async (client: PoolClient) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS doctor_profiles (
        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        phone VARCHAR(20) NOT NULL,
        profile_picture VARCHAR(500),
        bio TEXT,
        languages JSONB NOT NULL DEFAULT '[]',
        available_hours JSONB DEFAULT '[]',
        rating DECIMAL(3,2) DEFAULT 0.00 CHECK (rating >= 0 AND rating <= 5),
        total_consultations INTEGER DEFAULT 0 CHECK (total_consultations >= 0),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

    // Create indexes
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_profiles_name ON doctor_profiles(first_name, last_name);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_profiles_rating ON doctor_profiles(rating DESC);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_profiles_languages ON doctor_profiles USING GIN(languages);');
  },
  down: async (client: PoolClient) => {
    await client.query('DROP TABLE IF EXISTS doctor_profiles CASCADE;');
  },
};

// Migration 010: Create doctor_education table
export const migration010: Migration = {
  id: '010',
  name: 'create_doctor_education_table',
  up: async (client: PoolClient) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS doctor_education (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        degree VARCHAR(200) NOT NULL,
        institution VARCHAR(200) NOT NULL,
        year INTEGER NOT NULL CHECK (year >= 1950 AND year <= EXTRACT(YEAR FROM NOW())),
        verified BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);

    // Create indexes
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_education_user_id ON doctor_education(user_id);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_education_year ON doctor_education(year DESC);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_education_verified ON doctor_education(verified);');
  },
  down: async (client: PoolClient) => {
    await client.query('DROP TABLE IF EXISTS doctor_education CASCADE;');
  },
};

// Migration 011: Create doctor_certifications table
export const migration011: Migration = {
  id: '011',
  name: 'create_doctor_certifications_table',
  up: async (client: PoolClient) => {
    await client.query(`
      CREATE TABLE IF NOT EXISTS doctor_certifications (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(200) NOT NULL,
        issuing_organization VARCHAR(200) NOT NULL,
        issue_date DATE NOT NULL,
        expiry_date DATE,
        verified BOOLEAN DEFAULT FALSE,
        document_url VARCHAR(500),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        CONSTRAINT check_expiry_after_issue CHECK (expiry_date IS NULL OR expiry_date > issue_date)
      );
    `);

    // Create indexes
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_certifications_user_id ON doctor_certifications(user_id);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_certifications_issue_date ON doctor_certifications(issue_date DESC);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_certifications_verified ON doctor_certifications(verified);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctor_certifications_expiry ON doctor_certifications(expiry_date);');
  },
  down: async (client: PoolClient) => {
    await client.query('DROP TABLE IF EXISTS doctor_certifications CASCADE;');
  },
};

// Migration 012: Add verification notes to doctors table
export const migration012: Migration = {
  id: '012',
  name: 'add_verification_notes_to_doctors',
  up: async (client: PoolClient) => {
    await client.query(`
      ALTER TABLE doctors 
      ADD COLUMN IF NOT EXISTS verification_notes TEXT,
      ADD COLUMN IF NOT EXISTS verified_at TIMESTAMP WITH TIME ZONE,
      ADD COLUMN IF NOT EXISTS verified_by UUID REFERENCES users(id);
    `);

    // Create index for verification tracking
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctors_verified_by ON doctors(verified_by);');
    await client.query('CREATE INDEX IF NOT EXISTS idx_doctors_verified_at ON doctors(verified_at);');
  },
  down: async (client: PoolClient) => {
    await client.query(`
      ALTER TABLE doctors 
      DROP COLUMN IF EXISTS verification_notes,
      DROP COLUMN IF EXISTS verified_at,
      DROP COLUMN IF EXISTS verified_by;
    `);
  },
};

// Migration 013: Create updated_at triggers for new tables
export const migration013: Migration = {
  id: '013',
  name: 'create_updated_at_triggers_user_service',
  up: async (client: PoolClient) => {
    // Create triggers for new tables with updated_at column
    const tables = ['user_profiles', 'doctor_profiles'];
    
    for (const table of tables) {
      await client.query(`
        CREATE TRIGGER update_${table}_updated_at
          BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `);
    }
  },
  down: async (client: PoolClient) => {
    const tables = ['user_profiles', 'doctor_profiles'];
    
    for (const table of tables) {
      await client.query(`DROP TRIGGER IF EXISTS update_${table}_updated_at ON ${table};`);
    }
  },
};

// Migration 014: Update users table structure for user service
export const migration014: Migration = {
  id: '014',
  name: 'update_users_table_for_user_service',
  up: async (client: PoolClient) => {
    // Remove columns that are now in user_profiles table
    await client.query(`
      ALTER TABLE users 
      DROP COLUMN IF EXISTS first_name,
      DROP COLUMN IF EXISTS last_name,
      DROP COLUMN IF EXISTS phone,
      DROP COLUMN IF EXISTS date_of_birth;
    `);

    // Remove password_hash as it should be handled by auth service
    await client.query(`
      ALTER TABLE users 
      DROP COLUMN IF EXISTS password_hash;
    `);
  },
  down: async (client: PoolClient) => {
    // Add back the columns (this is a destructive operation)
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS first_name VARCHAR(100),
      ADD COLUMN IF NOT EXISTS last_name VARCHAR(100),
      ADD COLUMN IF NOT EXISTS phone VARCHAR(20),
      ADD COLUMN IF NOT EXISTS date_of_birth DATE,
      ADD COLUMN IF NOT EXISTS password_hash VARCHAR(255);
    `);
  },
};

// Export all user service migrations in order
export const userServiceMigrations: Migration[] = [
  migration008,
  migration009,
  migration010,
  migration011,
  migration012,
  migration013,
  migration014,
];