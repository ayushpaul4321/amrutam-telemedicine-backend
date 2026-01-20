import { createApp } from '../app';
import { Pool } from 'pg';

// Mock the database pool for integration tests
const mockPool = {
  connect: jest.fn(),
  query: jest.fn(),
  end: jest.fn(),
} as unknown as Pool;

describe('User Service Integration', () => {
  let app: any;

  beforeAll(() => {
    app = createApp(mockPool);
  });

  describe('Health Check', () => {
    it('should return health status', async () => {
      const request = require('supertest');
      const response = await request(app).get('/health');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.service).toBe('user-service');
      expect(response.body.data.status).toBe('healthy');
    });
  });

  describe('API Routes', () => {
    it('should have user routes configured', async () => {
      const request = require('supertest');
      
      // Test that routes exist (will return 401 for protected routes)
      const response = await request(app).get('/api/users/me');
      expect(response.status).toBe(401); // Unauthorized, but route exists
    });

    it('should have doctor routes configured', async () => {
      const request = require('supertest');
      
      // Test public route
      const response = await request(app).get('/api/doctors/specializations');
      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle 404 for non-existent routes', async () => {
      const request = require('supertest');
      const response = await request(app).get('/api/non-existent');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ENDPOINT_NOT_FOUND');
    });
  });
});