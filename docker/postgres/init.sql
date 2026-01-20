-- Initialize Amrutam Telemedicine Database
-- This script sets up the initial database and extensions

-- Create database if it doesn't exist
-- Note: This will be handled by Docker environment variables

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create a function to generate UUIDs (alternative to uuid-ossp)
-- This ensures we have UUID generation capability
CREATE OR REPLACE FUNCTION gen_random_uuid() RETURNS uuid AS $$
BEGIN
  RETURN uuid_generate_v4();
END;
$$ LANGUAGE plpgsql;

-- Create indexes for better performance on common queries
-- Additional indexes will be created by migrations

-- Set timezone to UTC for consistency
SET timezone = 'UTC';