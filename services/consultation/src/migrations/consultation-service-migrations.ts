import { Migration } from '@amrutam/utils';
import { PoolClient } from 'pg';

export const consultationServiceMigrations: Migration[] = [
  {
    id: 'consultation_001_create_consultations_table',
    name: 'Create consultations table with PHI encryption support',
    up: async (client: PoolClient) => {
      await client.query(`
        CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
        
        -- Create consultations table
        CREATE TABLE consultations (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          patient_id UUID NOT NULL,
          doctor_id UUID NOT NULL,
          slot_id UUID NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' 
            CHECK (status IN ('SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
          scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
          completed_at TIMESTAMP WITH TIME ZONE,
          notes_encrypted JSONB, -- Encrypted PHI data
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Create indexes for consultations
      await client.query(`
        CREATE INDEX idx_consultations_patient_id ON consultations(patient_id);
        CREATE INDEX idx_consultations_doctor_id ON consultations(doctor_id);
        CREATE INDEX idx_consultations_slot_id ON consultations(slot_id);
        CREATE INDEX idx_consultations_status ON consultations(status);
        CREATE INDEX idx_consultations_scheduled_at ON consultations(scheduled_at);
        CREATE INDEX idx_consultations_created_at ON consultations(created_at);
        
        -- Composite indexes for common queries
        CREATE INDEX idx_consultations_patient_status ON consultations(patient_id, status);
        CREATE INDEX idx_consultations_doctor_status ON consultations(doctor_id, status);
        CREATE INDEX idx_consultations_doctor_scheduled ON consultations(doctor_id, scheduled_at);
        CREATE INDEX idx_consultations_patient_scheduled ON consultations(patient_id, scheduled_at);
      `);

      // Add updated_at trigger
      await client.query(`
        CREATE OR REPLACE FUNCTION update_updated_at_column()
        RETURNS TRIGGER AS $$
        BEGIN
          NEW.updated_at = CURRENT_TIMESTAMP;
          RETURN NEW;
        END;
        $$ language 'plpgsql';

        CREATE TRIGGER update_consultations_updated_at 
          BEFORE UPDATE ON consultations 
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `);
    },
    down: async (client: PoolClient) => {
      await client.query(`
        DROP TRIGGER IF EXISTS update_consultations_updated_at ON consultations;
        DROP FUNCTION IF EXISTS update_updated_at_column();
        DROP TABLE IF EXISTS consultations;
      `);
    }
  },
  {
    id: 'consultation_002_create_prescriptions_table',
    name: 'Create prescriptions table with PHI encryption support',
    up: async (client: PoolClient) => {
      await client.query(`
        -- Create prescriptions table
        CREATE TABLE prescriptions (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          consultation_id UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
          medication_encrypted JSONB NOT NULL, -- Encrypted PHI data
          dosage_encrypted JSONB NOT NULL, -- Encrypted PHI data
          duration_encrypted JSONB NOT NULL, -- Encrypted PHI data
          instructions_encrypted JSONB NOT NULL, -- Encrypted PHI data
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Create indexes for prescriptions
      await client.query(`
        CREATE INDEX idx_prescriptions_consultation_id ON prescriptions(consultation_id);
        CREATE INDEX idx_prescriptions_created_at ON prescriptions(created_at);
      `);

      // Add updated_at trigger for prescriptions
      await client.query(`
        CREATE TRIGGER update_prescriptions_updated_at 
          BEFORE UPDATE ON prescriptions 
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
      `);
    },
    down: async (client: PoolClient) => {
      await client.query(`
        DROP TRIGGER IF EXISTS update_prescriptions_updated_at ON prescriptions;
        DROP TABLE IF EXISTS prescriptions;
      `);
    }
  },
  {
    id: 'consultation_003_create_consultation_events_table',
    name: 'Create consultation events table for audit trail',
    up: async (client: PoolClient) => {
      await client.query(`
        -- Create consultation events table for audit trail
        CREATE TABLE consultation_events (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          consultation_id UUID NOT NULL REFERENCES consultations(id) ON DELETE CASCADE,
          event_type VARCHAR(50) NOT NULL,
          actor_id UUID NOT NULL,
          old_values JSONB,
          new_values JSONB,
          metadata JSONB,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
        );
      `);

      // Create indexes for consultation events
      await client.query(`
        CREATE INDEX idx_consultation_events_consultation_id ON consultation_events(consultation_id);
        CREATE INDEX idx_consultation_events_event_type ON consultation_events(event_type);
        CREATE INDEX idx_consultation_events_actor_id ON consultation_events(actor_id);
        CREATE INDEX idx_consultation_events_created_at ON consultation_events(created_at);
      `);
    },
    down: async (client: PoolClient) => {
      await client.query('DROP TABLE IF EXISTS consultation_events;');
    }
  },
  {
    id: 'consultation_004_add_partitioning',
    name: 'Add monthly partitioning for consultation events',
    up: async (client: PoolClient) => {
      // Convert consultation_events to partitioned table
      await client.query(`
        -- First, create a new partitioned table
        CREATE TABLE consultation_events_partitioned (
          LIKE consultation_events INCLUDING ALL
        ) PARTITION BY RANGE (created_at);
      `);

      // Create initial partitions for current and next months
      await client.query(`
        CREATE TABLE consultation_events_y2024m01 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-01-01') TO ('2024-02-01');
        
        CREATE TABLE consultation_events_y2024m02 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-02-01') TO ('2024-03-01');
          
        CREATE TABLE consultation_events_y2024m03 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-03-01') TO ('2024-04-01');
          
        CREATE TABLE consultation_events_y2024m04 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-04-01') TO ('2024-05-01');
          
        CREATE TABLE consultation_events_y2024m05 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-05-01') TO ('2024-06-01');
          
        CREATE TABLE consultation_events_y2024m06 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-06-01') TO ('2024-07-01');
          
        CREATE TABLE consultation_events_y2024m07 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-07-01') TO ('2024-08-01');
          
        CREATE TABLE consultation_events_y2024m08 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-08-01') TO ('2024-09-01');
          
        CREATE TABLE consultation_events_y2024m09 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-09-01') TO ('2024-10-01');
          
        CREATE TABLE consultation_events_y2024m10 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-10-01') TO ('2024-11-01');
          
        CREATE TABLE consultation_events_y2024m11 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-11-01') TO ('2024-12-01');
          
        CREATE TABLE consultation_events_y2024m12 PARTITION OF consultation_events_partitioned
          FOR VALUES FROM ('2024-12-01') TO ('2025-01-01');
      `);

      // Copy data from old table to new partitioned table
      await client.query(`
        INSERT INTO consultation_events_partitioned SELECT * FROM consultation_events;
      `);

      // Drop old table and rename new one
      await client.query(`
        DROP TABLE consultation_events;
        ALTER TABLE consultation_events_partitioned RENAME TO consultation_events;
      `);

      // Create function to automatically create monthly partitions
      await client.query(`
        CREATE OR REPLACE FUNCTION create_monthly_partition(table_name text, start_date date)
        RETURNS void AS $$
        DECLARE
          partition_name text;
          end_date date;
        BEGIN
          partition_name := table_name || '_y' || EXTRACT(year FROM start_date) || 'm' || LPAD(EXTRACT(month FROM start_date)::text, 2, '0');
          end_date := start_date + interval '1 month';
          
          EXECUTE format('CREATE TABLE IF NOT EXISTS %I PARTITION OF %I FOR VALUES FROM (%L) TO (%L)',
                        partition_name, table_name, start_date, end_date);
        END;
        $$ LANGUAGE plpgsql;
      `);
    },
    down: async (client: PoolClient) => {
      await client.query(`
        DROP FUNCTION IF EXISTS create_monthly_partition(text, date);
        
        -- Convert back to regular table
        CREATE TABLE consultation_events_regular (
          LIKE consultation_events INCLUDING ALL
        );
        
        INSERT INTO consultation_events_regular SELECT * FROM consultation_events;
        DROP TABLE consultation_events;
        ALTER TABLE consultation_events_regular RENAME TO consultation_events;
      `);
    }
  },
  {
    id: 'consultation_005_add_billing_integration',
    name: 'Add billing integration fields and triggers',
    up: async (client: PoolClient) => {
      // Add billing-related fields to consultations
      await client.query(`
        ALTER TABLE consultations 
        ADD COLUMN billing_amount DECIMAL(10,2),
        ADD COLUMN billing_currency VARCHAR(3) DEFAULT 'USD',
        ADD COLUMN billing_status VARCHAR(20) DEFAULT 'PENDING' 
          CHECK (billing_status IN ('PENDING', 'PROCESSED', 'FAILED', 'REFUNDED')),
        ADD COLUMN billing_event_sent BOOLEAN DEFAULT FALSE,
        ADD COLUMN billing_event_sent_at TIMESTAMP WITH TIME ZONE;
      `);

      // Create index for billing queries
      await client.query(`
        CREATE INDEX idx_consultations_billing_status ON consultations(billing_status);
        CREATE INDEX idx_consultations_billing_event_sent ON consultations(billing_event_sent);
      `);

      // Create function to trigger billing events
      await client.query(`
        CREATE OR REPLACE FUNCTION trigger_billing_event()
        RETURNS TRIGGER AS $$
        BEGIN
          -- Only trigger billing event when consultation is completed
          IF NEW.status = 'COMPLETED' AND OLD.status != 'COMPLETED' THEN
            -- Mark that billing event needs to be sent
            NEW.billing_event_sent = FALSE;
            NEW.billing_event_sent_at = NULL;
          END IF;
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
      `);

      // Create trigger for billing events
      await client.query(`
        CREATE TRIGGER consultation_billing_trigger
          BEFORE UPDATE ON consultations
          FOR EACH ROW
          EXECUTE FUNCTION trigger_billing_event();
      `);
    },
    down: async (client: PoolClient) => {
      await client.query(`
        DROP TRIGGER IF EXISTS consultation_billing_trigger ON consultations;
        DROP FUNCTION IF EXISTS trigger_billing_event();
        
        ALTER TABLE consultations 
        DROP COLUMN IF EXISTS billing_amount,
        DROP COLUMN IF EXISTS billing_currency,
        DROP COLUMN IF EXISTS billing_status,
        DROP COLUMN IF EXISTS billing_event_sent,
        DROP COLUMN IF EXISTS billing_event_sent_at;
      `);
    }
  }
];