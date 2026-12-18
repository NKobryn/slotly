import { Body, Controller, Get, Put } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  type ReplaceWorkingHoursDto,
  replaceWorkingHoursSchema,
} from './working-hours.schemas.js';
import {
  type WeeklySchedule,
  WorkingHoursService,
} from './working-hours.service.js';

/** Clients see the schedule on the public page: GET /masters/:slug. */
@Controller('masters/me/working-hours')
@Roles('MASTER')
export class WorkingHoursController {
  constructor(private readonly workingHours: WorkingHoursService) {}

  @Get()
  getOwn(@CurrentUser() user: AuthUser): Promise<WeeklySchedule> {
    return this.workingHours.getOwn(user.id);
  }

  @Put()
  replaceOwn(
    @CurrentUser() user: AuthUser,
    @Body({ schema: replaceWorkingHoursSchema }) dto: ReplaceWorkingHoursDto,
  ): Promise<WeeklySchedule> {
    return this.workingHours.replaceOwn(user.id, dto);
  }
}
