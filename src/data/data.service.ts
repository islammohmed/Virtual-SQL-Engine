import { BadRequestException, Injectable } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { SchemaService } from '../schema/schema.service';
import {
    calculateRecordSize,
    parseFixedRecord,
    writeFixedRecord,
    getColumnOffset,
    buildColumnMetadata,
    createEmptyBuffer,
    TableSchema,
} from './fixed-record.helper';

interface ColumnDefinition {
    type: string;
    primary?: boolean;
    unique?: boolean;
}

@Injectable()
export class DataService {
    private dataDir = path.join(process.cwd(), 'src', 'database', 'data');
    
    constructor(private readonly _schemaService: SchemaService) {
        this.ensureDataDirExists();
    }

    private ensureDataDirExists() {
        if (!fs.existsSync(this.dataDir)) {
            fs.mkdirSync(this.dataDir, { recursive: true });
        }
    }

    private getDataPath(table: string): string {
        return path.join(this.dataDir, `${table}.json`);
    }

    async insertRow(table: string, row: any) { 
        const schema = this._schemaService.getTableSchema(table);
        if (!schema) throw new Error(`Table ${table} does not exist.`);
        
        // Check unique constraints
        for (const [columnName, column] of Object.entries(schema.columns) as [string, ColumnDefinition][]) {
            if (column.primary || column.unique) {
                const existingRows = await this.selectRows(
                    table, 
                    (r) => !r._deleted && r[columnName] === row[columnName]
                );
                
                if (existingRows.length > 0) {
                    throw new BadRequestException(
                        `Unique constraint violation on column ${columnName}`
                    );
                }
            }
        }

        const rowWithMeta = { 
            ...row, 
            _deleted: false
        };
        
        const recordSize = calculateRecordSize(schema);
        const buffer = createEmptyBuffer(recordSize);
        writeFixedRecord(buffer, rowWithMeta, schema);
        
        // Append to file
        const filePath = this.getDataPath(table);
        fs.appendFileSync(filePath, buffer);
        
        return rowWithMeta;
    } 

    async deleteRows(table: string, predicate: (row: any) => boolean) {
        const schema = this._schemaService.getTableSchema(table);
        if (!schema) throw new Error(`Table ${table} does not exist.`);
        
        const filePath = this.getDataPath(table);
        if (!fs.existsSync(filePath)) {
            throw new BadRequestException(`no rows match the condition`);
        }

        const recordSize = calculateRecordSize(schema);
        const fileHandle = fs.openSync(filePath, 'r+');
        
        try {
            const buffer = Buffer.alloc(recordSize);
            let position = 0;
            let deletedCount = 0;
            const remainingRows: any[] = [];

            const stats = fs.fstatSync(fileHandle);
            const fileSize = stats.size;

            while (position < fileSize) {
                const bytesRead = fs.readSync(fileHandle, buffer, 0, recordSize, position);
                
                if (bytesRead < recordSize) {
                    break; 
                }

                const row = parseFixedRecord(buffer, schema);

                if (predicate(row) && !row._deleted) {
                    buffer[0] = 1; 
                    fs.writeSync(fileHandle, buffer, 0, recordSize, position);
                    deletedCount++;
                } else if (!row._deleted) {
                    remainingRows.push(row);
                }

                position += recordSize;
            }

            if (deletedCount === 0) {
                throw new BadRequestException(`no rows match the condition`);
            }

            return remainingRows;

        } finally {
            fs.closeSync(fileHandle);
        }
    }

    async updateRows(table: string, predicate: (row: any) => boolean, updates: any) {
        const schema = this._schemaService.getTableSchema(table);
        if (!schema) throw new Error(`Table ${table} does not exist.`);
        
        const filePath = this.getDataPath(table);
        if (!fs.existsSync(filePath)) {
            throw new BadRequestException(`no rows match the condition`);
        }

        const recordSize = calculateRecordSize(schema);
        const fileHandle = fs.openSync(filePath, 'r+');
        
        try {
            const buffer = Buffer.alloc(recordSize);
            let position = 0;
            let updatedCount = 0;
            const updatedRows: any[] = [];

            const stats = fs.fstatSync(fileHandle);
            const fileSize = stats.size;

            const rowsToUpdate: { row: any; position: number }[] = [];
            let tempPosition = 0;

            while (tempPosition < fileSize) {
                const bytesRead = fs.readSync(fileHandle, buffer, 0, recordSize, tempPosition);
                
                if (bytesRead < recordSize) break;

                const row = parseFixedRecord(buffer, schema);

                if (predicate(row) && !row._deleted) {
                    rowsToUpdate.push({ row, position: tempPosition });
                }

                tempPosition += recordSize;
            }

            if (rowsToUpdate.length === 0) {
                throw new BadRequestException(`no rows match the condition`);
            }

            for (const [columnName, column] of Object.entries(schema.columns) as [string, ColumnDefinition][]) {
                if ((column.primary || column.unique) && updates[columnName] !== undefined) {
                    const newValue = updates[columnName];
                    
                    let checkPosition = 0;
                    while (checkPosition < fileSize) {
                        const bytesRead = fs.readSync(fileHandle, buffer, 0, recordSize, checkPosition);
                        
                        if (bytesRead < recordSize) break;

                        const row = parseFixedRecord(buffer, schema);

                        if (!row._deleted && 
                            row[columnName] === newValue &&
                            !rowsToUpdate.some(r => r.position === checkPosition)) {
                            throw new BadRequestException(
                                `Unique constraint violation on column ${columnName}`
                            );
                        }

                        checkPosition += recordSize;
                    }
                }
            }

            for (const { row, position: rowPosition } of rowsToUpdate) {
                // Merge updates into the row
                const updatedRow = { ...row, ...updates, _deleted: false };

                // Write the updated record back (in-place)
                writeFixedRecord(buffer, updatedRow, schema);
                fs.writeSync(fileHandle, buffer, 0, recordSize, rowPosition);

                updatedCount++;
                updatedRows.push(updatedRow);
            }

            return updatedRows;

        } finally {
            fs.closeSync(fileHandle);
        }
    }

    async selectRows(
        table: string, 
        predicate: (row: any) => boolean,
        offset?: number,
        limit?: number
    ) {
        const schema = this._schemaService.getTableSchema(table);
        if (!schema) throw new Error(`Table ${table} does not exist.`);
        
        const filePath = this.getDataPath(table);
        if (!fs.existsSync(filePath)) {
            throw new Error(`Table "${table}" does not exist`);
        }

        const recordSize = calculateRecordSize(schema);
        const fileHandle = fs.openSync(filePath, 'r');
        
        try {
            const buffer = Buffer.alloc(recordSize);
            let position = 0;
            const results: any[] = [];

            // Read file stats to get total size
            const stats = fs.fstatSync(fileHandle);
            const fileSize = stats.size;

            // Loop through all records
            while (position < fileSize) {
                const bytesRead = fs.readSync(fileHandle, buffer, 0, recordSize, position);
                
                if (bytesRead < recordSize) {
                    break; // End of file or incomplete record
                }

                // Parse the record
                const row = parseFixedRecord(buffer, schema);

                // Only include non-deleted rows that match the predicate
                if (!row._deleted && predicate(row)) {
                    results.push(row);
                }

                position += recordSize;
            }

            // Apply offset and limit
            const startIndex = offset !== undefined ? offset : 0;
            const endIndex = limit !== undefined ? startIndex + limit : results.length;
            
            return results.slice(startIndex, endIndex);

        } finally {
            fs.closeSync(fileHandle);
        }
    }
}