import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Public } from '../auth/decorators/public.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import {
  type CreateMasterProfileDto,
  createMasterProfileSchema,
  type SearchMastersQuery,
  searchMastersSchema,
  type UpdateMasterProfileDto,
  updateMasterProfileSchema,
} from './masters.schemas.js';
import {
  type MasterCard,
  MastersSearchService,
  type Page,
} from './masters-search.service.js';
import {
  MastersService,
  type OwnMasterProfile,
  type PublicMasterProfile,
} from './masters.service.js';

@Controller('masters')
export class MastersController {
  constructor(
    private readonly masters: MastersService,
    private readonly search: MastersSearchService,
  ) {}

  /** The catalog: GET /masters?q=barber&city=Lviv&page=2&limit=20 */
  @Public()
  @Get()
  findMany(
    @Query({ schema: searchMastersSchema }) query: SearchMastersQuery,
  ): Promise<Page<MasterCard>> {
    return this.search.search(query);
  }

  // The /me routes are declared before /:slug, so "me" is never read as a slug.

  @Roles('MASTER')
  @Post('me')
  create(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createMasterProfileSchema }) dto: CreateMasterProfileDto,
  ): Promise<OwnMasterProfile> {
    return this.masters.create(user.id, dto);
  }

  @Roles('MASTER')
  @Get('me')
  findOwn(@CurrentUser() user: AuthUser): Promise<OwnMasterProfile> {
    return this.masters.findOwn(user.id);
  }

  @Roles('MASTER')
  @Patch('me')
  update(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateMasterProfileSchema }) dto: UpdateMasterProfileDto,
  ): Promise<OwnMasterProfile> {
    return this.masters.update(user.id, dto);
  }

  @Public()
  @Get(':slug')
  findBySlug(@Param('slug') slug: string): Promise<PublicMasterProfile> {
    return this.masters.findPublicBySlug(slug);
  }
}
