"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allMigrations = exports.migration009 = exports.migration008 = exports.migration007 = exports.migration006 = exports.migration005 = exports.migration004 = exports.migration003 = exports.migration002 = exports.migration001 = void 0;
// Migration 001: Create users table
exports.migration001 = {
    id: '001',
    name: 'create_users_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        role VARCHAR(20) NOT NULL CHECK (role IN ('PATIENT', 'DOCTOR', 'ADMIN')),
        mfa_enabled BOOLEAN DEFAULT FALSE,
        mfa_secret VARCHAR(255),
        mfa_backup_codes JSONB,
        first_name VARCHAR(100) NOT NULL,
        last_name VARCHAR(100) NOT NULL,
        phone VARCHAR(20),
        date_of_birth DATE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
        // Create indexes
        await client.query('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at);');
    },
    down: async (client) => {
        await client.query('DROP TABLE IF EXISTS users CASCADE;');
    },
};
// Migration 002: Create doctors table
exports.migration002 = {
    id: '002',
    name: 'create_doctors_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS doctors (
        user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        specialization VARCHAR(100) NOT NULL,
        license_id VARCHAR(50) UNIQUE NOT NULL,
        verification_status VARCHAR(20) DEFAULT 'PENDING' CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
        consultation_fee DECIMAL(10,2) NOT NULL,
        experience INTEGER NOT NULL CHECK (experience >= 0),
        bio TEXT,
        qualifications JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
        // Create indexes
        await client.query('CREATE INDEX IF NOT EXISTS idx_doctors_specialization ON doctors(specialization);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_doctors_verification_status ON doctors(verification_status);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_doctors_license_id ON doctors(license_id);');
    },
    down: async (client) => {
        await client.query('DROP TABLE IF EXISTS doctors CASCADE;');
    },
};
// Migration 003: Create availability_slots table
exports.migration003 = {
    id: '003',
    name: 'create_availability_slots_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS availability_slots (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        start_time TIMESTAMP WITH TIME ZONE NOT NULL,
        end_time TIMESTAMP WITH TIME ZONE NOT NULL,
        status VARCHAR(20) DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BOOKED', 'BLOCKED')),
        version INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        CONSTRAINT check_time_order CHECK (end_time > start_time)
      );
    `);
        // Create indexes for performance
        await client.query('CREATE INDEX IF NOT EXISTS idx_availability_slots_doctor_time ON availability_slots(doctor_id, start_time, status);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_availability_slots_time_range ON availability_slots(start_time, end_time);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_availability_slots_status ON availability_slots(status);');
    },
    down: async (client) => {
        await client.query('DROP TABLE IF EXISTS availability_slots CASCADE;');
    },
};
// Migration 004: Create consultations table
exports.migration004 = {
    id: '004',
    name: 'create_consultations_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS consultations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        slot_id UUID NOT NULL REFERENCES availability_slots(id) ON DELETE CASCADE,
        status VARCHAR(20) DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
        scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
        completed_at TIMESTAMP WITH TIME ZONE,
        notes TEXT,
        idempotency_key UUID UNIQUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
        // Create indexes
        await client.query('CREATE INDEX IF NOT EXISTS idx_consultations_patient_id ON consultations(patient_id);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_consultations_doctor_id ON consultations(doctor_id);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_consultations_scheduled_at ON consultations(scheduled_at);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_consultations_status ON consultations(status);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_consultations_idempotency_key ON consultations(idempotency_key);');
        // Partition by month for better performance
        await client.query(`
      CREATE OR REPLACE FUNCTION create_monthly_consultation_partition()
      RETURNS TRIGGER AS $$
      DECLARE
        partition_date TEXT;
        partition_name TEXT;
      BEGIN
        partition_date := to_char(NEW.scheduled_at, 'YYYY_MM');
        partition_name := 'consultations_' || partition_date;
        
        EXECUTE format('CREATE TABLE IF NOT EXISTS %I PARTITION OF consultations
                       FOR VALUES FROM (%L) TO (%L)',
                       partition_name,
                       date_trunc('month', NEW.scheduled_at),
                       date_trunc('month', NEW.scheduled_at) + interval '1 month');
        
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    },
    down: async (client) => {
        await client.query('DROP FUNCTION IF EXISTS create_monthly_consultation_partition() CASCADE;');
        await client.query('DROP TABLE IF EXISTS consultations CASCADE;');
    },
};
// Migration 005: Create prescriptions table
exports.migration005 = {
    id: '005',
    name: 'create_prescriptions_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS prescriptions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        consultation_id UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
        medication VARCHAR(200) NOT NULL,
        dosage VARCHAR(100) NOT NULL,
        duration VARCHAR(100) NOT NULL,
        instructions TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
        // Create indexes
        await client.query('CREATE INDEX IF NOT EXISTS idx_prescriptions_consultation_id ON prescriptions(consultation_id);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_prescriptions_medication ON prescriptions(medication);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_prescriptions_created_at ON prescriptions(created_at);');
    },
    down: async (client) => {
        await client.query('DROP TABLE IF EXISTS prescriptions CASCADE;');
    },
};
// Migration 006: Create audit_logs table
exports.migration006 = {
    id: '006',
    name: 'create_audit_logs_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        actor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        action VARCHAR(50) NOT NULL,
        resource VARCHAR(100) NOT NULL,
        resource_id UUID NOT NULL,
        old_values JSONB,
        new_values JSONB,
        ip_address INET NOT NULL,
        user_agent TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
        // Create indexes
        await client.query('CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs(actor_id);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_id ON audit_logs(resource_id);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);');
        // Partition by month for better performance
        await client.query(`
      CREATE OR REPLACE FUNCTION create_monthly_audit_partition()
      RETURNS TRIGGER AS $$
      DECLARE
        partition_date TEXT;
        partition_name TEXT;
      BEGIN
        partition_date := to_char(NEW.created_at, 'YYYY_MM');
        partition_name := 'audit_logs_' || partition_date;
        
        EXECUTE format('CREATE TABLE IF NOT EXISTS %I PARTITION OF audit_logs
                       FOR VALUES FROM (%L) TO (%L)',
                       partition_name,
                       date_trunc('month', NEW.created_at),
                       date_trunc('month', NEW.created_at) + interval '1 month');
        
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
        await client.query(`
      CREATE TRIGGER audit_logs_partition_trigger
        BEFORE INSERT ON audit_logs
        FOR EACH ROW EXECUTE FUNCTION create_monthly_audit_partition();
    `);
    },
    down: async (client) => {
        await client.query('DROP TRIGGER IF EXISTS audit_logs_partition_trigger ON audit_logs;');
        await client.query('DROP FUNCTION IF EXISTS create_monthly_audit_partition() CASCADE;');
        await client.query('DROP TABLE IF EXISTS audit_logs CASCADE;');
    },
};
// Migration 007: Create updated_at triggers
exports.migration007 = {
    id: '007',
    name: 'create_updated_at_triggers',
    up: async (client) => {
        // Create function to update updated_at column
        await client.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
        // Create triggers for all tables with updated_at column
        const tables = ['users', 'doctors', 'availability_slots', 'consultations', 'prescriptions'];
        for (const table of tables) {
            await client.query(`
        CREATE TRIGGER update_${table}_updated_at
          BEFORE UPDATE ON ${table}
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `);
        }
    },
    down: async (client) => {
        const tables = ['users', 'doctors', 'availability_slots', 'consultations', 'prescriptions'];
        for (const table of tables) {
            await client.query(`DROP TRIGGER IF EXISTS update_${table}_updated_at ON ${table};`);
        }
        await client.query('DROP FUNCTION IF EXISTS update_updated_at_column();');
    },
};
// Migration 008: Create booking_events table
exports.migration008 = {
    id: '008',
    name: 'create_booking_events_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS booking_events (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        event_type VARCHAR(100) NOT NULL,
        aggregate_id VARCHAR(255) NOT NULL,
        aggregate_type VARCHAR(100) NOT NULL,
        event_data JSONB NOT NULL,
        metadata JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        processed_at TIMESTAMP WITH TIME ZONE
      );
    `);
        // Create indexes for performance
        await client.query('CREATE INDEX IF NOT EXISTS idx_booking_events_type ON booking_events(event_type);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_booking_events_aggregate ON booking_events(aggregate_type, aggregate_id);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_booking_events_created_at ON booking_events(created_at);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_booking_events_processed_at ON booking_events(processed_at);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_booking_events_unprocessed ON booking_events(created_at) WHERE processed_at IS NULL;');
    },
    down: async (client) => {
        await client.query('DROP TABLE IF EXISTS booking_events CASCADE;');
    },
};
// Migration 009: Create idempotency_keys table
exports.migration009 = {
    id: '009',
    name: 'create_idempotency_keys_table',
    up: async (client) => {
        await client.query(`
      CREATE TABLE IF NOT EXISTS idempotency_keys (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        key VARCHAR(255) UNIQUE NOT NULL,
        consultation_id UUID NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
    `);
        // Create indexes
        await client.query('CREATE INDEX IF NOT EXISTS idx_idempotency_keys_key ON idempotency_keys(key);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires_at ON idempotency_keys(expires_at);');
        await client.query('CREATE INDEX IF NOT EXISTS idx_idempotency_keys_consultation_id ON idempotency_keys(consultation_id);');
    },
    down: async (client) => {
        await client.query('DROP TABLE IF EXISTS idempotency_keys CASCADE;');
    },
};
// Export all migrations in order
exports.allMigrations = [
    exports.migration001,
    exports.migration002,
    exports.migration003,
    exports.migration004,
    exports.migration005,
    exports.migration006,
    exports.migration007,
    exports.migration008,
    exports.migration009,
];
//# sourceMappingURL=migrations.js.map