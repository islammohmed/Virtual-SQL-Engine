import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ExecuteModule } from './execute/execute.module';
import { SchemaModule } from './schema/schema.module';
import { DataModule } from './data/data.module';
import { ExecuteService } from './execute/execute.service';
import { Parser } from './parser/AST';
import { DataService } from './data/data.service';

@Module({
  imports: [ExecuteModule, SchemaModule, DataModule],
  controllers: [AppController],
  providers: [AppService,ExecuteService,Parser,DataService],
})
export class AppModule {}
