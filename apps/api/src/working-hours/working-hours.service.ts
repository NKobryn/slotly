import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { MastersService } from '../masters/masters.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ReplaceWorkingHoursDto } from './working-hours.schemas.js';

const intervalSelect = {
  dayOfWeek: true,
  startMinute: true,
  endMinute: true,
} satisfies Prisma.WorkingHoursSelect;

export type WorkingInterval = Prisma.WorkingHoursGetPayload<{
  select: typeof intervalSelect;
}>;

export interface WeeklySchedule {
  /** IANA time zone the minutes are counted in, e.g. "Europe/Kyiv". */
  timezone: string;
  intervals: WorkingInterval[];
}

@Injectable()
export class WorkingHoursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly masters: MastersService,
  ) {}

  async getOwn(userId: string): Promise<WeeklySchedule> {
    const masterId = await this.masters.getOwnProfileId(userId);
    return this.load(masterId);
  }

  /**
   * Replaces the whole week in one transaction: the master edits the schedule
   * as a single form, and nobody can ever see half of the old and half of the new one.
   * Existing bookings are kept even if they fall outside the new hours.
   */
  async replaceOwn(
    userId: string,
    dto: ReplaceWorkingHoursDto,
  ): Promise<WeeklySchedule> {
    const masterId = await this.masters.getOwnProfileId(userId);

    await this.prisma.$transaction([
      this.prisma.workingHours.deleteMany({ where: { masterId } }),
      this.prisma.workingHours.createMany({
        data: dto.intervals.map((interval) => ({ ...interval, masterId })),
      }),
    ]);

    return this.load(masterId);
  }

  private async load(masterId: string): Promise<WeeklySchedule> {
    const master = await this.prisma.masterProfile.findUniqueOrThrow({
      where: { id: masterId },
      select: {
        timezone: true,
        workingHours: {
          orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }],
          select: intervalSelect,
        },
      },
    });
    return { timezone: master.timezone, intervals: master.workingHours };
  }
}
