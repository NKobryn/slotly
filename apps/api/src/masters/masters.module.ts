import { Module } from '@nestjs/common';
import { MastersController } from './masters.controller.js';
import { MastersService } from './masters.service.js';
import { MastersSearchService } from './masters-search.service.js';

@Module({
  controllers: [MastersController],
  providers: [MastersService, MastersSearchService],
  exports: [MastersService],
})
export class MastersModule {}
