import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module.js';
import { NotificationsService } from './notifications.service.js';
import { RemindersController } from './reminders.controller.js';

@Module({
  imports: [MailModule],
  controllers: [RemindersController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
