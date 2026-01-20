import { Migration } from '@amrutam/utils';
import { PoolClient } from 'pg';

export const bookingServiceMigrations: Migration[] = [
  {
    id: '001_create_availability_slots_table',
    name: 'Create availability_slots table',
    up: async (client: PoolClient) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS availability_slots (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          doctor_id UUID NOT NULL,
          start_time TIMESTAMP WITH TIME ZONE NOT NULL,
          end_time TIMESTAMP WITH TIME ZONE NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BOOKED', 'BLOCKED')),
          version INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          
          -- Constraints
          CONSTRAINT availability_slots_time_check CHECK (end_time > start_time),
          CONSTRAINT availability_slots_duration_check CHECK (
            EXTRACT(EPOCH FROM (end_time - start_time)) >= 900 AND -- At least 15 minutes
            EXTRACT(EPOCH FROM (end_time - start_time)) <= 14400    -- At most 4 hours
          )
        );
      `);

      // Create indexes for performance
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_availability_slots_doctor_time 
        ON availability_slots (doctor_id, start_time, status);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_availability_slots_time_range 
        ON availability_slots (start_time, end_time) WHERE status = 'AVAILABLE';
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_availability_slots_status 
        ON availability_slots (status);
      `);

      // Create trigger for updated_at
      await client.query(`
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
          NEW.updated_at = NOW();
          RETURN NEW;
        END;
        $$ language 'plpgsql';
      `);

      await client.query(`
        CREATE TRIGGER update_availability_slots_updated_at 
        BEFORE UPDATE ON availability_slots 
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `);
    },
    down: async (client: PoolClient) => {
      await client.query('DROP TRIGGER IF EXISTS update_availability_slots_updated_at ON availability_slots;');
      await client.query('DROP FUNCTION IF EXISTS update_updated_at_column();');
      await client.query('DROP TABLE IF EXISTS availability_slots;');
    }
  },
  {
    id: '002_create_consultations_table',
    name: 'Create consultations table',
    up: async (client: PoolClient) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS consultations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          patient_id UUID NOT NULL,
          doctor_id UUID NOT NULL,
          slot_id UUID NOT NULL REFERENCES availability_slots(id),
          status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
          scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
          completed_at TIMESTAMP WITH TIME ZONE,
          notes TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          
          -- Ensure one consultation per slot
          UNIQUE(slot_id)
        );
      `);

      // Create indexes for performance
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_consultations_patient 
        ON consultations (patient_id, scheduled_at DESC);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_consultations_doctor 
        ON consultations (doctor_id, scheduled_at DESC);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_consultations_status 
        ON consultations (status, scheduled_at);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_consultations_scheduled_at 
        ON consultations (scheduled_at);
      `);

      // Create trigger for updated_at
      await client.query(`
        CREATE TRIGGER update_consultations_updated_at 
        BEFORE UPDATE ON consultations 
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `);
    },
    down: async (client: PoolClient) => {
      await client.query('DROP TRIGGER IF EXISTS update_consultations_updated_at ON consultations;');
      await client.query('DROP TABLE IF EXISTS consultations;');
    }
  },
  {
    id: '003_create_idempotency_keys_table',
    name: 'Create idempotency_keys table',
    up: async (client: PoolClient) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS idempotency_keys (
          key VARCHAR(255) PRIMARY KEY,
          consultation_id UUID NOT NULL REFERENCES consultations(id),
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          expires_at TIMESTAMP WITH TIME ZONE NOT NULL
        );
      `);

      // Create index for cleanup
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires_at 
        ON idempotency_keys (expires_at);
      `);

      // Create partial index for active keys
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_idempotency_keys_active 
        ON idempotency_keys (key) WHERE expires_at > NOW();
      `);
    },
    down: async (client: PoolClient) => {
      await client.query('DROP TABLE IF EXISTS idempotency_keys;');
    }
  },
  {
    id: '004_create_booking_events_table',
    name: 'Create booking_events table for event sourcing',
    up: async (client: PoolClient) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS booking_events (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          event_type VARCHAR(50) NOT NULL,
          aggregate_id UUID NOT NULL,
          aggregate_type VARCHAR(50) NOT NULL,
          event_data JSONB NOT NULL,
          metadata JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
          processed_at TIMESTAMP WITH TIME ZONE
        );
      `);

      // Create indexes for event processing
      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_booking_events_aggregate 
        ON booking_events (aggregate_type, aggregate_id, created_at);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_booking_events_type 
        ON booking_events (event_type, created_at);
      `);

      await client.query(`
        CREATE INDEX IF NOT EXISTS idx_booking_events_unprocessed 
        ON booking_events (created_at) WHERE processed_at IS NULL;
      `);
    },
    down: async (client: PoolClient) => {
      await client.query('DROP TABLE IF EXISTS booking_events;');
    }
  }
];