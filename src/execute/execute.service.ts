import { Injectable } from '@nestjs/common';
import { DataService } from 'src/data/data.service';
import { SchemaService } from 'src/schema/schema.service';
import { Parser,buildPredicate } from 'src/parser/AST';
@Injectable()
export class ExecuteService {
    constructor(
        private readonly schemaService: SchemaService,
        private readonly dataService: DataService,
        private readonly _parser: Parser
    ) {}
    async executeDDL(sql: string) {
        const ast = this._parser.parse(sql);
        switch(ast.type) {
          
            case 'CREATE_TABLE':
                try {
                return this.schemaService.createTable(ast.table, ast.columns);
                } catch (error) {
                    return {
                      error: true,
                      message: error.message,
                    };
                }
                
            case 'ALTER_TABLE':
                try {
                return this.schemaService.renameTable(ast.table, ast.newName);
                } catch (error) {
                    return {
                      error: true,
                      message: error.message,
                    };
                }
            case 'DROP_TABLE':
                try {
                return this.schemaService.dropTable(ast.table);
                } catch (error) {
                    return {
                      error: true,
                      message: error.message,
                    };
                }
            default:
                return `Unsupported DDL operation: ${ast.type}`;
        }
    
    }
    async executeDML(sql: string) {
        const ast = this._parser.parse(sql);
        
        switch (ast.type) {
        case 'INSERT':
        try {
        await this.dataService.insertRow(ast.table, ast.data);
        return { message: 'Row inserted successfully', data: ast.data };
        } catch (error) {
            return {
              sucuess: false,
              message: error.message,
            };
        }
        case 'DELETE': {
          try {
            const deletePredicate = buildPredicate(ast.where);
            const remainingRows = await this.dataService.deleteRows(
            ast.table, 
            deletePredicate
            );
            return { 
            message: 'Rows deleted successfully', 
            remainingCount: remainingRows.length 
            };
        } catch (error) {
            return {
              error: true,
              message: error.message,
            };
        };
        }
        case 'UPDATE':{
            try {
            const updatePredicate = buildPredicate(ast.where);
            const updatedRows = await this.dataService.updateRows(
            ast.table, 
            updatePredicate,
            ast.data
            );
            return { 
            message: 'Rows updated successfully', 
            updatedCount: updatedRows.length 
            };
        } catch (error) {
            return {
              error: true,
              message: error.message,
            };
          }
        }
        case 'SELECT': {
          try {
            const selectPredicate = buildPredicate(ast.where);
            const rows = await this.dataService.selectRows(
              ast.table, 
              selectPredicate,
              ast.offset,
              ast.limit
            );
            return { rows, total: rows.length };
          } catch (error) {
            return {
              error: true,
              message: error.message,
            };
          }
        }

      }
    }
}
