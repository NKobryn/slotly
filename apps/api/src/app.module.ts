import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';
import { AuthModule } from './auth/auth.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { MastersModule } from './masters/masters.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ServicesModule } from './services/services.module.js';
import { SlotsModule } from './slots/slots.module.js';
import { WorkingHoursModule } from './working-hours/working-hours.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // .env lives in the repo root; the API is usually started from apps/api
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    MastersModule,
    ServicesModule,
    WorkingHoursModule,
    SlotsModule,
    BookingsModule,
    NotificationsModule,
  ],
  providers: [
    // Validates every @Body/@Query/@Param that declares a zod `schema`.
    // Registered here (not in main.ts) so e2e tests get it too.
    { provide: APP_PIPE, useValue: new StandardSchemaValidationPipe() },
  ],
})
export class AppModule {}
