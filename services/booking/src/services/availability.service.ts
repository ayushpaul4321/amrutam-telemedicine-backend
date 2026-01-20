import { DatabaseConnection } from '@amrutam/utils';
import { AvailabilitySlot } from '@amrutam/types';
import { AvailabilitySlotRepository } from '../repositories/availability-slot.repository';
import { EventRepository } from '../repositories/event.repository';
import { 
  CreateAvailabilitySlotRequest, 
  UpdateAvailabilitySlotRequest, 
  AvailabilityQueryRequest,
  BookingStats,
  OptimisticLockError
} from '../types';

export class AvailabilityService {
  private availabilityRepo: AvailabilitySlotRepository;
  private eventRepo: EventRepository;
  private db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
    this.availabilityRepo = new AvailabilitySlotRepository(db);
    this.eventRepo = new EventRepository(db);
  }

  async createAvailabilitySlot(request: CreateAvailabilitySlotRequest): Promise<AvailabilitySlot> {
    // Check for conflicting slots
    const conflictingSlots = await this.availabilityRepo.findConflictingSlots(
      request.doctorId,
      request.startTime,
      request.endTime
    );

    if (conflictingSlots.length > 0) {
      throw new Error(`Conflicting availability slots found: ${conflictingSlots.map(s => s.id).join(', ')}`);
    }

    return await this.db.transaction(async (client) => {
      const slot = await this.availabilityRepo.create(request);

      // Publish event
      await this.eventRepo.create(
        'AVAILABILITY_SLOT_CREATED',
        slot.id,
        'availability_slot',
        {
          doctorId: slot.doctorId,
          startTime: slot.startTime.toISOString(),
          endTime: slot.endTime.toISOString(),
          status: slot.status
        },
        {
          createdBy: 'availability_service',
          timestamp: new Date().toISOString()
        },
        client
      );

      return slot;
    });
  }

  async getAvailabilitySlot(id: string): Promise<AvailabilitySlot | null> {
    return await this.availabilityRepo.findById(id);
  }

  async findAvailableSlots(request: AvailabilityQueryRequest): Promise<{
    slots: AvailabilitySlot[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    // Set defaults
    const queryRequest = {
      ...request,
      page: request.page || 1,
      limit: request.limit || 20
    };

    const result = await this.availabilityRepo.findAvailableSlots(queryRequest);

    return {
      ...result,
      page: queryRequest.page,
      limit: queryRequest.limit,
      totalPages: Math.ceil(result.total / queryRequest.limit)
    };
  }

  async updateAvailabilitySlot(
    id: string, 
    request: UpdateAvailabilitySlotRequest
  ): Promise<AvailabilitySlot> {
    return await this.db.transaction(async (client) => {
      // Get current slot for event data
      const currentSlot = await this.availabilityRepo.findByIdForUpdate(id, client);
      if (!currentSlot) {
        throw new Error(`Availability slot with id ${id} not found`);
      }

      // Update with optimistic locking
      const updatedSlot = await this.availabilityRepo.updateWithOptimisticLock(
        id, 
        request, 
        client
      );

      // Publish event
      await this.eventRepo.create(
        'AVAILABILITY_SLOT_UPDATED',
        updatedSlot.id,
        'availability_slot',
        {
          doctorId: updatedSlot.doctorId,
          oldStatus: currentSlot.status,
          newStatus: updatedSlot.status,
          version: updatedSlot.version
        },
        {
          updatedBy: 'availability_service',
          timestamp: new Date().toISOString()
        },
        client
      );

      return updatedSlot;
    });
  }

  async blockAvailabilitySlot(id: string, version: number): Promise<AvailabilitySlot> {
    return await this.updateAvailabilitySlot(id, {
      status: 'BLOCKED',
      version
    });
  }

  async unblockAvailabilitySlot(id: string, version: number): Promise<AvailabilitySlot> {
    return await this.updateAvailabilitySlot(id, {
      status: 'AVAILABLE',
      version
    });
  }

  async markSlotAsBooked(id: string, version: number): Promise<AvailabilitySlot> {
    return await this.updateAvailabilitySlot(id, {
      status: 'BOOKED',
      version
    });
  }

  async markSlotAsAvailable(id: string, version: number): Promise<AvailabilitySlot> {
    return await this.updateAvailabilitySlot(id, {
      status: 'AVAILABLE',
      version
    });
  }

  async getDoctorAvailability(
    doctorId: string,
    startDate: Date,
    endDate: Date
  ): Promise<AvailabilitySlot[]> {
    const request: AvailabilityQueryRequest = {
      doctorId,
      startDate,
      endDate,
      status: 'AVAILABLE',
      page: 1,
      limit: 1000 // Get all available slots for the doctor
    };

    const result = await this.availabilityRepo.findAvailableSlots(request);
    return result.slots;
  }

  async getBookingStats(
    doctorId?: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<BookingStats> {
    return await this.availabilityRepo.getBookingStats(doctorId, startDate, endDate);
  }

  async deleteAvailabilitySlot(id: string): Promise<boolean> {
    return await this.db.transaction(async (client) => {
      // Get slot before deletion for event
      const slot = await this.availabilityRepo.findById(id);
      if (!slot) {
        return false;
      }

      // Check if slot is booked
      if (slot.status === 'BOOKED') {
        throw new Error('Cannot delete a booked availability slot');
      }

      const deleted = await this.availabilityRepo.deleteById(id);

      if (deleted) {
        // Publish event
        await this.eventRepo.create(
          'AVAILABILITY_SLOT_DELETED',
          slot.id,
          'availability_slot',
          {
            doctorId: slot.doctorId,
            startTime: slot.startTime.toISOString(),
            endTime: slot.endTime.toISOString(),
            status: slot.status
          },
          {
            deletedBy: 'availability_service',
            timestamp: new Date().toISOString()
          },
          client
        );
      }

      return deleted;
    });
  }

  async findConflictingSlots(
    doctorId: string,
    startTime: Date,
    endTime: Date,
    excludeId?: string
  ): Promise<AvailabilitySlot[]> {
    return await this.availabilityRepo.findConflictingSlots(
      doctorId,
      startTime,
      endTime,
      excludeId
    );
  }

  async bulkCreateAvailabilitySlots(
    requests: CreateAvailabilitySlotRequest[]
  ): Promise<AvailabilitySlot[]> {
    const results: AvailabilitySlot[] = [];

    return await this.db.transaction(async (client) => {
      for (const request of requests) {
        // Check for conflicts with existing slots and previously created slots in this batch
        const conflictingSlots = await this.availabilityRepo.findConflictingSlots(
          request.doctorId,
          request.startTime,
          request.endTime
        );

        // Check conflicts with slots created in this batch
        const batchConflicts = results.filter(slot => 
          slot.doctorId === request.doctorId &&
          ((request.startTime < slot.endTime && request.endTime > slot.startTime))
        );

        if (conflictingSlots.length > 0 || batchConflicts.length > 0) {
          throw new Error(`Conflicting availability slots found for doctor ${request.doctorId} at ${request.startTime.toISOString()}`);
        }

        const slot = await this.availabilityRepo.create(request);
        results.push(slot);

        // Publish event
        await this.eventRepo.create(
          'AVAILABILITY_SLOT_CREATED',
          slot.id,
          'availability_slot',
          {
            doctorId: slot.doctorId,
            startTime: slot.startTime.toISOString(),
            endTime: slot.endTime.toISOString(),
            status: slot.status
          },
          {
            createdBy: 'availability_service',
            batchOperation: true,
            timestamp: new Date().toISOString()
          },
          client
        );
      }

      return results;
    });
  }
}