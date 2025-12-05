import { Module } from '@nestjs/common';
import { DataService } from './data.service';
import { SchemaService } from 'src/schema/schema.service';

@Module({
  providers: [DataService,SchemaService],
  exports: [DataService,SchemaService],
})
export class DataModule {}
