import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  bookingIdSchema,
  type CreateBookingDto,
  createBookingSchema,
  type ListBookingsQuery,
  listBookingsQuerySchema,
} from './bookings.schemas.js';
import { BookingsService, type BookingView } from './bookings.service.js';

@Controller('bookings')
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Roles('CLIENT')
  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createBookingSchema }) dto: CreateBookingDto,
  ): Promise<BookingView> {
    return this.bookings.create(user.id, dto);
  }

  /** A client gets their visits, a master gets the visits booked with them. */
  @Get('me')
  listMine(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listBookingsQuerySchema }) query: ListBookingsQuery,
  ): Promise<BookingView[]> {
    return this.bookings.listMine(user, query);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: bookingIdSchema }) id: string,
  ): Promise<BookingView> {
    return this.bookings.cancel(user, id);
  }

  @Roles('MASTER')
  @Post(':id/complete')
  @HttpCode(HttpStatus.OK)
  complete(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: bookingIdSchema }) id: string,
  ): Promise<BookingView> {
    return this.bookings.complete(user, id);
  }
}
