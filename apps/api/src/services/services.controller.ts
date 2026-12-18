import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  type CreateServiceDto,
  createServiceSchema,
  serviceIdSchema,
  type UpdateServiceDto,
  updateServiceSchema,
} from './services.schemas.js';
import {
  type OwnService,
  type PublicService,
  ServicesService,
} from './services.service.js';

@Controller('masters')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  // The /me routes are declared before /:slug, so "me" is never read as a slug.

  @Roles('MASTER')
  @Get('me/services')
  listOwn(@CurrentUser() user: AuthUser): Promise<OwnService[]> {
    return this.services.listOwn(user.id);
  }

  @Roles('MASTER')
  @Post('me/services')
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createServiceSchema }) dto: CreateServiceDto,
  ): Promise<OwnService> {
    return this.services.create(user.id, dto);
  }

  @Roles('MASTER')
  @Patch('me/services/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: serviceIdSchema }) id: string,
    @Body({ schema: updateServiceSchema }) dto: UpdateServiceDto,
  ): Promise<OwnService> {
    return this.services.update(user.id, id, dto);
  }

  @Roles('MASTER')
  @Delete('me/services/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deactivate(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: serviceIdSchema }) id: string,
  ): Promise<void> {
    return this.services.deactivate(user.id, id);
  }

  @Public()
  @Get(':slug/services')
  listPublic(@Param('slug') slug: string): Promise<PublicService[]> {
    return this.services.listPublic(slug);
  }
}
