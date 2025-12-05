import { Module } from '@nestjs/common';
import { ExecuteService } from './execute.service';
import { SchemaModule } from 'src/schema/schema.module';
import { DataModule } from 'src/data/data.module';
import { Parser } from 'src/parser/AST';

@Module({
  imports: [SchemaModule,DataModule],
  providers: [ExecuteService,Parser],
  exports: [ExecuteService]
})
export class ExecuteModule {}
