export interface TableSchema {
    table: string;
    columns: Record<string, ColumnDefinition>;
}

export interface ColumnDefinition {
    type: string;
    primary?: boolean;
    unique?: boolean;
}

export interface ColumnMetadata {
    name: string;
    type: string;
    size: number;
    offset: number;
}

export const TYPE_SIZES: Record<string, number> = {
    // Integer types
    'int': 4,
    'integer': 4,
    'serial': 4,
    'smallint': 2,
    'bigint': 8,
    
    // Boolean
    'boolean': 1,
    'bool': 1,
    
    // Floating point
    'float': 8,
    'double': 8,
    'real': 8,
    
    // Date/Time (stored as timestamp)
    'timestamp': 8,
    'date': 8,
    'datetime': 8,
};


export function parseTypeString(typeStr: string): { baseType: string; size: number } {
    const match = typeStr.match(/^(\w+)(?:\((\d+)\))?$/);
    
    if (!match) {
        throw new Error(`Invalid type string: ${typeStr}`);
    }
    
    const baseType = match[1].toLowerCase();
    const sizeParam = match[2] ? parseInt(match[2]) : null;
    
    if (baseType === 'varchar' || baseType === 'char') {
        if (!sizeParam) {
            throw new Error(`${baseType} requires a size parameter, e.g., ${baseType}(50)`);
        }
        return { baseType, size: sizeParam };
    }
    
    if (baseType === 'text') {
        
        return { baseType, size: sizeParam || 255 };
    }
    
    
    if (TYPE_SIZES[baseType] !== undefined) {
        return { baseType, size: TYPE_SIZES[baseType] };
    }
    
    throw new Error(`Unsupported data type: ${baseType}`);
}

export function calculateRecordSize(schema: TableSchema): number {
    let totalSize = 1; // Start with 1 byte for _deleted flag
    
    for (const [columnName, columnDef] of Object.entries(schema.columns)) {
        const { size } = parseTypeString(columnDef.type);
        totalSize += size;
    }
    
    return totalSize;
}

export function buildColumnMetadata(schema: TableSchema): ColumnMetadata[] {
    const metadata: ColumnMetadata[] = [];
    let currentOffset = 1; 
    
    for (const [columnName, columnDef] of Object.entries(schema.columns)) {
        const { baseType, size } = parseTypeString(columnDef.type);
        
        metadata.push({
            name: columnName,
            type: baseType,
            size: size,
            offset: currentOffset,
        });
        
        currentOffset += size;
    }
    
    return metadata;
}


export function getColumnOffset(columnName: string, schema: TableSchema): number {
    const metadata = buildColumnMetadata(schema);
    const columnMeta = metadata.find(m => m.name === columnName);
    
    if (!columnMeta) {
        throw new Error(`Column ${columnName} not found in schema`);
    }
    
    return columnMeta.offset;
}

function writeValueToBuffer(buffer: Buffer, value: any, offset: number, type: string, size: number): void {
    switch (type) {
        case 'int':
        case 'integer':
        case 'serial':
            buffer.writeInt32LE(value || 0, offset);
            break;
            
        case 'smallint':
            buffer.writeInt16LE(value || 0, offset);
            break;
            
        case 'bigint':
            buffer.writeBigInt64LE(BigInt(value || 0), offset);
            break;
            
        case 'boolean':
        case 'bool':
            buffer.writeUInt8(value ? 1 : 0, offset);
            break;
            
        case 'float':
        case 'double':
        case 'real':
            buffer.writeDoubleLE(value || 0.0, offset);
            break;
            
        case 'timestamp':
        case 'date':
        case 'datetime':
            const timestamp = value instanceof Date ? value.getTime() : (value || 0);
            buffer.writeBigInt64LE(BigInt(timestamp), offset);
            break;
            
        case 'varchar':
        case 'char':
        case 'text':
            const str = value ? String(value) : '';
            const bytesWritten = buffer.write(str, offset, size, 'utf8');
            buffer.fill(0, offset + bytesWritten, offset + size);
            break;
            
        default:
            throw new Error(`Unsupported type for writing: ${type}`);
    }
}

function readValueFromBuffer(buffer: Buffer, offset: number, type: string, size: number): any {
    switch (type) {
        case 'int':
        case 'integer':
        case 'serial':
            return buffer.readInt32LE(offset);
            
        case 'smallint':
            return buffer.readInt16LE(offset);
            
        case 'bigint':
            return Number(buffer.readBigInt64LE(offset));
            
        case 'boolean':
        case 'bool':
            return buffer.readUInt8(offset) === 1;
            
        case 'float':
        case 'double':
        case 'real':
            return buffer.readDoubleLE(offset);
            
        case 'timestamp':
        case 'date':
        case 'datetime':
            const timestamp = Number(buffer.readBigInt64LE(offset));
            return timestamp > 0 ? new Date(timestamp) : null;
            
        case 'varchar':
        case 'char':
        case 'text':
            const str = buffer.toString('utf8', offset, offset + size);
            return str.replace(/\0/g, '').trim();
            
        default:
            throw new Error(`Unsupported type for reading: ${type}`);
    }
}

export function writeFixedRecord(buffer: Buffer, row: any, schema: TableSchema): void {
    buffer.writeUInt8(row._deleted ? 1 : 0, 0);
    
    const metadata = buildColumnMetadata(schema);
    
    for (const colMeta of metadata) {
        const value = row[colMeta.name];
        writeValueToBuffer(buffer, value, colMeta.offset, colMeta.type, colMeta.size);
    }
}

export function parseFixedRecord(buffer: Buffer, schema: TableSchema): any {
    const _deleted = buffer.readUInt8(0) === 1;
    
    const row: any = { _deleted };
    
    const metadata = buildColumnMetadata(schema);
    
    for (const colMeta of metadata) {
        row[colMeta.name] = readValueFromBuffer(buffer, colMeta.offset, colMeta.type, colMeta.size);
    }
    
    return row;
}

export function createEmptyBuffer(recordSize: number): Buffer {
    return Buffer.alloc(recordSize);
}
