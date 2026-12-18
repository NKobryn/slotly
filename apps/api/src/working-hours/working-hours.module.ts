import { Module } from '@nestjs/common';
import { MastersModule } from '../masters/masters.module.js';
import { WorkingHoursController } from './working-hours.controller.js';
import { WorkingHoursService } from './working-hours.service.js';

@Module({
  imports: [MastersModule],
  controllers: [WorkingHoursController],
  providers: [WorkingHoursService],
})
export class WorkingHoursModule {}
