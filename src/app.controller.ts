import { BadRequestException, Body, Controller, Get, Post } from '@nestjs/common';
import { ExecuteService } from './execute/execute.service';

@Controller('execute')
export class AppController {
  constructor(private readonly executeService: ExecuteService) {}

  @Post('ddl')
  async executeDDL(@Body() body: { sql: string }) {
    if (!body.sql) {
      throw new BadRequestException('SQL statement is required');
    }
    return await this.executeService.executeDDL(body.sql);
  }

  @Post('dml')
  async executeDML(@Body() body: { sql: string }) {
    if (!body.sql) {
      throw new BadRequestException('SQL statement is required');
    }
    return await this.executeService.executeDML(body.sql);
  }
}
