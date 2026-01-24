import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { validateRequest } from '../middleware/validation.middleware';

// Mock dependencies
jest.mock('../utils/logger', () => ({
  logger: {
    warn: jest.fn(),
  },
}));

describe('Validation Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      headers: { 'x-correlation-id': 'test-correlation-id' },
      path: '/test',
      method: 'POST',
      body: {},
      query: {},
      params: {},
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    mockNext = jest.fn();
  });

  it('should pass validation for valid request', () => {
    const schema = {
      body: Joi.object({
        email: Joi.string().email().required(),
        name: Joi.string().required(),
      }),
    };

    mockReq.body = {
      email: 'test@example.com',
      name: 'Test User',
    };

    const middleware = validateRequest(schema);
    middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.status).not.toHaveBeenCalled();
  });

  it('should fail validation for invalid request body', () => {
    const schema = {
      body: Joi.object({
        email: Joi.string().email().required(),
        name: Joi.string().required(),
      }),
    };

    mockReq.body = {
      email: 'invalid-email',
      // missing name
    };

    const middleware = validateRequest(schema);
    middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({
      error: expect.objectContaining({
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: expect.objectContaining({
          validationErrors: expect.arrayContaining([
            expect.objectContaining({
              location: 'body',
              details: expect.any(Array),
            }),
          ]),
        }),
      }),
    });
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should validate query parameters', () => {
    const schema = {
      query: Joi.object({
        page: Joi.number().integer().min(1).required(),
        limit: Joi.number().integer().min(1).max(100).required(),
      }),
    };

    mockReq.query = {
      page: '0', // Invalid: less than 1
      limit: '150', // Invalid: greater than 100
    };

    const middleware = validateRequest(schema);
    middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({
      error: expect.objectContaining({
        code: 'VALIDATION_ERROR',
        details: expect.objectContaining({
          validationErrors: expect.arrayContaining([
            expect.objectContaining({
              location: 'query',
            }),
          ]),
        }),
      }),
    });
  });

  it('should validate path parameters', () => {
    const schema = {
      params: Joi.object({
        userId: Joi.string().uuid().required(),
      }),
    };

    mockReq.params = {
      userId: 'invalid-uuid',
    };

    const middleware = validateRequest(schema);
    middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('should validate multiple locations simultaneously', () => {
    const schema = {
      body: Joi.object({
        email: Joi.string().email().required(),
      }),
      params: Joi.object({
        userId: Joi.string().uuid().required(),
      }),
    };

    mockReq.body = { email: 'invalid-email' };
    mockReq.params = { userId: 'invalid-uuid' };

    const middleware = validateRequest(schema);
    middleware(mockReq as Request, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({
      error: expect.objectContaining({
        details: expect.objectContaining({
          validationErrors: expect.arrayContaining([
            expect.objectContaining({ location: 'body' }),
            expect.objectContaining({ location: 'params' }),
          ]),
        }),
      }),
    });
  });
});