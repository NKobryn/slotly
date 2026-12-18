import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator.js';
import { type FreeSlotsQuery, freeSlotsQuerySchema } from './slots.schemas.js';
import { type DaySlots, SlotsService } from './slots.service.js';

@Controller('masters')
export class SlotsController {
  constructor(private readonly slots: SlotsService) {}

  /** GET /masters/oleh-barber/slots?serviceId=...&date=2026-12-21 */
  @Public()
  @Get(':slug/slots')
  getDaySlots(
    @Param('slug') slug: string,
    @Query({ schema: freeSlotsQuerySchema }) query: FreeSlotsQuery,
  ): Promise<DaySlots> {
    return this.slots.getDaySlots(slug, query.serviceId, query.date);
  }
}
