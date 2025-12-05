import { BadRequestException, Injectable } from '@nestjs/common';
import * as fs  from 'fs';
import * as path  from 'path';

@Injectable()
export class SchemaService {
    private schemaDir = path.join(process.cwd(), 'src','database','schema');
    private dataDir = path.join(process.cwd(), 'src','database','data');
    constructor() {
        this.ensureDirectories();
    }
    private ensureDirectories(){
        if (!fs.existsSync(this.schemaDir)) fs.mkdirSync(this.schemaDir, { recursive: true });
        if (!fs.existsSync(this.dataDir)) fs.mkdirSync(this.dataDir, { recursive: true });
    }
    private getSchemaPath(table: string): string {
        return path.join(this.schemaDir, `${table}.json`);
    }

    getDataPath(table: string): string {
        return path.join(this.dataDir, `${table}.json`);
    }
    // Create Table
    createTable(table: string, columns: any){
        if(this.tableExists(table)){
            throw new BadRequestException(`Table ${table} already exists.`);
        }
        const schemaPath = this.getSchemaPath(table);
        const schema = {
            table,
            columns
        }
        fs.writeFileSync(schemaPath, JSON.stringify(schema, null, 2), 'utf-8');
        fs.writeFileSync(this.getDataPath(table), '', 'utf-8');
        return schema;
    }
    // Drop Table
    dropTable(table: string) {
        if (!this.tableExists(table)) {
            throw new BadRequestException(`Table ${table} does not exist.`);
        }
        const schemaPath = this.getSchemaPath(table);
        const dataPath = this.getDataPath(table);
        
        fs.unlinkSync(schemaPath);
        if (fs.existsSync(dataPath)) {
            fs.unlinkSync(dataPath);
        }
        
        return { message: `Table ${table} dropped successfully.` };
    }
    // Get Table Schema
    getTableSchema(table: string){
        if(!this.tableExists(table)){
            throw new BadRequestException(`Table ${table} does not exist.`);
        }
        const schemaPath = this.getSchemaPath(table);
        const schemaData = fs.readFileSync(schemaPath, 'utf-8');
        return JSON.parse(schemaData);
    }
    // tableExist
    tableExists(table: string): boolean {
        return fs.existsSync(this.getSchemaPath(table));
    }
    // update Schema
    updateSchema(table: string, newSchema: any){
        if(!this.tableExists(table)){
            throw new BadRequestException(`Table ${table} does not exist.`);
        }
        const schemaPath = this.getSchemaPath(table);
        fs.writeFileSync(schemaPath, JSON.stringify(newSchema, null, 2), 'utf-8');
        return newSchema;
    }
    // Rename Table
    renameTable(oldName: string, newName: string) {
        if (!this.tableExists(oldName)) {
            throw new BadRequestException(`Table ${oldName} does not exist.`);
        }
        if (this.tableExists(newName)) {
            throw new BadRequestException(`Table ${newName} already exists.`);
        }

        const oldSchemaPath = this.getSchemaPath(oldName);
        const newSchemaPath = this.getSchemaPath(newName);
        const oldDataPath = this.getDataPath(oldName);
        const newDataPath = this.getDataPath(newName);

        fs.renameSync(oldSchemaPath, newSchemaPath);
        if (fs.existsSync(oldDataPath)) {
            fs.renameSync(oldDataPath, newDataPath);
        }

        const schema = JSON.parse(fs.readFileSync(newSchemaPath, 'utf-8'));
        schema.table = newName;
        fs.writeFileSync(newSchemaPath, JSON.stringify(schema, null, 2), 'utf-8');

        return { message: `Table renamed from ${oldName} to ${newName}` };
    }
    // List all tables
    listTables(): string[] {
        const files = fs.readdirSync(this.schemaDir);
        return files
            .filter(file => file.endsWith('.json'))
            .map(file => file.replace('.json', ''));
    }
}